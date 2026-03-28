import { NextResponse } from "next/server";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

// Augment PATH for common install locations
const EXTRA_PATH = "/usr/local/bin:/opt/homebrew/bin:/opt/homebrew/sbin";

export async function POST() {
  const env = { ...process.env };
  delete env.CLAUDECODE;
  delete env.CLAUDE_CODE_ENTRYPOINT;
  delete env.CLAUDE_CODE_IS_AGENT;
  env.PATH = `${EXTRA_PATH}:${env.PATH || ""}`;

  // Check installation via `claude -v`
  try {
    const { stdout } = await execAsync("claude -v", { env, timeout: 5000 });
    const version = stdout.trim();

    if (!version) {
      return NextResponse.json({ installed: false, authed: false, message: "claude -v 无输出" });
    }

    // Claude Code uses OAuth (browser-based auth), no local credential file.
    // If CLI is installed and returns version, consider it ready.
    // Actual auth will be verified on first message send.
    return NextResponse.json({
      installed: true,
      authed: true,
      message: `CLI 就绪 · ${version}`,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({
      installed: false,
      authed: false,
      message: `未找到 claude 命令: ${msg.slice(0, 80)}`,
    });
  }
}
