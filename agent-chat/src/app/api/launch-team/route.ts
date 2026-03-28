import { NextResponse } from "next/server";
import { exec } from "child_process";
import { promisify } from "util";
import { addLog } from "@/lib/log-store";
import { agentManager } from "@/lib/agent-process-manager";
import { presetAgents } from "@/lib/agents-preset";

const execAsync = promisify(exec);

export const runtime = "nodejs";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export type AgentCheckStatus = "online" | "offline" | "error";

const EXTRA_PATH = "/usr/local/bin:/opt/homebrew/bin:/opt/homebrew/sbin";

function isRunningInsideClaudeCode(): boolean {
  return !!(process.env.CLAUDECODE || process.env.CLAUDE_CODE_ENTRYPOINT);
}

export async function POST() {
  const insideClaude = isRunningInsideClaudeCode();
  addLog("info", "launch-team", "启动团队 — 检测 CLI 并预热进程...");

  // Check: is claude CLI available?
  const env = { ...process.env };
  delete env.CLAUDECODE;
  delete env.CLAUDE_CODE_ENTRYPOINT;
  delete env.CLAUDE_CODE_IS_AGENT;
  env.PATH = `${EXTRA_PATH}:${env.PATH || ""}`;

  let version = "";
  try {
    const { stdout } = await execAsync("claude -v", { env, timeout: 5000 });
    version = stdout.trim();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    addLog("error", "launch-team", `claude 不可用: ${msg.slice(0, 100)}`);
    const agentStatuses: Record<string, AgentCheckStatus> = {};
    presetAgents.forEach((a) => { agentStatuses[a.id] = "error"; });
    return NextResponse.json({ ok: false, allOnline: false, agentStatuses }, { headers: CORS_HEADERS });
  }

  // CLI found — launch persistent agent processes
  agentManager.launchAll(
    presetAgents.map((a) => ({ id: a.id, systemPrompt: a.systemPrompt })),
  );

  const agentStatuses: Record<string, AgentCheckStatus> = {};
  presetAgents.forEach((a) => {
    agentStatuses[a.id] = "online";
    addLog("success", `agent:${a.id}`, `就绪 ✓ (${version}) — 进程已预热`);
  });

  addLog("success", "launch-team",
    insideClaude
      ? `团队就绪 (${version}) — ⚠️ 注意：从普通终端启动服务器时聊天才能正常工作`
      : `全员就绪 ✓ (${version}) — 进程池已预热`,
  );

  return NextResponse.json({
    ok: true,
    allOnline: true,
    agentStatuses,
    warning: insideClaude ? "服务器在 Claude Code 内运行，聊天功能需要从普通终端启动 npm run dev" : undefined,
  }, { headers: CORS_HEADERS });
}

export async function DELETE() {
  agentManager.stopAll();
  const agentStatuses: Record<string, AgentCheckStatus> = {};
  presetAgents.forEach((a) => { agentStatuses[a.id] = "offline"; });
  addLog("info", "launch-team", "团队已停止，所有进程已终止");
  return NextResponse.json({ ok: true, agentStatuses }, { headers: CORS_HEADERS });
}
