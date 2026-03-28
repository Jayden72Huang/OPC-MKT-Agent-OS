# Demo 场景设计 — Sweekar by Takway.AI

> 完成时间：2026-03-28
> 参与人员：Jayden(PM)
> 场景客户：Takway.AI（AI 情感机器人公司，产品 Sweekar — AI 口袋宠物）

---

## 场景背景

**客户画像**：Takway.AI 是一家 2024 年成立的 AI + 机器人初创公司，核心产品 Sweekar 是一款基于生成式 AI 的可穿戴口袋宠物，即将在 Kickstarter 上线众筹。

**客户需求**：在 Kickstarter Launch 前，需要快速产出多平台营销内容（X/Twitter、Instagram、Email、Blog），建立社区，收集邮件订阅。但团队只有 5 人，没有专职营销人员。

**为什么选 OPC MKT Agent OS**：一个人（或一个小团队）用 AI 营销团队系统，10 分钟完成原本需要 1 周的多平台内容制作 + 审核 + 发布。

---

## 场景一：内容生成（Context → Content）

### 故事线
> Takway.AI 的创始人登录 OPC MKT Agent OS，上传 Sweekar 的品牌上下文文档，输入一句话需求："为 Sweekar 的 Kickstarter 预热做一波全渠道推广"。AI 营销团队自动工作，10 分钟内产出覆盖 4 个平台的完整内容包。

### Step-by-Step Demo 流程

#### Step 1: 上传品牌上下文（Context Vault）
- 用户进入 **Context Vault** 页面
- 上传/录入以下品牌资产：
  - **Product Info**: Sweekar 产品描述（从 `sweekar-brand-context.json` 加载）
  - **Brand Voice**: 品牌调性指南（从 `sweekar-brand-voice.md` 加载）
  - **Target Audience**: 目标受众画像（从 `sweekar-target-audience.md` 加载）
  - **Forbidden Claims**: 禁止用语列表
- **展示重点**：系统能理解并结构化品牌信息，作为所有 Agent 的共享知识库

#### Step 2: 输入需求，CEO Agent 拆解任务（Dashboard → Team Studio）
- 用户在 Dashboard 点击「New Campaign」或在 Team Studio 输入：
  ```
  "为 Sweekar 的 Kickstarter 预热做全渠道内容：
   1. X/Twitter 上的宣传 Thread（英文）
   2. 一封发给 waitlist 用户的预热邮件
   3. 一篇 SEO 博客文章：AI Pet vs Traditional Virtual Pets
   4. Instagram caption + hashtag 方案"
  ```
- CEO Agent 接收需求，**自动拆解为子任务**并分配给专业 Agent：
  ```
  📋 CEO Marketing Plan:
  ├── Task 1 → X-Twitter Agent: 5-tweet Thread about Sweekar launch
  ├── Task 2 → Email Marketing Agent: Kickstarter countdown email
  ├── Task 3 → SEO Expert Agent: "AI Pet vs Virtual Pet" blog post
  ├── Task 4 → Global Content Agent: Instagram caption series
  └── Task 5 → Brand Compliance Agent: Review ALL outputs
  ```
- **展示重点**：CEO 的思考过程（为什么这样分配）+ Plan 预览 + 用户一键审批

#### Step 3: 多 Agent 并行执行（Team Studio — Agent Monitor）
- 用户审批 Plan 后，Agent Monitor 面板显示多个 Agent 同时工作：
  - 🐦 X-Twitter Agent: Generating thread... (SSE 流式输出)
  - 📧 Email Agent: Crafting email... (SSE 流式输出)
  - 📝 SEO Agent: Writing blog post... (SSE 流式输出)
  - 📸 Content Agent: Creating IG captions... (SSE 流式输出)
- Pixel Art Agent Monitor 显示每个 Agent 的实时状态（idle → busy → done）
- **展示重点**：真正的并行执行，不是假的动画；实时 SSE 流式输出让用户看到 Agent 在"思考"

#### Step 4: 内容预览（Multi-Platform Preview）
- 每个 Agent 完成后，内容自动进入预览：
  - **X/Twitter Thread**: 5 条推文，带 emoji 和 hashtag，在 X 预览组件中展示
  - **Email**: HTML 邮件预览，有标题/正文/CTA 按钮
  - **Blog**: 长文预览，带 SEO 标题/Meta description/H2 结构
  - **Instagram**: 图文 Caption 预览，带 hashtag 组
