import { NextRequest, NextResponse } from "next/server";
import { agentManager } from "@/lib/agent-process-manager";
import { getLogs } from "@/lib/log-store";
import { presetAgents } from "@/lib/agents-preset";

export const runtime = "nodejs";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * GET /api/monitor — 供外部 Agent Monitor 面板轮询
 * 返回所有 agent 的实时状态 + 最近日志
 * Query params:
 *   - since: timestamp，只返回此时间之后的日志
 */
export async function GET(req: NextRequest) {
  const since = Number(req.nextUrl.searchParams.get("since") || "0");

  // 1. 进程管理器状态 (online / offline / busy)
  const processStatuses = agentManager.getStatuses();

  // 2. Agent 元信息 + 状态
  const agents = presetAgents.map((a) => {
    const procStatus = processStatuses[a.id] || "offline";
    return {
      id: a.id,
      name: a.name,
      nameEn: a.nameEn,
      role: a.role,
      color: a.color,
      avatar: a.avatar,
      status: procStatus, // "online" | "offline" | "busy"
    };
  });

  // 3. 日志（按 agent 分组 + 全局）
  const allLogs = getLogs(since || undefined);
  const agentLogs: Record<string, typeof allLogs> = {};
  const globalLogs: typeof allLogs = [];

  for (const log of allLogs) {
    // source 格式: "agent:ceo", "warm:ceo", "send:ceo", "stop:ceo", "launch-team", "process-mgr"
    const colonIdx = log.source.indexOf(":");
    if (colonIdx !== -1) {
      const agentId = log.source.slice(colonIdx + 1);
      if (!agentLogs[agentId]) agentLogs[agentId] = [];
      agentLogs[agentId].push(log);
    } else {
      globalLogs.push(log);
    }
  }

  return NextResponse.json(
    {
      ts: Date.now(),
      launched: agentManager.isLaunched(),
      agents,
      agentLogs,
      globalLogs,
    },
    { headers: CORS_HEADERS },
  );
}
