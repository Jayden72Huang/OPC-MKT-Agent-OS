"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Agent, Channel, ChatMessage, LLMConfig, ModeratorDecision, RoundtableSettings } from "@/types";
import {
  loadAgents, saveAgents,
  loadChannels, saveChannels,
  loadMessages, saveMessages,
  loadLLMConfig, saveLLMConfig,
  loadRoundtableSettings, saveRoundtableSettings,
} from "@/lib/storage";
import {
  generateRoundtableResponse, generateSummary,
  buildModeratorOpeningPrompt, buildModeratorTurnPrompt, buildModeratorSummaryPrompt,
  parseModeratorDecision, streamAndCollect, MODERATOR_AGENT,
} from "@/lib/chat-engine";
import { RolePool } from "@/components/sidebar/role-pool";
import { MessageItem } from "@/components/chat/message-item";
import { MessageInput } from "@/components/chat/message-input";
import { AgentEditor } from "@/components/settings/agent-editor";
import { SettingsModal } from "@/components/settings/settings-modal";
import { v4 as uuidv4 } from "uuid";
import { AgentDetailModal } from "@/components/chat/agent-detail-modal";
import { AgentAvatar } from "@/components/ui/agent-avatar";
import { useTheme } from "next-themes";
import { Hash, Moon, Settings, Sun, Trash2 } from "lucide-react";

