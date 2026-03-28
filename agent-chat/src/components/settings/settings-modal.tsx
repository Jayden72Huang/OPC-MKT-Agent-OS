"use client";

import { useState } from "react";
import { DiscussionMode, LLMConfig, RoundtableSettings } from "@/types";
import { getProviderDefaults } from "@/lib/llm";
import { X } from "lucide-react";

interface SettingsModalProps {
  config: LLMConfig;
  roundtableSettings: RoundtableSettings;
  onSave: (config: LLMConfig) => void;
  onSaveRoundtable: (settings: RoundtableSettings) => void;
  onClose: () => void;
}

const PROVIDERS = [
  { value: "openai", label: "OpenAI", models: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "o1", "o1-mini"] },
  { value: "claude", label: "Claude (Anthropic)", models: ["claude-sonnet-4-20250514", "claude-opus-4-20250514", "claude-haiku-4-5-20251001"] },
  { value: "deepseek", label: "DeepSeek", models: ["deepseek-chat", "deepseek-reasoner"] },
  { value: "gemini", label: "Google Gemini", models: ["gemini-2.0-flash", "gemini-2.5-pro", "gemini-2.5-flash"] },
  { value: "glm", label: "智谱 GLM", models: ["glm-4-flash", "glm-4-plus", "glm-4"] },
  { value: "minimax", label: "MiniMax", models: ["MiniMax-Text-01"] },
  { value: "custom", label: "自定义 (OpenAI 兼容)", models: [] },
] as const;

