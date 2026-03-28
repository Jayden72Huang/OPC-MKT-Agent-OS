import { Agent, ChatMessage, DiscussionMode, LLMConfig, ModeratorDecision } from "@/types";

// ========== Moderator Agent ==========

export const MODERATOR_AGENT: Agent = {
  id: "__moderator__",
  name: "主持人",
  nameEn: "Moderator",
  role: "圆桌讨论主持人，负责引导讨论方向、调度发言顺序、检测讨论质量、总结共识与分歧",
  color: "#6366f1",
  avatar: "🎙️",
  systemPrompt: "",
  personalityStrength: 50,
  isOnline: true,
  category: "系统",
};

// ========== Discussion Mode Instructions ==========

const MODE_INSTRUCTIONS: Record<DiscussionMode, { label: string; agentGuide: string; roundContinue: string }> = {
  explore: {
    label: "发散探索",
    agentGuide: `讨论模式：发散探索
- 提出新的角度、可能性和假设
- 鼓励联想和跨领域思考
- 不急于下结论，多问"如果..."、"还有没有可能..."
- 可以提出看似不相关但有启发的类比`,
    roundContinue: "请基于之前的讨论，提出新的角度或被忽略的可能性。不要重复已有观点，而是拓展思考边界。",
  },
  debate: {
    label: "聚焦辩论",
    agentGuide: `讨论模式：聚焦辩论
- 找出其他角色观点中的逻辑漏洞或隐含假设
- 用反例和证据挑战对方
- 明确表达同意或反对，并给出理由
- 追问"证据是什么？"、"这个推论成立的前提是？"`,
    roundContinue: "请针对之前讨论中最有争议的观点展开辩论。挑战你不同意的论点，强化你认为正确的立场，给出具体理由。",
  },
  synthesize: {
    label: "综合分析",
    agentGuide: `讨论模式：综合分析
- 寻找不同观点之间的共同点和互补性
- 尝试整合多个视角形成更完整的理解
- 指出哪些问题已经有了清晰答案，哪些还需要深入
- 提炼出可操作的结论或框架`,
    roundContinue: "请综合之前所有讨论，提炼核心洞察。指出哪些观点可以整合，哪些分歧背后的根本原因是什么。",
  },
};

// ========== Moderator Prompts ==========

export function buildModeratorOpeningPrompt(
  agents: Agent[],
  userMessage: string,
  mode: DiscussionMode,
  maxTurns: number,
): string {
  const agentList = agents
    .map((a) => `- ${a.name}（@${a.nameEn}）: ${a.role}`)
    .join("\n");
  const modeInfo = MODE_INSTRUCTIONS[mode];

  return `你是一位圆桌讨论的主持人。你的职责是引导高质量的多角色讨论。

当前参与者：
${agentList}

讨论模式：${modeInfo.label}
最多讨论轮次：${maxTurns}

用户提出了以下问题：
「${userMessage}」

请：
1. 用1-2句话简短开场，说明这个问题值得从哪些角度探讨
2. 决定谁最适合首先发言（可以选1-3位），以及为什么

在回复最后，必须输出决策JSON（用 \`\`\`json 包裹）：
\`\`\`json
{
  "action": "call_agents",
  "nextAgentIds": ["agent的nameEn，如Freud"],
  "reason": "选择理由"
}
\`\`\`

注意：nextAgentIds 使用角色的英文名（nameEn字段）。`;
}

export function buildModeratorTurnPrompt(
  agents: Agent[],
  transcript: string,
  currentTurn: number,
  maxTurns: number,
  mode: DiscussionMode,
): string {
  const agentList = agents
    .map((a) => `- ${a.name}（@${a.nameEn}）: ${a.role}`)
    .join("\n");
  const modeInfo = MODE_INSTRUCTIONS[mode];

  return `你是圆桌讨论主持人。请分析当前讨论进展并决定下一步。

参与者：
${agentList}

讨论模式：${modeInfo.label}
当前进度：第 ${currentTurn}/${maxTurns} 轮

讨论记录：
${transcript}

请检查：
1. 是否有观点在重复？
2. 是否偏离了原始话题？
3. 是否已达成共识？
4. 哪些角色的视角还没有被充分表达？
5. 有哪些值得追问和深挖的点？

输出要求：
1. 先用1-2句话点评当前讨论（会展示给用户看）
2. 如果要继续讨论，可以@特定角色并提出具体追问方向
3. 如果讨论已经充分或达到轮次上限，选择总结

${currentTurn >= maxTurns - 1 ? "⚠️ 已接近最大轮次，请倾向于总结讨论。" : ""}

在回复最后，必须输出决策JSON（用 \`\`\`json 包裹）：
\`\`\`json
{
  "action": "call_agents 或 summarize 或 end_discussion",
  "nextAgentIds": ["要发言的角色nameEn"],
  "reason": "决策理由"
}
\`\`\`

action说明：
- "call_agents": 让指定角色发言（nextAgentIds必填）
- "summarize": 结束讨论并生成总结
- "end_discussion": 讨论已经充分，直接结束`;
}

