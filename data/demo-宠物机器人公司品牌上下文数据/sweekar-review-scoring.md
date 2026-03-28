# Content Review Scoring Framework — Sweekar by Takway.AI

## Overview
Brand Compliance Agent 使用此评分框架对所有 AI 生成的营销内容进行自动审查打分。
总分 100 分，6 个维度，每条内容必须通过审查后才能进入发布流水线。

---

## 评分维度（6 维度 × 权重）

### 1. Brand Voice Alignment — 品牌调性一致性（20分）

| 分数 | 标准 |
|------|------|
| 18-20 | 完美匹配：Playful + Warm + Imaginative + Authentic 四要素齐全，读起来像品牌自己说的话 |
| 14-17 | 基本匹配：整体调性正确，1-2处措辞偏差（如过于正式或过于技术化）|
| 8-13 | 明显偏离：语气不对（冷冰冰/过度营销/太严肃），需要大幅改写 |
| 0-7 | 完全不符：读起来像另一个品牌的内容 |

**检查项**:
- [ ] 是否使用了温暖、有趣的语气？
- [ ] 是否将 Sweekar 拟人化（像在说一个有生命的伙伴）？
- [ ] 是否避免了冷技术术语（LLM、neural network 等）？
- [ ] 是否传递了 "companionship" 和 "joy" 的品牌核心？
- [ ] 禁用词列表是否全部避免？

### 2. Audience Relevance — 受众匹配度（20分）

| 分数 | 标准 |
|------|------|
| 18-20 | 精准命中：内容主题和语言完美匹配目标受众的兴趣/痛点/平台习惯 |
| 14-17 | 基本命中：受众能产生共鸣，但部分角度可以更精准 |
| 8-13 | 偏离目标：内容可能对受众没有吸引力，需要调整角度 |
| 0-7 | 完全错位：目标受众不会对此内容感兴趣 |

**检查项**:
- [ ] 内容是否命中至少一个核心受众群体的痛点/兴趣？
- [ ] 语言难度是否匹配受众水平？
- [ ] 是否包含受众关心的元素（如 MBTI、定制化、宠物成长）？
- [ ] CTA 是否对该受众有吸引力？
- [ ] 是否使用了目标平台的内容风格？

### 3. Platform Compliance — 平台合规性（15分）

| 分数 | 标准 |
|------|------|
| 14-15 | 完全合规：符合目标平台所有规范，无任何风险 |
| 10-13 | 基本合规：有轻微风险需微调（如字数略超、hashtag 数量不佳）|
| 5-9 | 存在风险：有中等违规问题需修改后才能发布 |
| 0-4 | 严重违规：触碰平台红线，必须拒绝 |

**平台规范速查**:

| 平台 | 字数限制 | 关键规范 |
|------|---------|---------|
| X/Twitter | 280字符（单条） | 不得包含误导性健康声明，不得 spam hashtag |
| Instagram | 2,200字符(caption) | 不得使用被禁 hashtag，不得过度引流外部链接 |
| TikTok | 4,000字符(description) | 不得包含虚假声明，不得使用争议性内容引流 |
| Email | 无硬限 | 必须有退订链接，不得使用欺骗性标题行 |
| Blog/SEO | 无硬限 | 不得进行关键词堆砌，链接必须有效 |

**检查项**:
- [ ] 字数是否在平台限制内？
- [ ] 是否避免了平台违禁内容？
- [ ] Hashtag 使用是否恰当（数量、相关性）？
- [ ] 图片/视频描述是否符合平台指南？
- [ ] 是否标注了商业/广告内容（如需要）？

### 4. Content Quality — 内容质量（20分）

| 分数 | 标准 |
|------|------|
| 18-20 | 优秀：创意新颖、结构清晰、hook 有力、有分享欲、预期高互动 |
| 14-17 | 良好：内容扎实、有价值，但缺少爆款元素 |
| 8-13 | 平庸：内容正确但无亮点，可能被刷过 |
| 0-7 | 差：逻辑混乱、无价值、或明显是 AI 味重的模板内容 |

**检查项**:
- [ ] 开头 hook 是否在 3 秒内抓住注意力？
- [ ] 内容结构是否清晰（开头→展开→CTA）？
- [ ] 是否有具体细节/故事（而非空泛描述）？
- [ ] 是否有让人想互动/分享的元素？
- [ ] 语法和拼写是否正确？

### 5. AI Detection Risk — AI 痕迹检测（15分）

| 分数 | 标准 |
|------|------|
| 14-15 | 自然：读起来完全像人类写的，有个性和情感温度 |
| 10-13 | 轻微 AI 味：整体自然，但有 1-2 处典型 AI 句式 |
| 5-9 | 明显 AI 味：多处典型 AI 生成痕迹，需要大量人工润色 |
| 0-4 | 严重 AI 味：一眼就能看出是 AI 生成的，会被平台降权 |

