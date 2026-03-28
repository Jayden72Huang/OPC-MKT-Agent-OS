# 多 Agent 编排引擎架构方案

**完成时间**: 2026-03-28
**参与人员**: @PM（架构设计）

---

## 一、目标

实现本地桌面 App 内的多 Agent 协作系统：
- 用户发一条指令 → CEO Agent 自动拆解 → 子 Agent 并发执行 → 结果聚合交付
- 不依赖 Claude Code CLI，只需 API Key（BYO-Key）
- 支持多 LLM Provider（Claude / OpenAI / DeepSeek）

---

## 二、整体架构

```
┌─────────────────────── Electron Desktop App ───────────────────────┐
│                                                                     │
│  Renderer (React UI)                                                │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐              │
│  │ Chat Input   │  │ Agent Status │  │ Task Board   │              │
│  │ "帮我做X推广" │  │ 🔴CEO 🟢XHS │  │ ✅1 🔄2 ⏳3 │              │
│  └──────┬───────┘  └──────▲───────┘  └──────▲───────┘              │
│         │ IPC             │ IPC             │ IPC                   │
│  ═══════╪═════════════════╪═════════════════╪═══════════════════    │
│         ▼                 │                 │                       │
│  Main Process                                                       │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │                    Orchestrator（编排器）                     │   │
│  │                                                             │   │
│  │  ① 接收用户指令                                              │   │
│  │  ② 调 CEO Agent → 返回执行计划（JSON）                       │   │
│  │  ③ 解析计划 → 写入 TaskQueue                                 │   │
│  │  ④ 调度器按依赖关系派发子任务                                  │   │
│  │  ⑤ 子 Agent 并发执行                                         │   │
│  │  ⑥ 结果回流 → CEO 终审                                       │   │
│  │  ⑦ 推送结果到 UI                                             │   │
│  └────────┬────────────────────────────────────────────────────┘   │
│           │                                                         │
│  ┌────────▼────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │  LLM Client     │  │  TaskQueue   │  │  Agent Registry      │  │
│  │  (SDK 直调)      │  │  (Outbox)    │  │  (14 个 Agent 定义)  │  │
│  │                  │  │              │  │                      │  │
│  │ ┌──────────────┐│  │  持久化到     │  │  CEO, XHS, X/Twitter │  │
│  │ │ Anthropic SDK││  │  JSON 文件    │  │  Meta, SEO, GEO...   │  │
│  │ │ OpenAI SDK   ││  │              │  │                      │  │
│  │ │ DeepSeek     ││  │  状态机:      │  │  每个 Agent 有:       │  │
│  │ └──────────────┘│  │  pending →    │  │  - SKILL.md (SOP)    │  │
│  │                  │  │  running →    │  │  - model 偏好        │  │
│  │  baseUri +       │  │  done/error   │  │  - tools 权限        │  │
│  │  authToken       │  │              │  │                      │  │
│  └──────────────────┘  └──────────────┘  └──────────────────────┘  │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 三、核心模块设计

### 3.1 LLM Client（SDK 直调层）

替代 CLI Bridge，直接用 SDK 调 API：

```typescript
// desktop/src/main/llm-client.ts

import Anthropic from '@anthropic-ai/sdk'

interface LLMConfig {
  provider: 'claude' | 'openai' | 'deepseek'
  apiKey: string
  baseUrl?: string
  model?: string
}

class LLMClient {
  private anthropic: Anthropic

  constructor(config: LLMConfig) {
    this.anthropic = new Anthropic({
      apiKey: config.apiKey,
      baseURL: config.baseUrl,  // 支持自定义地址
    })
  }

  // 单次调用 — 非流式
  async call(params: {
    system: string
    messages: Array<{ role: 'user' | 'assistant'; content: string }>
    model?: string
    maxTokens?: number
  }): Promise<string> {
    const res = await this.anthropic.messages.create({
      model: params.model ?? 'claude-sonnet-4-20250514',
      max_tokens: params.maxTokens ?? 8192,
      system: params.system,
      messages: params.messages,
    })
    return res.content
      .filter(b => b.type === 'text')
      .map(b => b.text)
      .join('')
  }

