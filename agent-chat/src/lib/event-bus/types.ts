export type AgentEventType =
  | 'agent:start'
  | 'agent:stop'
  | 'agent:text'
  | 'agent:done'
  | 'agent:tool_call'
  | 'agent:tool_result'
  | 'agent:sub_agent_start'
  | 'agent:sub_agent_stop'
  | 'agent:approval_needed'
  | 'system:log'
  | 'system:heartbeat';

export interface AgentEvent {
  id: number;
  type: AgentEventType;
  timestamp: number;
  agentId?: string;
  data: Record<string, unknown>;
}
