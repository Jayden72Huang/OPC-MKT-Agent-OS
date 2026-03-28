"use client";

import { useState, useRef, useCallback } from "react";
import { Agent, LLMConfig } from "@/types";
import { X, Sparkles, Loader2 } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { streamChat } from "@/lib/llm";

interface AgentEditorProps {
  agent?: Agent; // undefined = create new
  llmConfig: LLMConfig;
  onSave: (agent: Agent) => void;
  onClose: () => void;
}

const EMOJI_OPTIONS = ["🧠", "🚀", "⚡", "🎯", "💡", "🔍", "📊", "🎨", "🛡️", "💰", "📈", "🏗️", "🤝", "📝", "🌐", "🛋️", "🔺", "🧒", "🐀", "🪞", "🧬", "⚛️", "📐", "💎", "🦋"];
const COLOR_OPTIONS = ["#6c5ce7", "#00cec9", "#fdcb6e", "#e17055", "#74b9ff", "#a29bfe", "#55efc4", "#fd79a8", "#ffeaa7", "#dfe6e9"];

function getPersonalityLabel(value: number): string {
  if (value <= 30) return "温和 — 客观理性，少个人风格";
  if (value <= 70) return "平衡 — 专业与个性兼顾";
  return "鲜明 — 强烈个人风格和观点";
}

const GENERATE_PROMPT = `你是一个角色设计专家。用户会给你一个真实人物的名字，你需要基于这个人物的真实知识为 AI 圆桌讨论生成角色档案。

请严格按照以下格式输出（每个字段占一行，SYSTEM_PROMPT 之后的内容可以多行）：

NAME_CN: [中文名]
NAME_EN: [英文名，不含空格，如 Feynman、Piaget]
ROLE: [一句话角色简介，包含核心身份和代表作]
CATEGORY: [从以下选一个：心理学、思维与哲学、商业与行动、科学、文学艺术、自定义]
AVATAR: [一个最能代表此人的emoji]

SYSTEM_PROMPT:
[完整的 system prompt，需要包含以下部分：
## 你的知识体系（基于真实著作）
- 列出此人的核心理论，每个理论标注出处（书名+年份）
- 引用真实的经典语录并标注出处

## 重要著作
- 列出主要著作及出版年份

## 说话风格
- 描述此人独特的表达方式、常用的修辞手法、思维特点
- 给出2-3个典型的说话示例

注意：
1. 所有信息必须基于真实数据，不要编造书名、论文或语录
2. system prompt 要详细丰富，至少800字
3. 第一行必须是「你是XXX（英文名, 生卒年），身份介绍」
4. 用中文输出]`;