  // 流式调用 — 实时推送
  async *stream(params: {
    system: string
    messages: Array<{ role: 'user' | 'assistant'; content: string }>
    model?: string
    maxTokens?: number
  }): AsyncGenerator<{ type: 'text' | 'done'; text?: string }> {
    const stream = this.anthropic.messages.stream({
      model: params.model ?? 'claude-sonnet-4-20250514',
      max_tokens: params.maxTokens ?? 8192,
      system: params.system,
      messages: params.messages,
    })

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        yield { type: 'text', text: event.delta.text }
      }
    }
    yield { type: 'done' }
  }
}
```

**关键**：`baseUrl` 支持用户填自定义地址（OpenRouter、one-api 等代理），`apiKey` 从 safeStorage 读取。

---

### 3.2 TaskQueue（Outbox 持久化队列）

借鉴 Golutra 的 Outbox Pattern：

```typescript
// desktop/src/main/task-queue.ts

interface AgentTask {
  id: string                          // ULID
  campaignId: string                  // 所属 Campaign
  agentId: string                     // 目标 Agent
  type: 'plan' | 'execute' | 'review' // 任务类型
  status: 'pending' | 'running' | 'done' | 'error' | 'cancelled'
  priority: number                    // 0=最高

  // 依赖关系
  dependsOn: string[]                 // 依赖的 task ID 列表

  // 输入输出
  input: {
    prompt: string                    // 发给 Agent 的指令
    context?: Record<string, string>  // 上游 Agent 的输出作为上下文
  }
  output?: {
    result: string                    // Agent 输出
    tokens: number                    // 消耗的 token 数
    duration: number                  // 执行时间(ms)
  }

  // 重试
  retryCount: number
  maxRetries: number                  // 默认 3
  lastError?: string

  // 时间戳
  createdAt: string
  startedAt?: string
  finishedAt?: string
}

class TaskQueue {
  private filePath: string  // 持久化到 JSON 文件

  // 添加任务
  enqueue(task: Omit<AgentTask, 'id' | 'status' | 'createdAt'>): AgentTask

  // 获取可执行的任务（依赖已完成 + 状态为 pending）
  getReady(): AgentTask[]

  // 更新任务状态
  updateStatus(id: string, status: AgentTask['status'], output?: AgentTask['output']): void

  // 获取 Campaign 进度
  getCampaignProgress(campaignId: string): {
    total: number
    done: number
    running: number
    error: number
    pending: number
  }
}
```

**持久化**：每次状态变更都写入 JSON 文件。App 崩溃重启后，pending/running 状态的任务自动恢复执行。

---

### 3.3 Orchestrator（编排器）— 核心！

```typescript
// desktop/src/main/orchestrator.ts

