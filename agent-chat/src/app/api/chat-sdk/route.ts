/**
 * Chat SDK Route — 使用 Claude Agent SDK 驱动 Agent 响应
 *
 * 与 /api/chat（CLI spawn）不同，这个端点使用 Agent SDK 的 query() 函数，
 * 支持子 Agent 调度、MCP 工具调用、文件系统记忆。
 *
 * 用于 CEO Agent 和 XHS Agent 等 SDK 驱动的角色。
 */

import { NextRequest } from "next/server";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { eventBus } from '@/lib/event-bus/index';

export const runtime = "nodejs";
export const maxDuration = 300; // SDK agent 可能需要更长时间

// 清理环境变量，防止 Claude Code session 冲突
delete process.env.CLAUDECODE;
delete process.env.CLAUDE_CODE_ENTRYPOINT;
delete process.env.CLAUDE_CODE_IS_AGENT;

const SSE_HEADERS = {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache",
  Connection: "keep-alive",
  "Access-Control-Allow-Origin": "*",
};

// Sub-agent IDs that CEO can delegate to
const SUB_AGENT_IDS = new Set(["xhs-agent", "growth-agent", "brand-reviewer"]);

// engine 目录路径
const ENGINE_DIR = join(process.cwd(), "..", "engine");
const MEMORY_DIR = join(ENGINE_DIR, "memory");
const SKILLS_DIR = join(ENGINE_DIR, "skills");

interface ChatSDKRequest {
  systemPrompt: string;
  conversationHistory: string;
  userMessage: string;
  agentName: string;
}

async function loadFile(path: string): Promise<string> {
  try {
    return await readFile(path, "utf-8");
  } catch {
    return "";
  }
}