export function AgentEditor({ agent, llmConfig, onSave, onClose }: AgentEditorProps) {
  const isEditing = !!agent;

  const [form, setForm] = useState({
    name: agent?.name || "",
    nameEn: agent?.nameEn || "",
    role: agent?.role || "",
    avatar: agent?.avatar || "🧠",
    color: agent?.color || COLOR_OPTIONS[Math.floor(Math.random() * COLOR_OPTIONS.length)],
    systemPrompt: agent?.systemPrompt || "",
    personalityStrength: agent?.personalityStrength ?? 75,
    category: agent?.category || "自定义",
  });

  const [generateName, setGenerateName] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const abortRef = useRef(false);

  const handleGenerate = useCallback(async () => {
    if (!generateName.trim() || !llmConfig.apiKey) return;

    setIsGenerating(true);
    abortRef.current = false;

    let fullResponse = "";

    const messages: Array<{ role: "system" | "user"; content: string }> = [
      { role: "system", content: GENERATE_PROMPT },
      { role: "user", content: `请为「${generateName.trim()}」生成角色档案。` },
    ];

    await streamChat(
      llmConfig,
      messages,
      (text) => {
        if (abortRef.current) return;
        fullResponse += text;

        // Try to parse system prompt in real-time for streaming preview
        const spMatch = fullResponse.match(/SYSTEM_PROMPT:\n?([\s\S]*)/);
        if (spMatch) {
          setForm((prev) => ({ ...prev, systemPrompt: spMatch[1].trim() }));
        }
      },
      () => {
        if (abortRef.current) return;
        // Parse all fields from the complete response
        const lines = fullResponse.split("\n");
        let parsed = { ...form };

        for (const line of lines) {
          const nameCnMatch = line.match(/^NAME_CN:\s*(.+)/);
          if (nameCnMatch) parsed.name = nameCnMatch[1].trim();

          const nameEnMatch = line.match(/^NAME_EN:\s*(.+)/);
          if (nameEnMatch) parsed.nameEn = nameEnMatch[1].trim().replace(/\s/g, "");

          const roleMatch = line.match(/^ROLE:\s*(.+)/);
          if (roleMatch) parsed.role = roleMatch[1].trim();

          const categoryMatch = line.match(/^CATEGORY:\s*(.+)/);
          if (categoryMatch) parsed.category = categoryMatch[1].trim();

          const avatarMatch = line.match(/^AVATAR:\s*(.+)/);
          if (avatarMatch) {
            const emoji = avatarMatch[1].trim();
            if (emoji) parsed.avatar = emoji;
          }
        }

        const spMatch = fullResponse.match(/SYSTEM_PROMPT:\n?([\s\S]*)/);
        if (spMatch) parsed.systemPrompt = spMatch[1].trim();

        setForm(parsed);
        setIsGenerating(false);
      },
      (err) => {
        setIsGenerating(false);
        alert(`生成失败: ${err}`);
      },
    );
  }, [generateName, llmConfig, form]);

  const handleCancelGenerate = () => {
    abortRef.current = true;
    setIsGenerating(false);
  };

  const handleSave = () => {
    if (!form.name || !form.nameEn) return;

    const savedAgent: Agent = {
      id: agent?.id || uuidv4(),
      name: form.name,
      nameEn: form.nameEn,
      role: form.role,
      avatar: form.avatar,
      color: form.color,
      systemPrompt: form.systemPrompt,
      personalityStrength: form.personalityStrength,
      isOnline: agent?.isOnline ?? true,
      category: form.category,
    };

    onSave(savedAgent);
    onClose();
  };

  const hasApiKey = !!llmConfig.apiKey;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div
        className="bg-surface border border-border rounded-xl w-full max-w-lg mx-4 shadow-2xl max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border sticky top-0 bg-surface z-10">
          <h2 className="text-base font-semibold">
            {isEditing ? "编辑角色" : "新建角色"}
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-surface-hover transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4">

          {/* AI Generate Section */}
          {!isEditing && (
            <div className="p-3 bg-accent/5 border border-accent/20 rounded-lg space-y-2">
              <div className="flex items-center gap-1.5 text-accent text-sm font-medium">
                <Sparkles className="w-4 h-4" />
                <span>AI 智能生成</span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                输入真实人物姓名，AI 将自动生成角色档案和知识库
              </p>
              <div className="flex gap-2">
                <input
                  value={generateName}
                  onChange={(e) => setGenerateName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !isGenerating) handleGenerate();
                  }}
                  placeholder="如：阿尔弗雷德·阿德勒"
                  disabled={isGenerating}
                  className="flex-1 px-3 py-1.5 bg-surface border border-border rounded-lg text-sm outline-none focus:border-accent transition-colors disabled:opacity-50"
                />
                {isGenerating ? (
                  <button
                    onClick={handleCancelGenerate}
                    className="px-3 py-1.5 rounded-lg text-xs bg-danger/20 text-danger hover:bg-danger/30 transition-colors flex items-center gap-1.5"
                  >
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    停止
                  </button>
                ) : (
                  <button
                    onClick={handleGenerate}
                    disabled={!generateName.trim() || !hasApiKey}
                    className="px-3 py-1.5 rounded-lg text-xs bg-accent hover:bg-accent-hover text-white transition-colors disabled:opacity-30 flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    生成
                  </button>
                )}
              </div>
              {!hasApiKey && (
                <p className="text-[11px] text-danger">
                  请先在设置中配置 API Key
                </p>
              )}
            </div>
          )}

          {/* Preview */}
          <div className="flex items-center gap-3 p-3 bg-surface-light rounded-lg">
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center text-xl shrink-0"
              style={{ backgroundColor: `${form.color}20`, border: `2px solid ${form.color}60` }}
            >
              {form.avatar}
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm" style={{ color: form.color }}>
                {form.name || "角色名称"}
              </p>
              <p className="text-xs text-muted-foreground">@{form.nameEn || "EnglishName"}</p>
              {form.category !== "自定义" && (
                <span className="inline-block mt-0.5 px-1.5 py-0.5 bg-surface-hover rounded text-[10px] text-muted-foreground">
                  {form.category}
                </span>
              )}
            </div>
          </div>

          {/* Name */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1.5">中文名 *</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="如：费曼"
                className="w-full px-3 py-2 bg-surface-light border border-border rounded-lg text-sm outline-none focus:border-accent transition-colors"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">英文名 *</label>
              <input
                value={form.nameEn}
                onChange={(e) => setForm({ ...form, nameEn: e.target.value.replace(/\s/g, "") })}
                placeholder="如：Feynman"
                className="w-full px-3 py-2 bg-surface-light border border-border rounded-lg text-sm outline-none focus:border-accent transition-colors"
              />
            </div>
          </div>

          {/* Role + Category */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-sm font-medium mb-1.5">角色简介</label>
              <input
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                placeholder="一句话描述核心身份和代表作"
                className="w-full px-3 py-2 bg-surface-light border border-border rounded-lg text-sm outline-none focus:border-accent transition-colors"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">分类</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 bg-surface-light border border-border rounded-lg text-sm outline-none focus:border-accent transition-colors"
              >
                <option value="心理学">心理学</option>
                <option value="思维与哲学">思维与哲学</option>
                <option value="商业与行动">商业与行动</option>
                <option value="科学">科学</option>
                <option value="文学艺术">文学艺术</option>
                <option value="自定义">自定义</option>
              </select>
            </div>
          </div>

          {/* Avatar */}
          <div>
            <label className="block text-sm font-medium mb-1.5">头像</label>
            <div className="flex flex-wrap gap-2">
              {EMOJI_OPTIONS.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => setForm({ ...form, avatar: emoji })}
                  className={`w-9 h-9 rounded-lg flex items-center justify-center text-lg transition-all ${
                    form.avatar === emoji
                      ? "bg-accent/20 ring-2 ring-accent scale-110"
                      : "bg-surface-light hover:bg-surface-hover"
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          {/* Color */}
          <div>
            <label className="block text-sm font-medium mb-1.5">主题色</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((color) => (
                <button
                  key={color}
                  onClick={() => setForm({ ...form, color })}
                  className={`w-8 h-8 rounded-full transition-all ${
                    form.color === color ? "ring-2 ring-white scale-110" : ""
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          {/* Personality Strength Slider */}
          <div>
            <label className="block text-sm font-medium mb-1.5">
              个性强度
              <span className="ml-2 text-xs text-muted-foreground font-normal">
                {form.personalityStrength}
              </span>
            </label>
            <input
              type="range"
              min={0}
              max={100}
              value={form.personalityStrength}
              onChange={(e) => setForm({ ...form, personalityStrength: Number(e.target.value) })}
              className="w-full h-2 rounded-full appearance-none cursor-pointer bg-surface-hover
                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4
                [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-accent [&::-webkit-slider-thumb]:cursor-pointer
                [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:hover:scale-125
                [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full
                [&::-moz-range-thumb]:bg-accent [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:cursor-pointer"
            />
            <p className="text-[11px] text-muted-foreground mt-1.5">
              {getPersonalityLabel(form.personalityStrength)}
            </p>
          </div>

          {/* System Prompt */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-sm font-medium">System Prompt</label>
              {isGenerating && (
                <span className="flex items-center gap-1 text-[11px] text-accent">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  生成中...
                </span>
              )}
            </div>
            <textarea
              value={form.systemPrompt}
              onChange={(e) => setForm({ ...form, systemPrompt: e.target.value })}
              placeholder="定义这个角色的身份、专长、知识体系和沟通风格..."
              rows={12}
              className="w-full px-3 py-2 bg-surface-light border border-border rounded-lg text-sm outline-none focus:border-accent transition-colors resize-none font-mono leading-relaxed"
            />
            <p className="text-[11px] text-muted-foreground mt-1">
              {form.systemPrompt.length > 0 ? `${form.systemPrompt.length} 字` : "越详细越好：身份背景、核心理论、著作、经典语录、说话风格"}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 p-4 border-t border-border sticky bottom-0 bg-surface">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm text-muted-foreground hover:bg-surface-hover transition-colors"
          >
            取消
          </button>
          <button
            onClick={handleSave}
            disabled={!form.name || !form.nameEn || isGenerating}
            className="px-4 py-2 rounded-lg text-sm bg-accent hover:bg-accent-hover text-white transition-colors disabled:opacity-30"
          >
            {isEditing ? "保存修改" : "创建角色"}
          </button>
        </div>
      </div>
    </div>
  );
}