class Orchestrator {
  private llm: LLMClient
  private queue: TaskQueue
  private registry: AgentRegistry
  private maxConcurrent: number = 3  // 最多同时跑 3 个 Agent
  private running: Map<string, AbortController> = new Map()

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 主入口：用户发起任务
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  async execute(userPrompt: string): Promise<void> {
    const campaignId = generateId('campaign')

    // ① CEO Agent 制定计划
    this.emitStatus('ceo', 'busy', '正在制定执行计划...')
    const plan = await this.planWithCEO(userPrompt)

    // ② 解析计划 → 写入任务队列
    const tasks = this.parsePlan(plan, campaignId)
    for (const task of tasks) {
      this.queue.enqueue(task)
    }
    this.emitProgress(campaignId)

    // ③ 启动调度循环
    await this.scheduleLoop(campaignId)

    // ④ CEO 终审
    await this.reviewWithCEO(campaignId)
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // Step 1: CEO 制定计划
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  private async planWithCEO(userPrompt: string): Promise<AgentPlan> {
    const ceoSkill = this.registry.getSkill('ceo')

    const result = await this.llm.call({
      system: `${ceoSkill}

你是 CEO Agent。收到用户任务后，输出 JSON 格式的执行计划。

输出格式（严格 JSON）：
{
  "summary": "任务摘要",
  "tasks": [
    {
      "agentId": "x-twitter-agent",
      "description": "生成 3 条 X 推文",
      "prompt": "请根据以下策略生成 3 条推文...",
      "dependsOn": [],
      "priority": 1
    },
    {
      "agentId": "brand-reviewer",
      "description": "审核所有内容",
      "prompt": "请审核以下内容的品牌合规性...",
      "dependsOn": ["x-twitter-agent", "meta-ads-agent"],
      "priority": 2
    }
  ]
}

dependsOn 填 agentId，表示该任务需要等这些 Agent 完成后才能开始。
空数组 [] 表示无依赖，可立即执行。`,
      messages: [{ role: 'user', content: userPrompt }],
      model: 'claude-sonnet-4-20250514',
    })

    return JSON.parse(result)  // 解析 CEO 输出的 JSON 计划
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // Step 2: 调度循环（核心调度逻辑）
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  private async scheduleLoop(campaignId: string): Promise<void> {
    while (true) {
      const progress = this.queue.getCampaignProgress(campaignId)

      // 全部完成或全部失败 → 退出
      if (progress.pending === 0 && progress.running === 0) break

      // 获取可执行的任务（依赖已满足）
      const readyTasks = this.queue.getReady()
        .filter(t => t.campaignId === campaignId)

      // 控制并发数
      const slots = this.maxConcurrent - this.running.size
      const toRun = readyTasks.slice(0, slots)

      // 并发启动
      const promises = toRun.map(task => this.executeAgent(task))

      if (promises.length > 0) {
        // 等待至少一个完成，再检查新的可执行任务
        await Promise.race(promises)
      } else if (this.running.size > 0) {
        // 没有新任务可启动，但有正在运行的，等一个完成
        await Promise.race([...this.running.values()].map(
          ctrl => new Promise(r => setTimeout(r, 500))
        ))
      } else {
        break  // 死锁保护
      }
    }
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // Step 3: 执行单个 Agent
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  private async executeAgent(task: AgentTask): Promise<void> {
    const controller = new AbortController()
    this.running.set(task.id, controller)

    this.queue.updateStatus(task.id, 'running')
    this.emitStatus(task.agentId, 'busy', task.input.prompt.slice(0, 60))

    try {
      const skill = this.registry.getSkill(task.agentId)
      const startTime = Date.now()
      let fullText = ''

      // 构建上下文 — 注入上游 Agent 的输出
      let contextPrompt = task.input.prompt
      if (task.input.context) {
        const contextLines = Object.entries(task.input.context)
          .map(([agent, output]) => `--- ${agent} 的输出 ---\n${output}`)
          .join('\n\n')
        contextPrompt = `${contextLines}\n\n---\n\n${task.input.prompt}`
      }

      // 流式执行
      for await (const chunk of this.llm.stream({
        system: skill,
        messages: [{ role: 'user', content: contextPrompt }],
        model: this.registry.getModel(task.agentId),
      })) {
        if (controller.signal.aborted) throw new Error('Aborted')
        if (chunk.type === 'text') {
          fullText += chunk.text
          this.emitStreamChunk(task.agentId, chunk.text)
        }
      }

      // 完成
      this.queue.updateStatus(task.id, 'done', {
        result: fullText,
        tokens: fullText.length / 4,  // 粗估
        duration: Date.now() - startTime,
      })
      this.emitStatus(task.agentId, 'idle')
      this.emitProgress(task.campaignId)

    } catch (err) {
      // 失败 → 重试或标记错误
      if (task.retryCount < task.maxRetries) {
        task.retryCount++
        this.queue.updateStatus(task.id, 'pending')  // 回到队列重试
      } else {
        this.queue.updateStatus(task.id, 'error')
        this.emitStatus(task.agentId, 'idle')
      }
    } finally {
      this.running.delete(task.id)
    }
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // Step 4: CEO 终审
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  private async reviewWithCEO(campaignId: string): Promise<void> {
    const allTasks = this.queue.getByCompaign(campaignId)
    const results = allTasks
      .filter(t => t.status === 'done')
      .map(t => `[${t.agentId}] ${t.output?.result}`)
      .join('\n\n---\n\n')

    this.emitStatus('ceo', 'busy', '正在终审所有产出...')

    const review = await this.llm.call({
      system: this.registry.getSkill('ceo'),
      messages: [{
        role: 'user',
        content: `以下是各 Agent 的产出，请做最终审核和汇总：\n\n${results}`
      }],
    })

    this.emitFinalResult(campaignId, review)
    this.emitStatus('ceo', 'idle')
  }
}
```

---

### 3.4 执行时序图

```
用户: "帮我做一个 AI 工具站的 X 推广"
  │
  ▼
┌─────────────────────────────────────────────────────────┐
│ CEO Agent (plan)                                         │
│ 输出 JSON:                                               │
│ {                                                        │
│   tasks: [                                               │
│     { agent: "strategist",    dependsOn: []          }  │ ← 第一波
│     { agent: "x-twitter",     dependsOn: ["strategist"]} │ ← 第二波
│     { agent: "meta-ads",      dependsOn: ["strategist"]} │ ← 第二波（并发）
│     { agent: "brand-reviewer", dependsOn: ["x-twitter",  │ ← 第三波
│                                 "meta-ads"]           }  │
│   ]                                                      │
│ }                                                        │
└─────────┬───────────────────────────────────────────────┘
          ▼
Timeline: ──────────────────────────────────────────────────►

第一波 (t=0):
  [Strategist] ████████████ → done ✓
                                │ 输出策略
第二波 (t=1): 策略完成，触发     ▼
  [X/Twitter]  ░░░████████████ → done ✓   ← 并发执行！
  [Meta Ads]   ░░░██████████████ → done ✓ ← 并发执行！
                                    │
第三波 (t=2): 两个都完成，触发     ▼
  [Brand Rev]  ░░░░░░░░░░████████ → done ✓
                                      │
CEO 终审 (t=3):                       ▼
  [CEO]        ░░░░░░░░░░░░░░░░████ → 最终交付 ✓

Header 状态栏实时更新:
  t=0: 🔴STR  ⚫X  ⚫MA  ⚫BR     (1 个在跑)
  t=1: 🟢STR  🔴X  🔴MA  ⚫BR     (2 个并发)
  t=2: 🟢STR  🟢X  🟢MA  🔴BR     (1 个在跑)
  t=3: 全部 🟢                      (全部完成)
```

---

## 四、IPC 通信设计

```typescript
// 新增 IPC Channels

// Renderer → Main
'orchestrator:execute'     // 发起任务 { prompt: string }
'orchestrator:abort'       // 中止当前 Campaign
'orchestrator:retry'       // 重试失败的任务

// Main → Renderer (推送)
'orchestrator:plan'        // CEO 计划输出 { campaignId, tasks[] }
'orchestrator:progress'    // 进度更新 { campaignId, done, total, running }
'orchestrator:agent-status' // Agent 状态变更 { agentId, status, task? }
'orchestrator:stream'      // Agent 流式输出 { agentId, text }
'orchestrator:result'      // 最终结果 { campaignId, review }
'orchestrator:error'       // 错误 { taskId, error }
```

---

## 五、与现有代码的改动对照

| 文件 | 改动 | 说明 |
|------|------|------|
| `desktop/src/main/llm-client.ts` | **新增** | SDK 直调层，替代 CLI Bridge |
| `desktop/src/main/task-queue.ts` | **新增** | Outbox 持久化任务队列 |
| `desktop/src/main/orchestrator.ts` | **新增** | 编排器核心 |
| `desktop/src/main/agent-engine.ts` | **改造** | 保留 Agent 注册信息，去掉 spawn CLI |
| `desktop/src/main/ipc-handlers.ts` | **修改** | 新增 orchestrator IPC channels |
| `desktop/src/preload/index.ts` | **修改** | 暴露 orchestrator API |
| `desktop/src/renderer/hooks/use-agent-stream.ts` | **修改** | 接收多 Agent 流式事件 |
| `desktop/src/renderer/pages/team-studio.tsx` | **修改** | Execute 模式接入 Orchestrator |
| `desktop/src/renderer/pages/team-studio-monitor.tsx` | **修改** | 实时显示多 Agent 状态 |

---

## 六、实施计划

| 阶段 | 内容 | 预计时间 |
|------|------|---------|
| **Phase 1** | LLM Client（SDK 直调） + 单 Agent 执行验证 | 1 天 |
| **Phase 2** | TaskQueue（Outbox 持久化 + 状态机） | 1 天 |
| **Phase 3** | Orchestrator（CEO 计划 + 依赖调度 + 并发执行） | 2 天 |
| **Phase 4** | UI 联调（Header 状态 + Monitor 实时更新 + 流式输出） | 1 天 |
| **Phase 5** | CEO 终审 + 结果聚合 + 错误重试 | 1 天 |
| **总计** | | **~6 天** |

---

*文档结束*