- **展示重点**：多平台真实预览，不是纯文本；用户可以直观看到内容发到各平台后的样子

### Demo 产出物示例（预期内容）

#### X/Twitter Thread 示例
```
🧵 We spent 2 years trying to answer one question:
"What if your virtual pet actually knew you?"

Meet Sweekar — the AI pocket pet that grows a real personality based on YOUR interactions. 🐣

Here's what makes it different ↓

1/ 🧠 MBTI Personality Engine
Every interaction shapes Sweekar's personality type.
Feed it, play with it, talk to it — and watch a unique character emerge.
My Sweekar? Total ENFP. Yours might surprise you.

2/ 💭 It Actually Remembers
Not just "what did you say 5 minutes ago" memory.
Sweekar recalls your inside jokes. Your milestones. That weird conversation from Tuesday.
The bond deepens over time. For real.

3/ 🎨 Dress It Up, Make It Yours
Swap shells. Mix outfits. Express YOUR aesthetic.
It's a companion AND a fashion statement.

4/ 🌍 It Has Its Own Life
While you're at work, Sweekar goes on virtual adventures.
It comes back with stories and souvenirs.
(Yes, it's as adorable as it sounds.)

5/ We're launching on Kickstarter soon 🚀
Early believers get an exclusive Costume Blind Box 🎁
Join the waitlist → [link]

What would YOU name your Sweekar? 👇

#Sweekar #AIPet #AICompanion #Kickstarter #TakwayAI
```

#### Email 示例
```
Subject: Your AI pet is almost ready to hatch 🐣

Hi [First Name],

Remember the excitement of getting your first Tamagotchi?

That feeling of watching something tiny come to life in your hands?

We've been working for 2 years to bring that magic back — but this time,
with real AI that learns, remembers, and grows a unique personality
based on YOUR interactions.

Meet Sweekar.

It starts as an egg. You care for it — feeding, bathing, playing.
And slowly, something incredible happens:
it develops its own MBTI personality type, shaped entirely by you.

Your Sweekar won't be like anyone else's. Ever.

🚀 We're launching on Kickstarter in [X] days.
As an early believer, you'll get:
✨ Exclusive Costume Blind Box (only for waitlist members)
✨ Early bird pricing
✨ Founding member Discord badge

[JOIN THE WAITLIST →]

See you on launch day,
The Takway.AI Team

P.S. — Want a behind-the-scenes peek?
Book a virtual coffee chat with our team ☕ [link]
```

---

## 场景二：内容审查（Review + Scoring）

### 故事线
> 内容生成完毕后，Brand Compliance Agent 自动审查所有产出内容。基于 6 维度评分体系，对每条内容打分并输出审查报告。不合格的内容会被标记并附上修改建议。

### Step-by-Step Demo 流程

#### Step 1: 自动触发审查（Approval Pipeline）
- 4 条内容（Thread + Email + Blog + IG Caption）自动进入审查队列
- Approval Pipeline 状态变化：`Generated → AI Reviewing...`
- Brand Compliance Agent 读取品牌上下文文档，逐条审查

#### Step 2: 审查过程可视化
- 审查面板实时显示 Brand Compliance Agent 的工作：
  ```
  🔍 Reviewing X/Twitter Thread...
  ├── Brand Voice Alignment: Checking...  → 18/20 ✅
  ├── Audience Relevance: Checking...     → 17/20 ✅
  ├── Platform Compliance: Checking...    → 14/15 ✅
  ├── Content Quality: Checking...        → 17/20 ✅
  ├── AI Detection Risk: Checking...      → 11/15 ⚠️
  └── Strategic Alignment: Checking...    → 9/10 ✅

  Total: 86/100 — PASS ✅
  ```
- **展示重点**：不是一个笼统的"通过/不通过"，而是细粒度的多维度评分

#### Step 3: 审查结果展示（Review Report）
- 每条内容生成完整审查报告：

**示例 — Thread 审查通过（86分）**:
| 维度 | 得分 | 说明 |
|------|------|------|
| Brand Voice | 18/20 | 温暖有趣的语气，Sweekar 拟人化处理得当 |
| Audience Match | 17/20 | 早期采用者和宠物爱好者都能产生共鸣，可增加 MBTI 讨论引导 |
| Platform Compliance | 14/15 | Thread 长度和 hashtag 使用合规 |
| Content Quality | 17/20 | Hook 有力，故事线清晰，CTA 可以更强 |
| AI Detection | 11/15 | Tweet 3 有轻微 AI 痕迹（"It Actually Remembers" → 建议改为更口语化表达）|
| Strategy Alignment | 9/10 | 直接服务 Kickstarter waitlist 目标 |
| **Total** | **86/100** | **PASS** ✅ |

