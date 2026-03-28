"use client";

import { Agent } from "@/types";
import { AgentAvatar } from "@/components/ui/agent-avatar";
import { X } from "lucide-react";

interface AgentDetailModalProps {
  agent: Agent;
  onClose: () => void;
}

export function AgentDetailModal({ agent, onClose }: AgentDetailModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      <div
        className="relative bg-surface border border-border rounded-2xl shadow-2xl w-[520px] max-h-[80vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 p-5 border-b border-border shrink-0">
          <AgentAvatar avatar={agent.avatar} name={agent.name} size="xl" />
          <div className="flex-1 min-w-0">
            <h2 className="text-base font-bold text-foreground">{agent.name}</h2>
            <p className="text-xs text-muted-foreground">{agent.nameEn}</p>
          </div>
          <span className="text-[11px] text-muted-foreground bg-surface-light/50 px-2 py-0.5 rounded-full">
            {agent.category}
          </span>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-surface-hover transition-colors text-muted-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Role */}
          <div>
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">角色定位</h3>
            <p className="text-sm text-foreground leading-relaxed">{agent.role}</p>
          </div>

          {/* System Prompt */}
          <div>
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">系统提示词</h3>
            <div className="bg-surface-light rounded-xl p-4 text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap max-h-[400px] overflow-y-auto">
              {agent.systemPrompt}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
