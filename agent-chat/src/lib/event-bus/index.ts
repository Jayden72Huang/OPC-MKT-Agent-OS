import type { AgentEvent, AgentEventType } from './types';

type EventHandler = (event: AgentEvent) => void;

class EventBus {
  private handlers = new Map<string, Set<EventHandler>>();
  private buffer: AgentEvent[] = [];
  private maxBuffer = 500;
  private eventId = 0;

  emit(event: Omit<AgentEvent, 'id' | 'timestamp'>): AgentEvent {
    const full: AgentEvent = {
      ...event,
      id: ++this.eventId,
      timestamp: Date.now(),
    };

    this.buffer.push(full);
    if (this.buffer.length > this.maxBuffer) {
      this.buffer.splice(0, this.buffer.length - this.maxBuffer);
    }

    // Notify wildcard handlers
    const wildcardHandlers = this.handlers.get('*');
    if (wildcardHandlers) {
      for (const handler of wildcardHandlers) {
        try { handler(full); } catch {}
      }
    }

    // Notify type-specific handlers
    const typeHandlers = this.handlers.get(event.type);
    if (typeHandlers) {
      for (const handler of typeHandlers) {
        try { handler(full); } catch {}
      }
    }

    return full;
  }

  on(type: AgentEventType | '*', handler: EventHandler): () => void {
    if (!this.handlers.has(type)) {
      this.handlers.set(type, new Set());
    }
    this.handlers.get(type)!.add(handler);

    return () => {
      this.handlers.get(type)?.delete(handler);
    };
  }

  getRecentEvents(since?: number, limit?: number): AgentEvent[] {
    let events = since !== undefined
      ? this.buffer.filter((e) => e.timestamp > since)
      : [...this.buffer];

    if (limit !== undefined) {
      events = events.slice(-limit);
    }
    return events;
  }

  getEventCount(): number {
    return this.buffer.length;
  }
}

// Singleton via globalThis to survive Turbopack hot reloads
const GLOBAL_KEY = '__eventBus_v1__';

export const eventBus: EventBus =
  (globalThis as Record<string, unknown>)[GLOBAL_KEY] as EventBus ??
  ((globalThis as Record<string, unknown>)[GLOBAL_KEY] = new EventBus());

export type { AgentEvent, AgentEventType } from './types';
