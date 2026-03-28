"use client";

import { useState, useRef, useCallback } from "react";
import { DiscussionMode, RoundtableSettings } from "@/types";
import { Send, Compass, Swords, Layers } from "lucide-react";

interface MessageInputProps {
  onSend: (content: string) => void;
  disabled?: boolean;
  roundtableSettings: RoundtableSettings;
  onUpdateSettings: (settings: RoundtableSettings) => void;
}

const MODES: Array<{ value: DiscussionMode; label: string; icon: typeof Compass; desc: string }> = [
  { value: "explore", label: "发散探索", icon: Compass, desc: "拓展思路，多角度发散" },
  { value: "debate", label: "聚焦辩论", icon: Swords, desc: "观点碰撞，找出漏洞" },
  { value: "synthesize", label: "综合分析", icon: Layers, desc: "整合观点，提炼共识" },
];

export function MessageInput({ onSend, disabled, roundtableSettings, onUpdateSettings }: MessageInputProps) {
  const [content, setContent] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (content.trim() && !disabled) {
          onSend(content.trim());
          setContent("");
          if (textareaRef.current) {
            textareaRef.current.style.height = "auto";
          }
        }
      }
    },
    [content, disabled, onSend],
  );

  const handleSend = () => {
    if (content.trim() && !disabled) {
      onSend(content.trim());
      setContent("");
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
    }
  };

  const currentMode = MODES.find((m) => m.value === roundtableSettings.discussionMode) || MODES[0];

  return (
    <div className="relative px-4 pb-4">
      {/* Mode & Rounds bar */}
      <div className="flex items-center gap-2 mb-2">
        {/* Discussion Mode Toggle */}
        <div className="flex items-center bg-surface-light rounded-lg border border-border/60 p-0.5">
          {MODES.map((mode) => {
            const Icon = mode.icon;
            const isActive = roundtableSettings.discussionMode === mode.value;
            return (
              <button
                key={mode.value}
                onClick={() => onUpdateSettings({ ...roundtableSettings, discussionMode: mode.value })}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] transition-all ${
                  isActive
                    ? "bg-accent/15 text-accent font-medium"
                    : "text-muted-foreground hover:text-foreground hover:bg-surface-hover"
                }`}
                title={mode.desc}
              >
                <Icon className="w-3 h-3" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>

        {/* Rounds Selector */}
        <div className="flex items-center bg-surface-light rounded-lg border border-border/60 p-0.5">
          {[1, 2, 3].map((n) => (
            <button
              key={n}
              onClick={() => onUpdateSettings({ ...roundtableSettings, discussionRounds: n })}
              className={`px-2 py-1 rounded-md text-[11px] transition-all min-w-[28px] ${
                roundtableSettings.discussionRounds === n
                  ? "bg-accent/15 text-accent font-medium"
                  : "text-muted-foreground hover:text-foreground hover:bg-surface-hover"
              }`}
              title={n === 1 ? "单轮回复" : `${n}轮深度讨论`}
            >
              {n}轮
            </button>
          ))}
        </div>
      </div>

      {/* Input Area */}
      <div className="flex items-end gap-2 bg-surface-light border border-border rounded-lg p-2">
        <textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="向圆桌提问... Enter 发送"
          className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted resize-none outline-none min-h-[40px] max-h-[120px] py-1.5 px-2"
          rows={1}
          disabled={disabled}
          onInput={(e) => {
            const target = e.target as HTMLTextAreaElement;
            target.style.height = "auto";
            target.style.height = `${Math.min(target.scrollHeight, 120)}px`;
          }}
        />
        <button
          onClick={handleSend}
          disabled={!content.trim() || disabled}
          className="p-2 rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          <Send className="w-4 h-4 text-white" />
        </button>
      </div>

      <div className="flex items-center gap-3 mt-1.5 px-2">
        <span className="text-[11px] text-muted-foreground">
          Enter 发送 · Shift+Enter 换行
        </span>
        <span className="text-[11px] text-muted-foreground/50">
          {roundtableSettings.responseOrder === "moderator" ? (
            <>🎙️ 主持人模式 · 最多 {roundtableSettings.maxTurns || 5} 轮</>
          ) : (
            <>
              {currentMode.label} · {roundtableSettings.discussionRounds === 1 ? "单轮" : `${roundtableSettings.discussionRounds}轮讨论`}
              {roundtableSettings.discussionRounds >= 2 && " + 自动总结"}
            </>
          )}
        </span>
      </div>
    </div>
  );
}
