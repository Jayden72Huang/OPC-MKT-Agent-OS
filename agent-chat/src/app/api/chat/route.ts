import { NextRequest, NextResponse } from "next/server";
import { spawn } from "child_process";
import { agentManager } from "@/lib/agent-process-manager";

export const runtime = "nodejs";
export const maxDuration = 120;

const CLAUDE_BIN = "/opt/homebrew/bin/claude";
const EXTRA_PATH = "/usr/local/bin:/opt/homebrew/bin:/opt/homebrew/sbin";

const SSE_HEADERS = {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache",
  Connection: "keep-alive",
  "Access-Control-Allow-Origin": "*",
};

interface ChatRequest {
  systemPrompt: string;
  conversationHistory: string;
  userMessage: string;
  agentName: string;
}

export async function POST(req: NextRequest) {
  const body: ChatRequest = await req.json();
  const { systemPrompt, conversationHistory, userMessage, agentName } = body;

  const combinedPrompt =
    `<system>\n${systemPrompt}\n</system>\n\n` +
    (conversationHistory ? `对话历史：\n${conversationHistory}\n\n` : "") +
    `User: ${userMessage}`;

  // Path 1: Use pre-warmed process pool — TRUE STREAMING
  if (agentManager.isLaunched() && agentManager.isReady(agentName)) {
    const stream = agentManager.sendMessageStream(agentName, combinedPrompt);
    return new Response(stream, {
      headers: { ...SSE_HEADERS, "X-Agent-Name": agentName },
    });
  }

  // Path 2: Fallback — spawn fresh process, also streaming via TransformStream
  const env = { ...process.env };
  delete env.CLAUDECODE;
  delete env.CLAUDE_CODE_ENTRYPOINT;
  delete env.CLAUDE_CODE_IS_AGENT;
  env.PATH = `${EXTRA_PATH}:${env.PATH || ""}`;

  const encoder = new TextEncoder();
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();

  // Flush response headers immediately with SSE comment
  writer.write(encoder.encode(`: connected\n\n`));

  const proc = spawn(CLAUDE_BIN, ["-p", "--dangerously-skip-permissions"], {
    env,
    stdio: ["pipe", "pipe", "pipe"],
  });

  // Feed prompt via stdin
  if (proc.stdin) {
    proc.stdin.write(combinedPrompt);
    proc.stdin.end();
  }

  let hitUsageSep = false;

  proc.stdout?.on("data", async (chunk: Buffer) => {
    if (hitUsageSep) return;
    const text = chunk.toString();
    const sepIdx = text.indexOf("\n---\n");
    const toSend = sepIdx !== -1 ? text.slice(0, sepIdx) : text;
    if (sepIdx !== -1) hitUsageSep = true;
    if (toSend) {
      try { await writer.write(encoder.encode(`data: ${JSON.stringify({ text: toSend })}\n\n`)); } catch {}
    }
  });

  proc.stderr?.on("data", async (chunk: Buffer) => {
    const text = chunk.toString().trim();
    if (text && !text.startsWith("╭") && !text.startsWith("│") && !text.startsWith("╰")) {
      try { await writer.write(encoder.encode(`data: ${JSON.stringify({ error: text })}\n\n`)); } catch {}
    }
  });

  proc.on("close", async () => {
    try {
      await writer.write(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`));
      await writer.close();
    } catch {}
  });

  proc.on("error", async (err) => {
    try {
      await writer.write(encoder.encode(`data: ${JSON.stringify({ error: err.message })}\n\n`));
      await writer.write(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`));
      await writer.close();
    } catch {}
  });

  return new Response(readable, {
    headers: { ...SSE_HEADERS, "X-Agent-Name": agentName },
  });
}