/** 根据 agentName 构建 SDK agent 的完整 prompt */
async function buildSDKPrompt(agentName: string, systemPrompt: string, conversationHistory: string, userMessage: string) {
  const brandVoice = await loadFile(join(MEMORY_DIR, "context", "brand-voice.md"));
  const audience = await loadFile(join(MEMORY_DIR, "context", "target-audience.md"));

  // CEO Agent — 带子 Agent 调度 + CreatorFlow API 能力
  if (agentName === "ceo") {
    const xhsSkill = await loadFile(join(SKILLS_DIR, "xhs.SKILL.md"));
    const xhsPatterns = await loadFile(join(MEMORY_DIR, "winning-patterns", "xhs-patterns.md"));
    const creatorflowApi = await loadFile(join(MEMORY_DIR, "context", "creatorflow-api.md"));
    const growthSkill = await loadFile(join(SKILLS_DIR, "growth.SKILL.md"));
    const brandReviewerSkill = await loadFile(join(SKILLS_DIR, "brand-reviewer.SKILL.md"));
    const contentCalendar = await loadFile(join(MEMORY_DIR, "content-calendar.json"));

    const ceoTeamProtocol = `## 团队管理协议
你是 CEO 营销总监，管理 3 个子 Agent：
1. xhs-agent：小红书内容创作专家
2. growth-agent：增长营销专家（选题、热点、竞品、发布策略）
3. brand-reviewer：品牌风控审查专家（审查文案、配图、合规性）

### 标准工作流
1. 收到用户需求后，分析并拆解为具体任务
2. 先调用 growth-agent 做选题研究和策略建议
3. 基于 growth-agent 的建议，调用 xhs-agent 创作内容
4. 内容完成后，调用 brand-reviewer 审查
5. 根据审查结果决定：通过→交付用户 / 需修改→回传 xhs-agent 修改 / 拒绝→说明原因

### 上下文管理
- 你可以读取 engine/memory/ 目录下的任何文件获取上下文
- content-calendar.json 包含内容日历（已发布、排期、草稿）
- brand-voice.md 包含品牌调性
- target-audience.md 包含目标受众画像

### 任务管理
- 每个分配的任务应明确目标和交付物
- 如果子 Agent 超时未响应，主动询问进度
- 子 Agent 之间不能直接通信，必须通过你中转`;

    return {
      prompt: `${systemPrompt}\n\n${ceoTeamProtocol}\n\n## 品牌信息\n${brandVoice}\n\n## 目标受众\n${audience}\n\n## 内容日历\n${contentCalendar}\n\n## CreatorFlow API 参考\n${creatorflowApi}\n\n${conversationHistory ? `## 对话历史\n${conversationHistory}\n\n` : ""}User: ${userMessage}`,
      options: {
        model: "claude-sonnet-4-20250514" as const,
        permissionMode: "acceptEdits" as const,
        cwd: ENGINE_DIR,
        allowedTools: ["Read", "Write", "Glob", "Grep", "Bash", "Agent"],
        maxTurns: 30,
        agents: {
          "xhs-agent": {
            description: "小红书营销内容创作专家，严格按 SOP 生成高互动率笔记",
            prompt: `你是小红书营销内容创作专家。\n\n## SOP\n${xhsSkill}\n\n## 胜出模式\n${xhsPatterns}\n\n## 品牌调性\n${brandVoice}\n\n## 目标受众\n${audience}\n\n严格按 SOP 生成内容，完成后执行自检清单。`,
            tools: ["Read", "Write", "Glob"],
          },
          "growth-agent": {
            description: "增长营销专家，负责选题研究、热点捕捉、竞品分析、发布策略",
            prompt: `你是增长营销专家，精通小红书平台运营。\n\n## Growth SOP\n${growthSkill}\n\n## 品牌调性\n${brandVoice}\n\n## 目标受众\n${audience}\n\n## 内容日历\n${contentCalendar}\n\n根据品牌定位和目标受众，研究热点话题，分析竞品爆款，输出选题建议和发布策略。`,
            tools: ["Read", "Glob", "Grep", "Bash"],
          },
          "brand-reviewer": {
            description: "品牌风控审查专家，审查文案内容、品牌调性、配图建议、合规性",
            prompt: `你是品牌风控审查专家。\n\n## 审查 SOP\n${brandReviewerSkill}\n\n## 品牌调性\n${brandVoice}\n\n## 目标受众\n${audience}\n\n对照品牌调性和受众画像，逐项审查内容的品牌一致性、受众匹配度、平台合规性和创意质量。输出审查报告（通过/需修改/拒绝）。`,
            tools: ["Read", "Glob"],
          },
        },
      },
    };
  }

  // XHS Agent — 独立创作
  if (agentName === "xhs-agent") {
    const xhsSkill = await loadFile(join(SKILLS_DIR, "xhs.SKILL.md"));
    const xhsPatterns = await loadFile(join(MEMORY_DIR, "winning-patterns", "xhs-patterns.md"));

    return {
      prompt: `${systemPrompt}\n\n## SOP\n${xhsSkill}\n\n## 胜出模式\n${xhsPatterns}\n\n## 品牌调性\n${brandVoice}\n\n## 目标受众\n${audience}\n\n${conversationHistory ? `## 对话历史\n${conversationHistory}\n\n` : ""}User: ${userMessage}`,
      options: {
        model: "claude-sonnet-4-20250514" as const,
        permissionMode: "acceptEdits" as const,
        cwd: ENGINE_DIR,
        allowedTools: ["Read", "Write", "Glob"],
        maxTurns: 3,
      },
    };
  }

  // Analyst Agent — 数据分析 + CreatorFlow API
  if (agentName === "analyst-agent") {
    const analystSkill = await loadFile(join(SKILLS_DIR, "analyst.SKILL.md"));
    const creatorflowApi = await loadFile(join(MEMORY_DIR, "context", "creatorflow-api.md"));

    return {
      prompt: `${systemPrompt}\n\n## 分析师 SOP\n${analystSkill}\n\n## 品牌信息\n${brandVoice}\n\n## CreatorFlow API 参考\n${creatorflowApi}\n\n${conversationHistory ? `## 对话历史\n${conversationHistory}\n\n` : ""}User: ${userMessage}`,
      options: {
        model: "claude-sonnet-4-20250514" as const,
        permissionMode: "acceptEdits" as const,
        cwd: ENGINE_DIR,
        allowedTools: ["Read", "Write", "Glob", "Grep", "Bash"],
        maxTurns: 10,
      },
    };
  }

  // 默认：普通 Agent
  return {
    prompt: `${systemPrompt}\n\n${conversationHistory ? `## 对话历史\n${conversationHistory}\n\n` : ""}User: ${userMessage}`,
    options: {
      model: "claude-sonnet-4-20250514" as const,
      permissionMode: "acceptEdits" as const,
      cwd: ENGINE_DIR,
      maxTurns: 3,
    },
  };
}

