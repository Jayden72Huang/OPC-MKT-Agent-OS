import { Agent, Channel, ChatMessage, LLMConfig, RoundtableSettings } from "@/types";
import { presetAgents } from "./agents-preset";

const STORAGE_KEYS = {
  agents: "agent-chat-agents",
  channels: "agent-chat-channels",
  messages: "agent-chat-messages",
  llmConfig: "agent-chat-llm-config",
  roundtableSettings: "agent-chat-roundtable-settings",
} as const;

function safeGet<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSet(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage full or unavailable
  }
}

// Agents
export function loadAgents(): Agent[] {
  const stored = safeGet<Agent[]>(STORAGE_KEYS.agents, []);
  if (stored.length === 0) {
    safeSet(STORAGE_KEYS.agents, presetAgents);
    return presetAgents;
  }
  return stored;
}

export function saveAgents(agents: Agent[]): void {
  safeSet(STORAGE_KEYS.agents, agents);
}

// Channels
const defaultChannel: Channel = {
  id: "general",
  name: "AI 圆桌聊天室",
  description: "从角色池中选择参与者，开始圆桌讨论",
  agentIds: [],
  createdAt: Date.now(),
  updatedAt: Date.now(),
};

export function loadChannels(): Channel[] {
  const stored = safeGet<Channel[]>(STORAGE_KEYS.channels, []);
  if (stored.length === 0) {
    safeSet(STORAGE_KEYS.channels, [defaultChannel]);
    return [defaultChannel];
  }
  return stored;
}

export function saveChannels(channels: Channel[]): void {
  safeSet(STORAGE_KEYS.channels, channels);
}

// Messages
export function loadMessages(): ChatMessage[] {
  return safeGet<ChatMessage[]>(STORAGE_KEYS.messages, []);
}

export function saveMessages(messages: ChatMessage[]): void {
  safeSet(STORAGE_KEYS.messages, messages);
}

// LLM Config
const defaultLLMConfig: LLMConfig = {
  provider: "openai",
  apiKey: "",
  baseUrl: "",
  model: "gpt-4o",
};

export function loadLLMConfig(): LLMConfig {
  return safeGet<LLMConfig>(STORAGE_KEYS.llmConfig, defaultLLMConfig);
}

export function saveLLMConfig(config: LLMConfig): void {
  safeSet(STORAGE_KEYS.llmConfig, config);
}

// Roundtable Settings
const defaultRoundtableSettings: RoundtableSettings = {
  responseOrder: "fixed",
  maxResponseLength: 500,
  discussionRounds: 1,
  discussionMode: "explore",
  maxTurns: 5,
};

export function loadRoundtableSettings(): RoundtableSettings {
  const stored = safeGet<RoundtableSettings>(STORAGE_KEYS.roundtableSettings, defaultRoundtableSettings);
  // Merge with defaults to handle old data missing new fields
  return { ...defaultRoundtableSettings, ...stored };
}

export function saveRoundtableSettings(settings: RoundtableSettings): void {
  safeSet(STORAGE_KEYS.roundtableSettings, settings);
}
