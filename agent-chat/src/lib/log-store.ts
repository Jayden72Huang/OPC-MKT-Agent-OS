import { eventBus } from './event-bus';

export type LogLevel = "info" | "success" | "warn" | "error";

export interface LogEntry {
  id: number;
  timestamp: number;
  level: LogLevel;
  source: string;
  message: string;
}

// Module-level store (persists across requests in same Node.js process)
let logId = 0;
const logs: LogEntry[] = [];
const MAX_LOGS = 500;

export function addLog(level: LogLevel, source: string, message: string) {
  const entry: LogEntry = { id: ++logId, timestamp: Date.now(), level, source, message };
  logs.push(entry);
  if (logs.length > MAX_LOGS) logs.splice(0, logs.length - MAX_LOGS);

  // Emit to EventBus
  eventBus.emit({
    type: 'system:log',
    agentId: extractAgentId(source),
    data: { level, source, message },
  });
}

function extractAgentId(source: string): string | undefined {
  // Sources like "agent:ceo", "warm:ceo", "send:xhs-agent" → extract agent id
  const match = source.match(/^(?:agent|warm|send|stop):(.+)$/);
  return match?.[1];
}

export function getLogs(since?: number): LogEntry[] {
  if (since === undefined) return [...logs];
  return logs.filter((l) => l.timestamp > since);
}

export function clearLogs() {
  logs.splice(0);
}