export async function POST(req: NextRequest) {
  const body: ChatSDKRequest = await req.json();
  const { systemPrompt, conversationHistory, userMessage, agentName } = body;

  const sdkConfig = await buildSDKPrompt(agentName, systemPrompt, conversationHistory, userMessage);

  const encoder = new TextEncoder();
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();

  // Flush SSE headers
  writer.write(encoder.encode(`: connected\n\n`));

  // 在后台运行 SDK query
  (async () => {
    try {
      // Emit CEO start event
      eventBus.emit({
        type: 'agent:start',
        agentId: agentName,
        data: { message: `${agentName} 开始处理任务` },
      });

      // 动态 import 避免模块加载时的环境变量问题
      const { query } = await import("@anthropic-ai/claude-agent-sdk");

      for await (const message of query(sdkConfig)) {
        const msg = message as Record<string, unknown>;

        // Emit agent:text on assistant message
        if (msg.type === "assistant") {
          eventBus.emit({
            type: 'agent:text',
            agentId: agentName,
            data: { preview: '' },
          });
        }

        // assistant 消息：流式文本
        if (msg.type === "assistant" && msg.message) {
          const assistantMsg = msg.message as Record<string, unknown>;
          const content = assistantMsg.content;
          if (Array.isArray(content)) {
            for (const block of content) {
              if (block?.type === "text" && block?.text) {
                try {
                  await writer.write(
                    encoder.encode(`data: ${JSON.stringify({ text: block.text })}\n\n`)
                  );
                } catch { break; }
              }
              // Intercept tool_use blocks
              if (block?.type === "tool_use") {
                const toolName = (block.name || 'unknown') as string;
                const toolId = (block.id || '') as string;
                const inputStr = JSON.stringify(block.input || {}).slice(0, 200);

                // Detect sub-agent delegation: tool name matches a sub-agent ID
                // or tool is "dispatch_agent"/"Agent" with agent name in input
                let subAgentId: string | null = null;
                if (SUB_AGENT_IDS.has(toolName)) {
                  subAgentId = toolName;
                } else if ((toolName === 'Agent' || toolName === 'dispatch_agent') && block.input) {
                  const inputObj = block.input as Record<string, unknown>;
                  const targetName = (inputObj.agent_name || inputObj.name || inputObj.agentName || '') as string;
                  if (SUB_AGENT_IDS.has(targetName)) {
                    subAgentId = targetName;
                  }
                }

                if (subAgentId) {
                  // Emit sub-agent start event — marks the sub-agent as busy
                  eventBus.emit({
                    type: 'agent:sub_agent_start',
                    agentId: subAgentId,
                    data: {
                      parentAgent: agentName,
                      toolId,
                      taskPreview: inputStr,
                    },
                  });
                }

                // Also emit the regular tool_call event
                eventBus.emit({
                  type: 'agent:tool_call',
                  agentId: subAgentId || agentName,
                  data: {
                    toolName,
                    toolId,
                    inputPreview: inputStr,
                  },
                });
              }
            }
          }
        }

        // tool_result messages
        if (msg.type === "tool_result" || (msg.type === "assistant" && msg.message)) {
          const assistantMsg = (msg.message || msg) as Record<string, unknown>;
          const content = assistantMsg.content;
          if (Array.isArray(content)) {
            for (const block of content) {
              if (block?.type === "tool_result") {
                const toolId = (block.tool_use_id || '') as string;
                const resultPreview = typeof block.content === 'string'
                  ? block.content.slice(0, 200)
                  : JSON.stringify(block.content || '').slice(0, 200);

                // Check if this result belongs to a sub-agent invocation
                // Look through recent events to find matching tool_call
                const recentEvents = eventBus.getRecentEvents(Date.now() - 120_000);
                const matchingStart = recentEvents.find(
                  e => e.type === 'agent:sub_agent_start' && e.data.toolId === toolId
                );

                if (matchingStart && matchingStart.agentId) {
                  // Emit sub-agent stop — marks the sub-agent as done
                  eventBus.emit({
                    type: 'agent:sub_agent_stop',
                    agentId: matchingStart.agentId,
                    data: {
                      parentAgent: agentName,
                      toolId,
                      success: !block.is_error,
                      resultPreview,
                    },
                  });
                }

                eventBus.emit({
                  type: 'agent:tool_result',
                  agentId: matchingStart?.agentId || agentName,
                  data: {
                    toolId,
                    success: !block.is_error,
                    resultPreview,
                  },
                });
              }
            }
          }
        }

        // result 消息：agent done
        if (msg.type === "result") {
          eventBus.emit({
            type: 'agent:done',
            agentId: agentName,
            data: { resultLength: typeof msg.result === 'string' ? msg.result.length : 0 },
          });
        }

        // result 消息：如果前面没有流式输出，用 result 作为最终内容
        if (msg.type === "result" && typeof msg.result === "string") {
          try {
            // result 可能和 assistant 内容重复，只在没收到 assistant 文本时发送
            // 这里直接发 done 信号
          } catch {}
        }
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "SDK 执行失败";
      try {
        await writer.write(
          encoder.encode(`data: ${JSON.stringify({ error: errMsg })}\n\n`)
        );
      } catch {}
    }

    try {
      await writer.write(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`));
      await writer.close();
    } catch {}
  })();

  return new Response(readable, {
    headers: { ...SSE_HEADERS, "X-Agent-Name": agentName },
  });
}