**AI 痕迹检测清单**:
- [ ] 是否存在过度使用连接词（Furthermore, Moreover, Additionally）？
- [ ] 是否有不自然的排比结构（"Whether you're X, Y, or Z"）？
- [ ] 是否存在空洞的修饰语堆砌（"incredibly amazing revolutionary"）？
- [ ] 句式是否有变化（长短交错 vs 全部相同结构）？
- [ ] 是否有具体的数字/细节（vs "many people" "a lot of" 等模糊表达）？
- [ ] 是否避免了 AI 典型开头（"In today's world", "As we all know", "It's no secret that"）？
- [ ] 语气是否有温度（像真人在说话 vs 机器人在输出文本）？

### 6. Strategic Alignment — 战略目标一致性（10分）

| 分数 | 标准 |
|------|------|
| 9-10 | 完美对齐：内容直接服务于当前营销目标（如 Kickstarter 预热）|
| 7-8 | 基本对齐：内容方向正确，但与当前阶段目标关联度可以更强 |
| 4-6 | 偏离：内容本身不错，但不服务于当前最优先的营销目标 |
| 0-3 | 错位：内容与当前战略方向矛盾或完全无关 |

**检查项**:
- [ ] 是否包含当前阶段的核心 CTA（Kickstarter waitlist / Discord join）？
- [ ] 是否服务于五大内容支柱之一（Product Teaser/BTS/Community/Pet Life/Tech×Emotion）？
- [ ] 是否与本周/本月的营销节奏一致？
- [ ] 是否帮助建设目标平台的关注/社区？

---

## 最终评分汇总

| 维度 | 权重 | 满分 |
|------|------|------|
| Brand Voice Alignment | 20% | 20 |
| Audience Relevance | 20% | 20 |
| Platform Compliance | 15% | 15 |
| Content Quality | 20% | 20 |
| AI Detection Risk | 15% | 15 |
| Strategic Alignment | 10% | 10 |
| **Total** | **100%** | **100** |

## 判定标准

| 总分 | 判定 | 行动 |
|------|------|------|
| 85-100 | **PASS** ✅ | 可直接发布，进入排期 |
| 70-84 | **REVISE (Minor)** ⚠️ | 按建议微调后可发布，无需二审 |
| 50-69 | **REVISE (Major)** 🔶 | 需要较大修改，修改后需二次审查 |
| <50 | **REJECT** ❌ | 需重新生成，不值得修改 |

### 特殊规则（一票否决）
- 任一维度得分低于该维度满分的 30% → **自动 REJECT**
  - Brand Voice < 6 → REJECT
  - Audience Relevance < 6 → REJECT
  - Platform Compliance < 5 → REJECT（合规是硬性底线）
  - Content Quality < 6 → REJECT
  - AI Detection Risk < 5 → REJECT（高 AI 味会被平台降权）
  - Strategic Alignment < 3 → REJECT

---

## 审查报告输出格式

```json
{
  "review_id": "REV-20260328-001",
  "content_id": "CTN-001",
  "content_title": "Meet Sweekar — Your AI Best Friend",
  "content_type": "x_twitter_thread",
  "target_platform": "X/Twitter",
  "source_agent": "x-twitter-agent",
  "review_timestamp": "2026-03-28T10:00:00Z",
  "scores": {
    "brand_voice_alignment": { "score": 18, "max": 20, "notes": "Warm and playful tone, good personification of Sweekar" },
    "audience_relevance": { "score": 16, "max": 20, "notes": "Good for early adopters, could add more MBTI angle for Gen Z" },
    "platform_compliance": { "score": 14, "max": 15, "notes": "Thread length optimal, hashtag usage clean" },
    "content_quality": { "score": 17, "max": 20, "notes": "Strong hook, good story arc, CTA could be stronger" },
    "ai_detection_risk": { "score": 12, "max": 15, "notes": "Minor AI patterns in tweet 3, needs natural variation" },
    "strategic_alignment": { "score": 9, "max": 10, "notes": "Directly supports Kickstarter waitlist goal" }
  },
  "total_score": 86,
  "verdict": "PASS",
  "issues": [
    {
      "severity": "minor",
      "dimension": "ai_detection_risk",
      "location": "Tweet 3",
      "original": "Furthermore, Sweekar's innovative AI system creates...",
      "suggestion": "And here's the wild part — Sweekar actually builds..."
    }
  ],
  "strengths": [
    "Excellent opening hook that creates curiosity",
    "Natural emoji usage that matches brand voice",
    "Clear Kickstarter CTA in final tweet"
  ]
}
```

---

## 维度权重调整说明

不同发布阶段可调整权重：

| 阶段 | Brand Voice | Audience | Compliance | Quality | AI Risk | Strategy |
|------|------------|----------|------------|---------|---------|----------|
| Pre-launch (当前) | 20 | 20 | 15 | 20 | 15 | 10 |
| Kickstarter Live | 15 | 20 | 15 | 20 | 10 | 20 |
| Post-launch Growth | 20 | 25 | 15 | 20 | 10 | 10 |
