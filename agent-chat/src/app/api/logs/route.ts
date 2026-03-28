import { NextRequest, NextResponse } from "next/server";
import { getLogs, clearLogs } from "@/lib/log-store";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const since = req.nextUrl.searchParams.get("since");
  const entries = getLogs(since ? Number(since) : undefined);
  return NextResponse.json({ logs: entries });
}

export async function DELETE() {
  clearLogs();
  return NextResponse.json({ ok: true });
}