function shuffleArray<T>(arr: T[]): T[] {
  const shuffled = [...arr];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export default function ChatPage() {
  const { theme, setTheme } = useTheme();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [editingAgent, setEditingAgent] = useState<Agent | undefined>(undefined);
  const [showAgentEditor, setShowAgentEditor] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [llmConfig, setLLMConfig] = useState<LLMConfig>({ provider: "openai", apiKey: "", model: "gpt-4o" });
  const [roundtableSettings, setRoundtableSettings] = useState<RoundtableSettings>({ responseOrder: "fixed", maxResponseLength: 500, discussionRounds: 1, discussionMode: "explore", maxTurns: 5 });
  const [mounted, setMounted] = useState(false);
  const [detailAgent, setDetailAgent] = useState<Agent | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const streamingRef = useRef<Map<string, string>>(new Map());

  // Refs to avoid stale closures in async functions (#1, #2)
  const messagesRef = useRef(messages);
  const agentsRef = useRef(agents);
  const llmConfigRef = useRef(llmConfig);
  const roundtableSettingsRef = useRef(roundtableSettings);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => { agentsRef.current = agents; }, [agents]);
  useEffect(() => { llmConfigRef.current = llmConfig; }, [llmConfig]);
  useEffect(() => { roundtableSettingsRef.current = roundtableSettings; }, [roundtableSettings]);

  useEffect(() => {
    setAgents(loadAgents());
    setChannels(loadChannels());
    setMessages(loadMessages());
    setLLMConfig(loadLLMConfig());
    setRoundtableSettings(loadRoundtableSettings());
    const loaded = loadChannels();
    setActiveChannelId(loaded[0]?.id || null);
    setMounted(true);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => { if (mounted) saveAgents(agents); }, [agents, mounted]);
  useEffect(() => { if (mounted) saveChannels(channels); }, [channels, mounted]);
  // Debounce saveMessages to avoid excessive localStorage writes during streaming (#4)
  const saveMessagesTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!mounted) return;
    if (saveMessagesTimerRef.current) clearTimeout(saveMessagesTimerRef.current);
    saveMessagesTimerRef.current = setTimeout(() => saveMessages(messages), 500);
    return () => { if (saveMessagesTimerRef.current) clearTimeout(saveMessagesTimerRef.current); };
  }, [messages, mounted]);
  useEffect(() => { if (mounted) saveLLMConfig(llmConfig); }, [llmConfig, mounted]);
  useEffect(() => { if (mounted) saveRoundtableSettings(roundtableSettings); }, [roundtableSettings, mounted]);

  const activeChannel = channels.find((c) => c.id === activeChannelId) || null;
  const channelMessages = messages.filter((m) => m.channelId === activeChannelId);
  const agentsMap = new Map(agents.map((a) => [a.id, a]));
  // Add moderator to agentsMap for message rendering
  agentsMap.set(MODERATOR_AGENT.id, MODERATOR_AGENT);

  // ========== Helper: stream a moderator message and return full text ==========
  const streamModeratorMessage = useCallback(
    (systemPrompt: string, userMessage: string, channelId: string): Promise<string> => {
      return new Promise((resolve) => {
        const msgId = uuidv4();
        setMessages((prev) => [...prev, {
          id: msgId,
          channelId,
          role: "moderator" as const,
          agentId: MODERATOR_AGENT.id,
          content: "",
          timestamp: Date.now(),
          isStreaming: true,
        }]);
        streamingRef.current.set(msgId, "");

        streamAndCollect(
          systemPrompt,
          userMessage,
          llmConfigRef.current,
          (text) => {
            const current = streamingRef.current.get(msgId) || "";
            const updated = current + text;
            streamingRef.current.set(msgId, updated);
            setMessages((prev) =>
              prev.map((m) => m.id === msgId ? { ...m, content: updated } : m),
            );
          },
          (fullText) => {
            // Strip JSON block from displayed text
            const { displayText } = parseModeratorDecision(fullText);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === msgId ? { ...m, content: displayText, isStreaming: false } : m,
              ),
            );
            streamingRef.current.delete(msgId);
            resolve(fullText);
          },
          (err) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === msgId ? { ...m, content: `主持人错误: ${err}`, isStreaming: false } : m,
              ),
            );
            streamingRef.current.delete(msgId);
            resolve("");
          },
        );
      });
    },
    [], // uses llmConfigRef — no stale closure
  );

  // ========== Helper: stream a single agent's response ==========
  const streamAgentResponse = useCallback(
    (
      agent: Agent,
      contextSnapshot: ChatMessage[],
      currentRoundResponses: Array<{ agentName: string; content: string }>,
      userMessage: string,
      channelId: string,
      mode: string,
      roundNum: number,
      totalRounds: number,
    ): Promise<string> => {
      return new Promise((resolve) => {
        const msgId = uuidv4();
        setMessages((prev) => [...prev, {
          id: msgId,
          channelId,
          role: "agent" as const,
          agentId: agent.id,
          content: "",
          timestamp: Date.now(),
          isStreaming: true,
        }]);
        streamingRef.current.set(msgId, "");

        generateRoundtableResponse(
          agent,
          agentsRef.current,
          contextSnapshot,
          currentRoundResponses,
          userMessage,
          llmConfigRef.current,
          (text) => {
            const current = streamingRef.current.get(msgId) || "";
            const updated = current + text;
            streamingRef.current.set(msgId, updated);
            setMessages((prev) =>
              prev.map((m) => m.id === msgId ? { ...m, content: updated } : m),
            );
          },
          () => {
            const finalContent = streamingRef.current.get(msgId) || "";
            setMessages((prev) =>
              prev.map((m) =>
                m.id === msgId ? { ...m, content: finalContent, isStreaming: false } : m,
              ),
            );
            streamingRef.current.delete(msgId);
            resolve(finalContent);
          },
          (err) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === msgId ? { ...m, content: `Error: ${err}`, isStreaming: false } : m,
              ),
            );
            streamingRef.current.delete(msgId);
            resolve(`[error: ${err}]`);
          },
          mode as "explore" | "debate" | "synthesize",
          roundNum,
          totalRounds,
        );
      });
    },
    [], // uses agentsRef, llmConfigRef — no stale closure
  );

  // ========== Main send handler ==========
  const handleSendMessage = useCallback(
    async (content: string) => {
      if (!activeChannelId) return;
      const currentAgents = agentsRef.current;
      const currentSettings = roundtableSettingsRef.current;
      const enabledAgents = currentAgents.filter((a) => a.isOnline);
      if (enabledAgents.length === 0) return;

      const userMsg: ChatMessage = {
        id: uuidv4(),
        channelId: activeChannelId,
        role: "user",
        content,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);

      const discussionMode = currentSettings.discussionMode || "explore";
      const responseOrder = currentSettings.responseOrder || "fixed";

      try {
        if (responseOrder === "moderator") {
          await runModeratorMode(content, enabledAgents, activeChannelId, discussionMode, userMsg);
        } else {
          await runStandardMode(content, enabledAgents, activeChannelId, discussionMode, responseOrder, userMsg);
        }
      } catch (e) {
        console.error("Discussion error:", e);
      } finally {
        setIsLoading(false);
      }
    },
    [activeChannelId, streamModeratorMessage, streamAgentResponse],
  );

  // ========== Moderator mode ==========
  async function runModeratorMode(
    content: string,
    enabledAgents: Agent[],
    channelId: string,
    mode: string,
    userMsg: ChatMessage,
  ) {
    const maxTurns = Math.max(3, Math.min(10, roundtableSettingsRef.current.maxTurns || 5));

    // Build transcript helper
    const buildTranscript = (responses: Array<{ agentName: string; content: string }>) => {
      return responses.map((r) => `${r.agentName}: ${r.content}`).join("\n\n");
    };

    const allResponses: Array<{ agentName: string; content: string }> = [];

    // 1. Moderator opening
    const openingPrompt = buildModeratorOpeningPrompt(enabledAgents, content, mode as "explore" | "debate" | "synthesize", maxTurns);
    const openingRaw = await streamModeratorMessage(openingPrompt, content, channelId);
    const { decision: openingDecision } = parseModeratorDecision(openingRaw);

    // 2. Discussion loop
    let turn = 0;
    let currentDecision: ModeratorDecision = openingDecision;

    while (turn < maxTurns) {
      if (currentDecision.action === "summarize" || currentDecision.action === "end_discussion") {
        break;
      }

      turn++;

      // Determine which agents speak
      let agentsToSpeak: Agent[] = [];
      if (currentDecision.nextAgentIds && currentDecision.nextAgentIds.length > 0) {
        for (const nameEn of currentDecision.nextAgentIds) {
          const found = enabledAgents.find(
            (a) => a.nameEn.toLowerCase() === nameEn.toLowerCase() || a.name === nameEn,
          );
          if (found) agentsToSpeak.push(found);
        }
      }
      // Fallback: if no valid agents found, use all
      if (agentsToSpeak.length === 0) agentsToSpeak = enabledAgents;

      // Build context snapshot using ref for latest messages (#1)
      const contextSnapshot: ChatMessage[] = [
        ...messagesRef.current.filter((m) => m.channelId === channelId),
        userMsg,
        ...allResponses.map((r, i) => ({
          id: `ctx-${i}`,
          channelId,
          role: "agent" as const,
          content: r.content,
          timestamp: Date.now(),
        })),
      ];

      const roundResponses: Array<{ agentName: string; content: string }> = [];

      // Each selected agent speaks
      for (const agent of agentsToSpeak) {
        const responseContent = await streamAgentResponse(
          agent, contextSnapshot, roundResponses, content, channelId, mode, turn, maxTurns,
        );
        roundResponses.push({ agentName: agent.name, content: responseContent });
        allResponses.push({ agentName: agent.name, content: responseContent });
      }

      // Moderator evaluates
      if (turn < maxTurns) {
        const turnPrompt = buildModeratorTurnPrompt(
          enabledAgents, buildTranscript(allResponses), turn, maxTurns, mode as "explore" | "debate" | "synthesize",
        );
        const turnRaw = await streamModeratorMessage(turnPrompt, content, channelId);
        const { decision } = parseModeratorDecision(turnRaw);
        currentDecision = decision;
      }
    }

    // 3. Final summary
    if (allResponses.length > 0) {
      const summaryMsgId = uuidv4();
      setMessages((prev) => [...prev, {
        id: summaryMsgId,
        channelId,
        role: "summary" as const,
        content: "",
        timestamp: Date.now(),
        isStreaming: true,
      }]);
      streamingRef.current.set(summaryMsgId, "");

      const transcript = allResponses.map((r) => `${r.agentName}: ${r.content}`).join("\n\n");
      const summaryPrompt = buildModeratorSummaryPrompt(transcript, content);

      await new Promise<void>((resolve) => {
        streamAndCollect(
          summaryPrompt,
          "请生成讨论总结",
          llmConfigRef.current,
          (text) => {
            const current = streamingRef.current.get(summaryMsgId) || "";
            const updated = current + text;
            streamingRef.current.set(summaryMsgId, updated);
            setMessages((prev) =>
              prev.map((m) => m.id === summaryMsgId ? { ...m, content: updated } : m),
            );
          },
          (fullText) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === summaryMsgId ? { ...m, content: fullText, isStreaming: false } : m,
              ),
            );
            streamingRef.current.delete(summaryMsgId);
            resolve();
          },
          (err) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === summaryMsgId ? { ...m, content: `总结失败: ${err}`, isStreaming: false } : m,
              ),
            );
            streamingRef.current.delete(summaryMsgId);
            resolve();
          },
        );
      });
    }
  }

  // ========== Standard mode (fixed/random) ==========
  async function runStandardMode(
    content: string,
    enabledAgents: Agent[],
    channelId: string,
    discussionMode: string,
    responseOrder: string,
    userMsg: ChatMessage,
  ) {
    const discussionRounds = roundtableSettingsRef.current.discussionRounds || 1;
    const totalRounds = Math.max(1, Math.min(5, discussionRounds));
    const allRoundResponses: Array<{ agentName: string; content: string; round: number }> = [];

    for (let roundNum = 1; roundNum <= totalRounds; roundNum++) {
      const orderedAgents = responseOrder === "random" ? shuffleArray(enabledAgents) : enabledAgents;

      if (roundNum > 1) {
        setMessages((prev) => [...prev, {
          id: uuidv4(),
          channelId,
          role: "round-divider" as const,
          content: `第 ${roundNum} 轮讨论`,
          timestamp: Date.now(),
          roundNumber: roundNum,
        }]);
      }

      // Use ref for latest messages (#1)
      const contextSnapshot: ChatMessage[] = [
        ...messagesRef.current.filter((m) => m.channelId === channelId),
        userMsg,
        ...allRoundResponses.map((r, i) => ({
          id: `ctx-${i}`,
          channelId,
          role: "agent" as const,
          content: r.content,
          timestamp: Date.now(),
        })),
      ];

      const currentRoundResponses: Array<{ agentName: string; content: string }> = [];

      // Create placeholders
      const agentMsgIds = new Map<string, string>();
      const placeholders: ChatMessage[] = [];
      for (const agent of orderedAgents) {
        const msgId = uuidv4();
        agentMsgIds.set(agent.id, msgId);
        placeholders.push({
          id: msgId,
          channelId,
          role: "agent",
          agentId: agent.id,
          content: "",
          timestamp: Date.now(),
          isWaiting: true,
          roundNumber: roundNum,
        });
      }
      setMessages((prev) => [...prev, ...placeholders]);

      for (const agent of orderedAgents) {
        const agentMsgId = agentMsgIds.get(agent.id)!;
        setMessages((prev) =>
          prev.map((m) => m.id === agentMsgId ? { ...m, isWaiting: false, isStreaming: true } : m),
        );
        streamingRef.current.set(agentMsgId, "");

        await new Promise<void>((resolve) => {
          generateRoundtableResponse(
            agent, agentsRef.current, contextSnapshot, currentRoundResponses, content, llmConfigRef.current,
            (text) => {
              const current = streamingRef.current.get(agentMsgId) || "";
              const updated = current + text;
              streamingRef.current.set(agentMsgId, updated);
              setMessages((prev) =>
                prev.map((m) => m.id === agentMsgId ? { ...m, content: updated } : m),
              );
            },
            () => {
              const finalContent = streamingRef.current.get(agentMsgId) || "";
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === agentMsgId ? { ...m, content: finalContent, isStreaming: false } : m,
                ),
              );
              currentRoundResponses.push({ agentName: agent.name, content: finalContent });
              allRoundResponses.push({ agentName: agent.name, content: finalContent, round: roundNum });
              streamingRef.current.delete(agentMsgId);
              resolve();
            },
            (err) => {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === agentMsgId ? { ...m, content: `Error: ${err}`, isStreaming: false } : m,
                ),
              );
              currentRoundResponses.push({ agentName: agent.name, content: `[error]` });
              allRoundResponses.push({ agentName: agent.name, content: `[error]`, round: roundNum });
              streamingRef.current.delete(agentMsgId);
              resolve();
            },
            discussionMode as "explore" | "debate" | "synthesize",
            roundNum,
            totalRounds,
          );
        });
      }
    }

    // Summary for multi-round
    if (totalRounds >= 2 && allRoundResponses.length > 0) {
      const summaryMsgId = uuidv4();
      setMessages((prev) => [...prev, {
        id: summaryMsgId,
        channelId,
        role: "summary" as const,
        content: "",
        timestamp: Date.now(),
        isStreaming: true,
      }]);
      streamingRef.current.set(summaryMsgId, "");

      await new Promise<void>((resolve) => {
        generateSummary(
          allRoundResponses, content, discussionMode as "explore" | "debate" | "synthesize", llmConfigRef.current,
          (text) => {
            const current = streamingRef.current.get(summaryMsgId) || "";
            const updated = current + text;
            streamingRef.current.set(summaryMsgId, updated);
            setMessages((prev) =>
              prev.map((m) => m.id === summaryMsgId ? { ...m, content: updated } : m),
            );
          },
          () => {
            const finalContent = streamingRef.current.get(summaryMsgId) || "";
            setMessages((prev) =>
              prev.map((m) =>
                m.id === summaryMsgId ? { ...m, content: finalContent, isStreaming: false } : m,
              ),
            );
            streamingRef.current.delete(summaryMsgId);
            resolve();
          },
          (err) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === summaryMsgId ? { ...m, content: `总结失败: ${err}`, isStreaming: false } : m,
              ),
            );
            streamingRef.current.delete(summaryMsgId);
            resolve();
          },
        );
      });
    }
  }

  const handleToggleAgentOnline = (agentId: string) => {
    setAgents((prev) => prev.map((a) => a.id === agentId ? { ...a, isOnline: !a.isOnline } : a));
  };

  const handleSaveAgent = (agent: Agent) => {
    setAgents((prev) => {
      const exists = prev.find((a) => a.id === agent.id);
      return exists ? prev.map((a) => a.id === agent.id ? agent : a) : [...prev, agent];
    });
  };

  const handleDeleteAgent = (agentId: string) => {
    setAgents((prev) => prev.filter((a) => a.id !== agentId));
  };

  if (!mounted) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="text-muted-foreground animate-pulse">加载中...</div>
      </div>
    );
  }

  const enabledCount = agents.filter((a) => a.isOnline).length;

  return (
    <div className="h-screen flex bg-background overflow-hidden">
      <RolePool
        agents={agents}
        onToggleAgent={handleToggleAgentOnline}
        onOpenSettings={() => setShowSettings(true)}
        onCreateAgent={() => { setEditingAgent(undefined); setShowAgentEditor(true); }}
        onEditAgent={(agent) => { setEditingAgent(agent); setShowAgentEditor(true); }}
        onDeleteAgent={handleDeleteAgent}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="h-12 border-b border-border flex items-center px-4 shrink-0">
          <Hash className="w-5 h-5 text-muted-foreground mr-2" />
          <span className="font-semibold text-sm">{activeChannel?.name || "选择讨论室"}</span>
          {activeChannel && (
            <span className="text-xs text-muted-foreground ml-2">
              {enabledCount} 位参与者
            </span>
          )}
          <div className="ml-auto flex items-center gap-1">
            {channelMessages.length > 0 && (
              <button
                onClick={() => setMessages((prev) => prev.filter((m) => m.channelId !== activeChannelId))}
                className="p-1.5 rounded-lg hover:bg-surface-hover transition-colors text-muted-foreground hover:text-danger"
                title="清空聊天记录"
                disabled={isLoading}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="p-1.5 rounded-lg hover:bg-surface-hover transition-colors text-muted-foreground"
              title={theme === "dark" ? "切换亮色" : "切换暗色"}
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setShowSettings(true)}
              className="p-1.5 rounded-lg hover:bg-surface-hover transition-colors text-muted-foreground"
              title="设置"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Participant Avatar Bar */}
        {enabledCount > 0 && (
          <div className="border-b border-border px-4 py-2 flex items-center gap-3 overflow-x-auto shrink-0">
            {agents.filter((a) => a.isOnline).map((agent) => (
              <button
                key={agent.id}
                onClick={() => setDetailAgent(agent)}
                className="flex flex-col items-center gap-0.5 group shrink-0"
                title={agent.name}
              >
                <span className="group-hover:scale-110 transition-transform duration-150 cursor-pointer">
                  <AgentAvatar avatar={agent.avatar} name={agent.name} size="lg" />
                </span>
                <span className="text-[10px] text-muted-foreground group-hover:text-foreground transition-colors truncate max-w-[56px]">
                  {agent.name}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto">
          {channelMessages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <div className="text-4xl mb-3">🎯</div>
              <p className="text-sm font-medium">开始圆桌讨论</p>
              <p className="text-xs mt-1 text-muted-foreground/60">
                发送一个问题，{enabledCount} 位 AI 角色将依次回复
              </p>
            </div>
          ) : (
            <div className="py-4">
              {channelMessages.map((msg) => (
                <MessageItem
                  key={msg.id}
                  message={msg}
                  agent={msg.agentId ? agentsMap.get(msg.agentId) : undefined}
                />
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        <MessageInput
          onSend={handleSendMessage}
          disabled={isLoading}
          roundtableSettings={roundtableSettings}
          onUpdateSettings={setRoundtableSettings}
        />
      </div>

      {showAgentEditor && (
        <AgentEditor
          agent={editingAgent}
          llmConfig={llmConfig}
          onSave={handleSaveAgent}
          onClose={() => { setShowAgentEditor(false); setEditingAgent(undefined); }}
        />
      )}

      {detailAgent && (
        <AgentDetailModal
          agent={detailAgent}
          onClose={() => setDetailAgent(null)}
        />
      )}

      {showSettings && (
        <SettingsModal
          config={llmConfig}
          roundtableSettings={roundtableSettings}
          onSave={(cfg) => setLLMConfig(cfg)}
          onSaveRoundtable={(settings) => setRoundtableSettings(settings)}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
