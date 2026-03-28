"use client";

import { useMemo, useState } from "react";
import { Agent } from "@/types";
import { AgentAvatar } from "@/components/ui/agent-avatar";
import { Settings, Plus, Pencil, Trash2 } from "lucide-react";

interface RolePoolProps {
  agents: Agent[];
  onToggleAgent: (agentId: string) => void;
  onOpenSettings: () => void;
  onCreateAgent: () => void;
  onEditAgent: (agent: Agent) => void;
  onDeleteAgent: (agentId: string) => void;
}

export function RolePool({ agents, onToggleAgent, onOpenSettings, onCreateAgent, onEditAgent, onDeleteAgent }: RolePoolProps) {
  const [contextMenu, setContextMenu] = useState<{ agentId: string; x: number; y: number } | null>(null);

  const selectedCount = useMemo(
    () => agents.filter((a) => a.isOnline).length,
    [agents]
  );

  const groupedByCategory = useMemo(() => {
    const map = new Map<string, Agent[]>();
    for (const agent of agents) {
      const category = agent.category || "未分类";
      const group = map.get(category);
      if (group) {
        group.push(agent);
      } else {
        map.set(category, [agent]);
      }
    }
    return map;
  }, [agents]);

  const handleContextMenu = (e: React.MouseEvent, agentId: string) => {
    e.preventDefault();
    setContextMenu({ agentId, x: e.clientX, y: e.clientY });
  };

  const closeContextMenu = () => setContextMenu(null);

  const contextAgent = contextMenu ? agents.find((a) => a.id === contextMenu.agentId) : null;

  return (
    <div className="w-72 bg-surface border-r border-border flex flex-col h-full" onClick={closeContextMenu}>
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-sm font-bold text-foreground tracking-wide">
              AI Roundtable
            </h1>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              多人物 · 观点冶炼
            </p>
          </div>
          <button
            onClick={onOpenSettings}
            className="p-1.5 rounded-md hover:bg-surface-hover transition-colors text-muted-foreground hover:text-foreground"
            title="设置"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Role Pool Content */}
      <div className="flex-1 overflow-y-auto px-3 py-3">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-xs font-semibold text-foreground">角色池</h2>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              点击选择 · 右键编辑
            </p>
          </div>
          <button
            onClick={onCreateAgent}
            className="p-1.5 rounded-md bg-accent/10 hover:bg-accent/20 text-accent transition-colors"
            title="新建角色"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {Array.from(groupedByCategory.entries()).map(
          ([category, categoryAgents], categoryIndex) => (
            <div key={category} className={categoryIndex === 0 ? "" : "mt-4"}>
              {/* Category Header */}
              <h3 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                {category}
              </h3>

              {/* 2-column Agent Grid */}
              <div className="grid grid-cols-2 gap-1.5">
                {categoryAgents.map((agent) => {
                  const isSelected = agent.isOnline;
                  return (
                    <button
                      key={agent.id}
                      onClick={() => onToggleAgent(agent.id)}
                      onContextMenu={(e) => handleContextMenu(e, agent.id)}
                      className={`rounded-lg px-2.5 py-2 cursor-pointer text-left transition-all duration-150 ${
                        isSelected
                          ? "border border-accent/50 bg-accent/10 text-foreground"
                          : "border border-transparent bg-transparent text-muted-foreground hover:bg-surface-light/50"
                      }`}
                    >
                      <span className="text-sm leading-tight flex items-center gap-1.5">
                        <AgentAvatar avatar={agent.avatar} name={agent.name} size="sm" className="shrink-0" />
                        <span className="truncate">{agent.name}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-border flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          已选 <span className="text-foreground font-medium">{selectedCount}</span> 位参与者
        </span>
        <button
          onClick={onCreateAgent}
          className="text-xs text-accent hover:text-accent-hover transition-colors flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>新建</span>
        </button>
      </div>

      {/* Context Menu */}
      {contextMenu && contextAgent && (
        <div
          className="fixed z-50 bg-surface border border-border rounded-lg shadow-xl py-1 min-w-[140px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => { onEditAgent(contextAgent); closeContextMenu(); }}
            className="w-full px-3 py-1.5 text-left text-sm hover:bg-surface-hover transition-colors flex items-center gap-2"
          >
            <Pencil className="w-3.5 h-3.5" />
            编辑角色
          </button>
          <button
            onClick={() => { onDeleteAgent(contextAgent.id); closeContextMenu(); }}
            className="w-full px-3 py-1.5 text-left text-sm text-danger hover:bg-surface-hover transition-colors flex items-center gap-2"
          >
            <Trash2 className="w-3.5 h-3.5" />
            删除角色
          </button>
        </div>
      )}
    </div>
  );
}