export function buildModeratorSummaryPrompt(
  transcript: string,
  userMessage: string,
): string {
  return `你是圆桌讨论主持人。讨论已经结束，请生成最终总结。

用户原始问题：「${userMessage}」

完整讨论记录：
${transcript}

请输出结构化总结：

## 核心共识
（所有或多数角色认同的观点，标注提出者）

## 关键分歧
（存在的主要争议，以及各方立场）

## 重要洞察
（讨论中最有价值的观点、类比或框架）

## 待深入探讨
（提出但未充分展开的问题，建议下一步讨论方向）

要求：简明扼要，每个板块3-5条，标注是哪位角色提出的。`;
}

// ========== @Mention Parsing ==========

export function parseMentions(text: string, agents: Agent[]): Agent[] {
  const mentioned: Agent[] = [];
  for (const agent of agents) {
    const patterns = [
      `@${agent.nameEn}`,
      `@${agent.name}`,
    ];
    for (const p of patterns) {
      if (text.includes(p) && !mentioned.find((a) => a.id === agent.id)) {
        mentioned.push(agent);
      }
    }
  }
  return mentioned;
}

// ========== Moderator Decision Parsing ==========

export function parseModeratorDecision(text: string): { displayText: string; decision: ModeratorDecision } {
  const defaultDecision: ModeratorDecision = {
    action: "end_discussion",
    nextAgentIds: [],
    reason: "无法解析决策",
  };

  // Extract JSON block
  const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/);
  if (!jsonMatch) {
    return { displayText: text.trim(), decision: defaultDecision };
  }

  const displayText = text.replace(/```json\s*[\s\S]*?\s*```/, "").trim();

  try {
    const parsed = JSON.parse(jsonMatch[1]) as ModeratorDecision;
    if (!parsed.action) parsed.action = "end_discussion";
    if (!parsed.nextAgentIds) parsed.nextAgentIds = [];
    if (!parsed.reason) parsed.reason = "";
    return { displayText, decision: parsed };
  } catch {
    return { displayText: text.trim(), decision: defaultDecision };
  }
}

// ========== Standard Agent Prompts ==========

export function buildRoundtableSystemPrompt(
  agent: Agent,
  allAgents: Agent[],
  personalityStrength: number,
  mode: DiscussionMode,
  roundNumber: number,
  totalRounds: number,
): string {
  const otherAgents = allAgents
    .filter((a) => a.id !== agent.id && a.isOnline)
    .map((a) => `- ${a.name}（@${a.nameEn}）: ${a.role}`)
    .join("\n");

  let personalityInstruction: string;
  if (personalityStrength <= 30) {
    personalityInstruction = "保持客观中立，以事实和数据为主，减少个人风格的表达";
  } else if (personalityStrength <= 70) {
    personalityInstruction = "在保持专业的同时，适度展现你的个性和观点倾向";
  } else {
    personalityInstruction = "大胆展现你的个性，用你独特的视角和表达方式来回应，可以有强烈的观点";
  }

  const modeInfo = MODE_INSTRUCTIONS[mode];
  const wordLimit = mode === "synthesize" && roundNumber > 1 ? 600 : 500;

  let roundGuide = "";
  if (totalRounds > 1) {
    if (roundNumber === 1) {
      roundGuide = "这是第一轮讨论，请先给出你的核心观点和初步分析。";
    } else if (roundNumber === totalRounds) {
      roundGuide = `这是最后一轮（第${roundNumber}轮），请给出经过多轮讨论后的最终观点。`;
    } else {
      roundGuide = `这是第${roundNumber}轮讨论（共${totalRounds}轮），请基于前面的讨论深入展开。`;
    }
  }

  return `${agent.systemPrompt}

---
你正在参与一场圆桌讨论。

当前讨论中的其他角色：
${otherAgents || "暂无其他角色"}

${modeInfo.agentGuide}

个性表达指引（当前强度: ${personalityStrength}/100）：
${personalityInstruction}

${roundGuide}

重要规则：
1. 你是 ${agent.name}（@${agent.nameEn}），只用你的专业视角回答
2. 用中文回复，控制在 ${wordLimit} 字以内
3. 如果前面有其他角色发言，必须回应他们的观点（引用、补充、反驳或整合）
4. 不同意别人观点时直接说出来并给理由
5. 每次发言要有新的贡献，不要重复之前已经说过的内容
6. 你可以用 @角色英文名 来提及其他角色`;
}