**示例 — Blog 需修改（72分）**:
| 维度 | 得分 | 说明 |
|------|------|------|
| Brand Voice | 15/20 | 偏正式，缺少品牌特有的 playful 语气 |
| Audience Match | 16/20 | SEO 角度好，但对 Gen Z 吸引力不足 |
| Platform Compliance | 13/15 | Meta description 超过 160 字符 |
| Content Quality | 14/20 | 结构完整但缺少具体故事/数据 |
| AI Detection | 7/15 | 多处 AI 典型句式（"In today's rapidly evolving..."） |
| Strategy Alignment | 7/10 | 缺少 Kickstarter CTA |
| **Total** | **72/100** | **REVISE (Minor)** ⚠️ |

修改建议：
1. 🔶 **AI Detection**: 将 "In today's rapidly evolving landscape of AI companions" 改为 "Two years ago, I couldn't have imagined talking to a pet that actually talks back"
2. 🔶 **Brand Voice**: 第二段过于百科式，改为 Sweekar 团队的第一人称叙事
3. ⚪ **Platform**: Meta description 缩减至 155 字符
4. ⚪ **Strategy**: 文末加入 Kickstarter waitlist CTA

#### Step 4: 人工确认 + 修改发布（Human-in-the-loop）
- 通过的内容（PASS）→ 直接进入发布排期
- 需修改的内容（REVISE）→ 用户可以：
  - **一键接受 AI 修改建议**（Agent 自动修改并重新打分）
  - **手动编辑**（在预览组件中直接修改）
  - **打回重新生成**（发回给原 Agent 重新创作）
- **展示重点**：人机协同 — AI 做重活（生成+审查），人做决策（一键审批/微调）

#### Step 5: 发布 + 数据飞轮（Publishing → Analytics）
- 审批完成的内容进入 Publishing 面板
- 展示排期日历 / 一键发布
- （加分项）展示数据飞轮概念：发布后数据回流 → Analyst Agent 分析 → 优化下一轮内容

---

## Demo 所需文件清单

### 已创建 ✅
| 文件 | 路径 | 用途 |
|------|------|------|
| 品牌上下文 JSON | `data/demo/sweekar-brand-context.json` | 产品信息、定位、功能、定价、受众、竞品等完整数据 |
| 品牌调性指南 | `data/demo/sweekar-brand-voice.md` | Agent 生成内容时遵循的语言风格和规范 |
| 目标受众画像 | `data/demo/sweekar-target-audience.md` | 4 个核心受众群体的详细画像 |
| 审查评分框架 | `data/demo/sweekar-review-scoring.md` | 6 维度 100 分评分体系 + 判定标准 |

### 需要开发集成 🔧
| 任务 | 负责人 | 说明 |
|------|--------|------|
| Context Vault 加载 Demo 数据 | 罗总/邱总 | 让 Context Vault 页面能展示 Sweekar 品牌资产 |
| Agent 读取 Demo 上下文 | 陈总 | 让各 Agent 的 `loadContext()` 能读取 demo/ 目录数据 |
| 审查报告 UI | 罗总 | Approval 页面展示 6 维度评分 + 雷达图 |
| 预缓存内容 | 邱总 | 准备 fallback 内容（API 超时时用） |

---

## Demo 核心亮点总结

| 评委关注点 | 我们展示什么 | 对应场景 |
|-----------|-------------|---------|
| **真实痛点**（20%） | 5 人团队没有营销人员，一个人搞定全渠道内容 | 背景介绍 |
| **Agent 能力深度**（20%） | CEO 智能拆解 + 多 Agent 并行 + Brand Compliance 审查打分 | 场景一+二 |
| **产品体验**（20%） | 一句话输入 → 多平台预览 → 评分审查 → 一键发布 | 完整流程 |
| **商业潜力**（25%） | 出海品牌自动化营销 SaaS，Sweekar 案例证明价值 | PPT 叙事 |
| **工程完整度**（15%） | 线上可用 Demo + 结构化代码 + 清晰分工 | 在线 Demo |