export function SettingsModal({ config, roundtableSettings, onSave, onSaveRoundtable, onClose }: SettingsModalProps) {
  const [form, setForm] = useState<LLMConfig>({ ...config });
  const [rtForm, setRtForm] = useState<RoundtableSettings>({ ...roundtableSettings });
  const [showKey, setShowKey] = useState(false);

  const currentProvider = PROVIDERS.find((p) => p.value === form.provider);

  const handleProviderChange = (provider: LLMConfig["provider"]) => {
    const defaults = getProviderDefaults(provider);
    setForm({
      ...form,
      provider,
      baseUrl: provider === "custom" ? form.baseUrl : "",
      model: defaults.model || form.model,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div
        className="bg-surface border border-border rounded-xl w-full max-w-lg mx-4 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border sticky top-0 bg-surface z-10">
          <h2 className="text-base font-semibold">设置</h2>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-surface-hover transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-5">
          {/* LLM Settings */}
          <div className="space-y-4">
            <div className="p-3 bg-surface-light rounded-xl border border-border/60 text-xs text-muted-foreground leading-relaxed">
              配置 LLM API 以驱动圆桌讨论中的 AI 角色回复。
            </div>

            {/* Provider */}
            <div>
              <label className="block text-sm font-medium mb-1.5">Provider</label>
              <div className="grid grid-cols-2 gap-2">
                {PROVIDERS.map((p) => (
                  <button
                    key={p.value}
                    onClick={() => handleProviderChange(p.value as LLMConfig["provider"])}
                    className={`px-3 py-2 rounded-lg text-sm text-left transition-colors border ${
                      form.provider === p.value
                        ? "border-accent bg-accent/10 text-accent-light"
                        : "border-border hover:border-border-light hover:bg-surface-hover"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* API Key */}
            <div>
              <label className="block text-sm font-medium mb-1.5">API Key</label>
              <div className="relative">
                <input
                  type={showKey ? "text" : "password"}
                  value={form.apiKey}
                  onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
                  placeholder="sk-..."
                  className="w-full px-3 py-2 bg-surface-light border border-border rounded-lg text-sm outline-none focus:border-accent transition-colors"
                />
                <button
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground"
                >
                  {showKey ? "隐藏" : "显示"}
                </button>
              </div>
            </div>

            {/* Base URL (for custom) */}
            {form.provider === "custom" && (
              <div>
                <label className="block text-sm font-medium mb-1.5">Base URL</label>
                <input
                  type="text"
                  value={form.baseUrl}
                  onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
                  placeholder="https://api.example.com/v1"
                  className="w-full px-3 py-2 bg-surface-light border border-border rounded-lg text-sm outline-none focus:border-accent transition-colors"
                />
              </div>
            )}

            {/* Model */}
            <div>
              <label className="block text-sm font-medium mb-1.5">模型</label>
              {currentProvider && currentProvider.models.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {currentProvider.models.map((model) => (
                    <button
                      key={model}
                      onClick={() => setForm({ ...form, model })}
                      className={`px-3 py-1.5 rounded-lg text-xs transition-colors border ${
                        form.model === model
                          ? "border-accent bg-accent/10 text-accent-light"
                          : "border-border hover:border-border-light"
                      }`}
                    >
                      {model}
                    </button>
                  ))}
                </div>
              ) : (
                <input
                  type="text"
                  value={form.model}
                  onChange={(e) => setForm({ ...form, model: e.target.value })}
                  placeholder="model-name"
                  className="w-full px-3 py-2 bg-surface-light border border-border rounded-lg text-sm outline-none focus:border-accent transition-colors"
                />
              )}
            </div>
          </div>

          {/* Divider */}
          <div className="border-t border-border" />

          {/* Roundtable Settings */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold">圆桌讨论设置</h3>
            <div className="p-3 bg-surface-light rounded-xl border border-border/60 text-xs text-muted-foreground leading-relaxed">
              圆桌模式下，每次你发送消息后，所有已启用的 AI 角色会依次回复。每位角色可以看到前面角色的发言，形成真正的多角度讨论。
            </div>

            {/* Response Order */}
            <div>
              <label className="block text-sm font-medium mb-2">发言顺序</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => setRtForm({ ...rtForm, responseOrder: "fixed" })}
                  className={`px-3 py-2.5 rounded-lg text-sm text-left transition-colors border ${
                    rtForm.responseOrder === "fixed"
                      ? "border-accent bg-accent/10 text-accent-light"
                      : "border-border hover:border-border-light hover:bg-surface-hover"
                  }`}
                >
                  <p className="font-medium">固定顺序</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">按列表依次发言</p>
                </button>
                <button
                  onClick={() => setRtForm({ ...rtForm, responseOrder: "random" })}
                  className={`px-3 py-2.5 rounded-lg text-sm text-left transition-colors border ${
                    rtForm.responseOrder === "random"
                      ? "border-accent bg-accent/10 text-accent-light"
                      : "border-border hover:border-border-light hover:bg-surface-hover"
                  }`}
                >
                  <p className="font-medium">随机顺序</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">每轮随机打乱</p>
                </button>
                <button
                  onClick={() => setRtForm({ ...rtForm, responseOrder: "moderator" })}
                  className={`px-3 py-2.5 rounded-lg text-sm text-left transition-colors border ${
                    rtForm.responseOrder === "moderator"
                      ? "border-moderator bg-moderator/10 text-moderator-light"
                      : "border-border hover:border-border-light hover:bg-surface-hover"
                  }`}
                >
                  <p className="font-medium">🎙️ 主持人</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">AI 主持人调度</p>
                </button>
              </div>
            </div>

            {/* Max Turns (moderator mode only) */}
            {rtForm.responseOrder === "moderator" && (
              <div>
                <label className="block text-sm font-medium mb-2">
                  最大轮次限制 <span className="text-muted-foreground font-normal">({rtForm.maxTurns || 5} 轮)</span>
                </label>
                <input
                  type="range"
                  min={3}
                  max={10}
                  value={rtForm.maxTurns || 5}
                  onChange={(e) => setRtForm({ ...rtForm, maxTurns: Number(e.target.value) })}
                  className="w-full accent-moderator"
                />
                <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                  <span>3 轮（快速）</span>
                  <span>10 轮（深入）</span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1.5">
                  主持人模式下，AI 主持人会根据讨论进展决定谁发言、何时总结，到达最大轮次后自动结束。
                </p>
              </div>
            )}

            {/* Discussion Rounds (non-moderator only) */}
            {rtForm.responseOrder !== "moderator" && (
              <div>
                <label className="block text-sm font-medium mb-2">讨论轮次</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      onClick={() => setRtForm({ ...rtForm, discussionRounds: n })}
                      className={`flex-1 px-3 py-2.5 rounded-lg text-sm text-center transition-colors border ${
                        (rtForm.discussionRounds || 1) === n
                          ? "border-accent bg-accent/10 text-accent-light"
                          : "border-border hover:border-border-light hover:bg-surface-hover"
                      }`}
                    >
                      <p className="font-medium">{n}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{n === 1 ? "单轮" : `${n}轮`}</p>
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground mt-1.5">
                  2轮及以上时，角色会自动进行多轮交锋讨论，结束后生成讨论总结。
                </p>
              </div>
            )}

            {/* Discussion Mode */}
            <div>
              <label className="block text-sm font-medium mb-2">讨论模式</label>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { value: "explore" as DiscussionMode, label: "发散探索", desc: "拓展思路、多角度联想" },
                  { value: "debate" as DiscussionMode, label: "聚焦辩论", desc: "观点碰撞、挑战论证" },
                  { value: "synthesize" as DiscussionMode, label: "综合分析", desc: "整合观点、提炼共识" },
                ]).map((mode) => (
                  <button
                    key={mode.value}
                    onClick={() => setRtForm({ ...rtForm, discussionMode: mode.value })}
                    className={`px-3 py-2.5 rounded-lg text-sm text-left transition-colors border ${
                      (rtForm.discussionMode || "explore") === mode.value
                        ? "border-accent bg-accent/10 text-accent-light"
                        : "border-border hover:border-border-light hover:bg-surface-hover"
                    }`}
                  >
                    <p className="font-medium">{mode.label}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{mode.desc}</p>
                  </button>
                ))}
              </div>
            </div>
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
            onClick={() => {
              onSave(form);
              onSaveRoundtable(rtForm);
              onClose();
            }}
            className="px-4 py-2 rounded-lg text-sm bg-accent hover:bg-accent-hover text-white transition-colors"
          >
            保存
          </button>
        </div>
      </div>
    </div>
  );
}