export function buildRoundtableContext(
  previousMessages: ChatMessage[],
  currentRoundResponses: Array<{ agentName: string; content: string }>,
  userMessage: string,
  roundNumber: number,
  mode: DiscussionMode,
  agentNames?: Map<string, string>,
): string {
  const historyLimit = roundNumber > 1 ? 40 : 20;

  const historyLines = previousMessages
    .slice(-historyLimit)
    .map((msg) => {
      if (msg.role === "user") return `用户: ${msg.content}`;
      if (msg.role === "summary") return `[讨论总结]: ${msg.content}`;
      if (msg.role === "moderator") return `[主持人]: ${msg.content}`;
      const name = (agentNames && msg.agentId) ? (agentNames.get(msg.agentId) || msg.agentId) : (msg.agentId || "Agent");
      return `${name}: ${msg.content}`;
    });

  const roundLines = currentRoundResponses.map(
    (r) => `${r.agentName}: ${r.content}`,
  );

  const allContext = [...historyLines, ...roundLines].join("\n");

  if (roundNumber > 1) {
    const modeInfo = MODE_INSTRUCTIONS[mode];
    return `对话历史：\n${allContext}\n\n[第${roundNumber}轮讨论指引] ${modeInfo.roundContinue}`;
  }

  if (!allContext) return userMessage;
  return `对话历史：\n${allContext}\n\n当前用户消息：${userMessage}`;
}

// ========== SSE Streaming ==========

async function streamSSEResponse(
  endpoint: string,
  body: object,
  onChunk: (text: string) => void,
  onDone: () => void,
  onError: (err: string) => void,
): Promise<void> {
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      onError(`API 错误: ${response.status} ${response.statusText}`);
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) {
      onError("No response stream");
      return;
    }

    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data: ")) continue;

        try {
          const json: Record<string, unknown> = JSON.parse(trimmed.slice(6));
          if (json.error) { onError(String(json.error)); return; }
          if (json.done) { onDone(); return; }
          if (json.text) { onChunk(String(json.text)); }
        } catch { /* skip malformed */ }
      }
    }

    onDone();
  } catch (err) {
    onError(err instanceof Error ? err.message : "请求失败");
  }
}

// ========== Streaming helpers ==========

/** Stream a response and collect the full text */
export function streamAndCollect(
  systemPrompt: string,
  userMessage: string,
  llmConfig: LLMConfig,
  onChunk: (text: string) => void,
  onDone: (fullText: string) => void,
  onError: (err: string) => void,
  conversationHistory?: string,
): void {
  let collected = "";
  streamSSEResponse(
    "/api/chat-api",
    { systemPrompt, conversationHistory: conversationHistory || "", userMessage, llmConfig },
    (text) => { collected += text; onChunk(text); },
    () => onDone(collected),
    onError,
  );
}

// ========== Standard Agent Response ==========

export async function generateRoundtableResponse(
  agent: Agent,
  allAgents: Agent[],
  previousMessages: ChatMessage[],
  currentRoundResponses: Array<{ agentName: string; content: string }>,
  userMessage: string,
  llmConfig: LLMConfig,
  onChunk: (text: string) => void,
  onDone: () => void,
  onError: (err: string) => void,
  mode: DiscussionMode = "explore",
  roundNumber: number = 1,
  totalRounds: number = 1,
): Promise<void> {
  const systemPrompt = buildRoundtableSystemPrompt(
    agent, allAgents, agent.personalityStrength, mode, roundNumber, totalRounds,
  );
  // Build agentId → displayName map for readable context (#5)
  const agentNames = new Map(allAgents.map((a) => [a.id, a.name]));
  const conversationContext = buildRoundtableContext(
    previousMessages, currentRoundResponses, userMessage, roundNumber, mode, agentNames,
  );

  await streamSSEResponse(
    "/api/chat-api",
    {
      systemPrompt,
      conversationHistory: conversationContext,
      userMessage: roundNumber > 1 ? MODE_INSTRUCTIONS[mode].roundContinue : userMessage,
      llmConfig,
    },
    onChunk,
    onDone,
    onError,
  );
}

// ========== Summary (for non-moderator mode) ==========

export async function generateSummary(
  allRoundResponses: Array<{ agentName: string; content: string; round: number }>,
  userMessage: string,
  mode: DiscussionMode,
  llmConfig: LLMConfig,
  onChunk: (text: string) => void,
  onDone: () => void,
  onError: (err: string) => void,
): Promise<void> {
  let transcript = `用户提问：${userMessage}\n\n`;
  const grouped = new Map<number, Array<{ agentName: string; content: string }>>();
  for (const r of allRoundResponses) {
    const list = grouped.get(r.round) || [];
    list.push(r);
    grouped.set(r.round, list);
  }
  for (const [round, responses] of Array.from(grouped.entries()).sort((a, b) => a[0] - b[0])) {
    transcript += `--- 第${round}轮 ---\n`;
    for (const r of responses) transcript += `${r.agentName}: ${r.content}\n\n`;
  }

  await streamSSEResponse(
    "/api/chat-api",
    {
      systemPrompt: buildModeratorSummaryPrompt(transcript, userMessage),
      conversationHistory: "",
      userMessage: "请生成讨论总结",
      llmConfig,
    },
    onChunk,
    onDone,
    onError,
  );
}
