export interface Agent {
  id: string;
  name: string;
  nameEn: string;
  role: string;
  color: string;
  avatar: string;
  systemPrompt: string;
  personalityStrength: number;
  isOnline: boolean;
  category: string;
}

export interface ChatMessage {
  id: string;
  channelId: string;
  role: "user" | "agent" | "summary" | "round-divider" | "moderator";
  agentId?: string;
  content: string;
  timestamp: number;
  isStreaming?: boolean;
  isWaiting?: boolean;
  roundNumber?: number;
}

export interface Channel {
  id: string;
  name: string;
  description: string;
  agentIds: string[];
  createdAt: number;
  updatedAt: number;
}

export type LLMProvider = "openai" | "claude" | "deepseek" | "gemini" | "glm" | "minimax" | "custom";

export interface LLMConfig {
  provider: LLMProvider;
  apiKey: string;
  baseUrl?: string;
  model: string;
}

export type DiscussionMode = "explore" | "debate" | "synthesize";

export interface RoundtableSettings {
  responseOrder: "fixed" | "random" | "moderator";
  maxResponseLength: number;
  discussionRounds: number;
  discussionMode: DiscussionMode;
  maxTurns: number; // max turns for moderator mode (3-10)
}

export interface ModeratorDecision {
  action: "call_agents" | "summarize" | "end_discussion";
  nextAgentIds?: string[];
  reason: string;
}
