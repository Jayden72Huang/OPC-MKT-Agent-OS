/**
 * Agent Process Manager
 * Maintains a pool of pre-warmed `claude -p` processes for instant response.
 *
 * Flow:
 * 1. launchAll() — pre-spawn one process per agent (warm pool)
 * 2. sendMessageStream() — feed prompt, stream response chunks in real time
 * 3. After response completes — auto re-warm a new process for next message
 * 4. stopAll() — kill everything
 */

import { spawn, ChildProcess } from "child_process";
import { addLog } from "./log-store";
import { eventBus } from './event-bus';

const CLAUDE_BIN = "/opt/homebrew/bin/claude";
const EXTRA_PATH = "/usr/local/bin:/opt/homebrew/bin:/opt/homebrew/sbin";

function makeEnv() {
  const env = { ...process.env };
  delete env.CLAUDECODE;
  delete env.CLAUDE_CODE_ENTRYPOINT;
  delete env.CLAUDE_CODE_IS_AGENT;
  env.PATH = `${EXTRA_PATH}:${env.PATH || ""}`;
  return env;
}

interface WarmProcess {
  proc: ChildProcess;
  createdAt: number;
}

interface AgentSlot {
  id: string;
  systemPrompt: string;
  warm: WarmProcess | null;
  busy: boolean;
}

class AgentProcessManager {
  private slots = new Map<string, AgentSlot>();
  private env = makeEnv();
  private model: string | null = null;

  setModel(model: string | null): void {
    this.model = model;
  }

  launchAll(agents: { id: string; systemPrompt: string }[]): void {
    for (const agent of agents) {
      if (this.slots.has(agent.id)) continue;
      const slot: AgentSlot = {
        id: agent.id,
        systemPrompt: agent.systemPrompt,
        warm: null,
        busy: false,
      };
      this.slots.set(agent.id, slot);
      this.warmUp(slot);
      eventBus.emit({ type: 'agent:start', agentId: agent.id, data: { source: 'process-manager' } });
    }
    addLog("info", "process-mgr", `预热 ${agents.length} 个 agent 进程`);
  }

  private warmUp(slot: AgentSlot): void {
    try {
      const args = ["-p", "--dangerously-skip-permissions"];
      if (this.model) args.push("--model", this.model);

      const proc = spawn(CLAUDE_BIN, args, {
        env: this.env,
        stdio: ["pipe", "pipe", "pipe"],
      });

      proc.on("error", (err) => {
        addLog("error", `warm:${slot.id}`, `spawn 失败: ${err.message}`);
        slot.warm = null;
      });

      slot.warm = { proc, createdAt: Date.now() };
      addLog("info", `warm:${slot.id}`, `进程已预热 (pid=${proc.pid})`);
    } catch (err) {
      addLog("error", `warm:${slot.id}`, `预热失败: ${err}`);
    }
  }

  isReady(agentId: string): boolean {
    const slot = this.slots.get(agentId);
    return !!slot && !!slot.warm && !slot.busy;
  }

  isLaunched(): boolean {
    return this.slots.size > 0;
  }

  getStatuses(): Record<string, "online" | "offline" | "busy"> {
    const result: Record<string, "online" | "offline" | "busy"> = {};
    for (const [id, slot] of this.slots) {
      if (slot.busy) result[id] = "busy";
      else if (slot.warm) result[id] = "online";
      else result[id] = "offline";
    }
    return result;
  }

  /**
   * Send a message and return a ReadableStream that pushes SSE chunks in real time.
   * Uses TransformStream for true streaming — text appears as claude generates it.
   */
  sendMessageStream(agentId: string, prompt: string): ReadableStream<Uint8Array> {
    const slot = this.slots.get(agentId);
    const encoder = new TextEncoder();

    if (!slot || !slot.warm) {
      if (slot && !slot.warm) this.warmUp(slot);
      if (!slot?.warm) {
        return new ReadableStream({
          start(c) {
            c.enqueue(encoder.encode(`data: ${JSON.stringify({ error: `Agent ${agentId} 不可用` })}\n\n`));
            c.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`));
            c.close();
          },
        });
      }
    }

    const proc = slot!.warm!.proc;
    slot!.warm = null;
    slot!.busy = true;
    eventBus.emit({ type: 'agent:start', agentId: agentId, data: { prompt: prompt.slice(0, 200) } });

    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
    const writer = writable.getWriter();

    // Start feeding and reading in the background
    const self = this;
    (async () => {
      // Send initial SSE comment to flush response headers immediately
      await writer.write(encoder.encode(`: connected\n\n`));

      let outputLen = 0;
      let hitUsageSep = false;

      // Feed prompt
      if (proc.stdin && !proc.stdin.destroyed) {
        proc.stdin.write(prompt);
        proc.stdin.end();
      }

      proc.stdout?.on("data", async (chunk: Buffer) => {
        const text = chunk.toString();

        // Skip everything after usage separator
        if (hitUsageSep) return;
        const sepIdx = text.indexOf("\n---\n");
        const toSend = sepIdx !== -1 ? text.slice(0, sepIdx) : text;
        if (sepIdx !== -1) hitUsageSep = true;

        if (toSend) {
          outputLen += toSend.length;
          try {
            await writer.write(
              encoder.encode(`data: ${JSON.stringify({ text: toSend })}\n\n`),
            );
          } catch {}
        }
      });

      proc.stderr?.on("data", async (chunk: Buffer) => {
        const text = chunk.toString().trim();
        if (text && !text.startsWith("╭") && !text.startsWith("│") && !text.startsWith("╰")) {
          try {
            await writer.write(
              encoder.encode(`data: ${JSON.stringify({ error: text })}\n\n`),
            );
          } catch {}
        }
      });

      proc.on("close", async (code) => {
        slot!.busy = false;
        eventBus.emit({ type: 'agent:done', agentId: agentId, data: { outputLength: outputLen, exitCode: code } });

        if (outputLen === 0 && code !== 0) {
          addLog("error", `send:${agentId}`, `退出 code=${code}`);
          try {
            await writer.write(
              encoder.encode(`data: ${JSON.stringify({ error: `claude 退出 code=${code}` })}\n\n`),
            );
          } catch {}
        } else {
          addLog("success", `send:${agentId}`, `流式回复完成 (${outputLen} 字符)`);
        }

        try {
          await writer.write(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`));
          await writer.close();
        } catch {}

        // Re-warm
        self.warmUp(slot!);
      });

      proc.on("error", async (err) => {
        slot!.busy = false;
        addLog("error", `send:${agentId}`, `进程错误: ${err.message}`);
        try {
          await writer.write(
            encoder.encode(`data: ${JSON.stringify({ error: err.message })}\n\n`),
          );
          await writer.write(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`));
          await writer.close();
        } catch {}
        self.warmUp(slot!);
      });
    })();

    return readable;
  }

  stopAll(): void {
    for (const [id, slot] of this.slots) {
      if (slot.warm?.proc) {
        try { slot.warm.proc.kill("SIGTERM"); } catch {}
      }
      eventBus.emit({ type: 'agent:stop', agentId: id, data: {} });
      addLog("info", `stop:${id}`, "进程已终止");
    }
    this.slots.clear();
  }
}

// Singleton — use globalThis to survive Turbopack dev mode module reloads.
// Version key forces re-creation when the class definition changes.
const globalKey = "__agentProcessManager_v2__";
export const agentManager: AgentProcessManager =
  (globalThis as Record<string, unknown>)[globalKey] as AgentProcessManager ??
  ((globalThis as Record<string, unknown>)[globalKey] = new AgentProcessManager());
