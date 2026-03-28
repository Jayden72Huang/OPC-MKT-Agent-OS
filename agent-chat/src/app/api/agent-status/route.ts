import { NextRequest, NextResponse } from "next/server";

// In-memory store for agent online status
// Key: agentId, Value: { online: boolean, lastSeen: number, pid?: number }
const agentStatusStore = new Map<string, { online: boolean; lastSeen: number; pid?: number }>();

export async function GET() {
  const status: Record<string, { online: boolean; lastSeen: number }> = {};
  const now = Date.now();

  agentStatusStore.forEach((val, key) => {
    // Agent is considered offline if no heartbeat in 15 seconds
    const online = val.online && now - val.lastSeen < 15000;
    status[key] = { online, lastSeen: val.lastSeen };
  });

  return NextResponse.json({ status });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { agentId, online, pid } = body as {
    agentId: string;
    online: boolean;
    pid?: number;
  };

  if (!agentId) {
    return NextResponse.json({ error: "agentId required" }, { status: 400 });
  }

  agentStatusStore.set(agentId, {
    online,
    lastSeen: Date.now(),
    pid,
  });

  return NextResponse.json({ ok: true });
}
