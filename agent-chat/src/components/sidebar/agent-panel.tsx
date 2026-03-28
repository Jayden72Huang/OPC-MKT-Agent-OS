"use client";

import { Agent } from "@/types";
import { Plus, Pencil, Trash2 } from "lucide-react";

interface AgentPanelProps {
  agents: Agent[];
  onToggleAgentOnline: (agentId: string) => void;
  onEditAgent: (agent: Agent) => void;
  onDeleteAgent: (agentId: string) => void;
  onCreateAgent: () => void;
}

export function AgentPanel({
  agents,
  onToggleAgentOnline,
  onEditAgent,
  onDeleteAgent,
  onCreateAgent,
}: AgentPanelProps) {
  const enabledCount = agents.filter((a) => a.isOnline).length;

  return (
    <div className="w-64 bg-surface border-r border-border flex flex-col h-full">
      {/* Header */}
      <div className="p-3 border-b border-border">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">讨论参与者</h2>
          <button
            onClick={onCreateAgent}
            className="p-1.5 rounded-md hover:bg-surface-hover transition-colors text-muted-foreground hover:text-foreground"
            title="新建角色"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          {enabledCount} 位已启用
        </p>
      </div>

      {/* Agent List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {agents.map((agent) => (
          <div
            key={agent.id}
            className="group rounded-lg p-2.5 hover:bg-surface-hover transition-colors"
          >
            <div className="flex items-center gap-2.5">
              {/* Avatar */}
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center text-base transition-opacity"
                style={{
                  backgroundColor: `${agent.color}15`,
                  border: `2px solid ${agent.color}${agent.isOnline ? "60" : "20"}`,
                  opacity: agent.isOnline ? 1 : 0.5,
                }}
              >
                {agent.avatar}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  <span
                    className="text-sm font-medium truncate"
                    style={{ color: agent.isOnline ? agent.color : "#636e88" }}
                  >
                    {agent.name}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground truncate">
                  @{agent.nameEn}
                </p>
              </div>

              {/* Toggle */}
              <button
                onClick={() => onToggleAgentOnline(agent.id)}
                className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${
                  agent.isOnline ? "bg-accent" : "bg-surface-hover border border-border"
                }`}
                title={agent.isOnline ? "禁用" : "启用"}
              >
                <span
                  className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                    agent.isOnline ? "left-[18px]" : "left-0.5"
                  }`}
                />
              </button>
            </div>

            {/* Actions (show on hover) */}
            <div className="flex items-center gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => onEditAgent(agent)}
                className="p-1 rounded hover:bg-surface-light transition-colors text-muted-foreground"
                title="编辑"
              >
                <Pencil className="w-3 h-3" />
              </button>
              <button
                onClick={() => onDeleteAgent(agent.id)}
                className="p-1 rounded hover:bg-surface-light transition-colors text-danger"
                title="删除"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
