/**
 * SSE Real-time Event Stream
 * GET /api/events — persistent SSE connection pushing agent events in real time
 */

import { NextRequest } from 'next/server';
import { eventBus } from '@/lib/event-bus/index';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HEARTBEAT_INTERVAL = 15_000; // 15 seconds
const INITIAL_SNAPSHOT_LIMIT = 50;

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache, no-transform',
  'Connection': 'keep-alive',
  'X-Accel-Buffering': 'no',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
};

export async function GET(req: NextRequest) {
  const encoder = new TextEncoder();
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();

  let closed = false;

  const write = async (data: string) => {
    if (closed) return;
    try {
      await writer.write(encoder.encode(data));
    } catch {
      closed = true;
    }
  };

  // Send initial snapshot
  const recentEvents = eventBus.getRecentEvents(undefined, INITIAL_SNAPSHOT_LIMIT);
  for (const event of recentEvents) {
    await write(`data: ${JSON.stringify(event)}\n\n`);
  }

  // Subscribe to all future events
  const unsubscribe = eventBus.on('*', (event) => {
    write(`data: ${JSON.stringify(event)}\n\n`);
  });

  // Heartbeat
  const heartbeatTimer = setInterval(() => {
    write(`: heartbeat\n\n`);
  }, HEARTBEAT_INTERVAL);

  // Cleanup on disconnect
  req.signal.addEventListener('abort', () => {
    closed = true;
    unsubscribe();
    clearInterval(heartbeatTimer);
    try { writer.close(); } catch {}
  });

  return new Response(readable, { headers: SSE_HEADERS });
}
