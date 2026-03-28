"use client";

import { Channel } from "@/types";
import { Hash, Plus, Settings, Trash2 } from "lucide-react";

interface ChannelListProps {
  channels: Channel[];
  activeChannelId: string | null;
  onSelectChannel: (channelId: string) => void;
  onCreateChannel: () => void;
  onDeleteChannel: (channelId: string) => void;
  onOpenSettings: () => void;
}

export function ChannelList({
  channels,
  activeChannelId,
  onSelectChannel,
  onCreateChannel,
  onDeleteChannel,
  onOpenSettings,
}: ChannelListProps) {
  return (
    <div className="w-56 bg-[#141428] border-r border-border flex flex-col h-full">
      {/* Header */}
      <div className="p-3 border-b border-border">
        <div className="flex items-center justify-between">
          <h1 className="text-sm font-bold text-foreground tracking-wide">
            🎯 AI 圆桌
          </h1>
          <button
            onClick={onOpenSettings}
            className="p-1.5 rounded-md hover:bg-surface-hover transition-colors text-muted-foreground hover:text-foreground"
            title="设置"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Channels */}
      <div className="flex-1 overflow-y-auto p-2">
        <div className="flex items-center justify-between px-2 mb-1">
          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            讨论室
          </span>
          <button
            onClick={onCreateChannel}
            className="p-0.5 rounded hover:bg-surface-hover transition-colors text-muted-foreground hover:text-foreground"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-0.5">
          {channels.map((channel) => (
            <div
              key={channel.id}
              className="group relative"
            >
              <button
                onClick={() => onSelectChannel(channel.id)}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left transition-colors ${
                  activeChannelId === channel.id
                    ? "bg-surface-hover text-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-surface-light/50"
                }`}
              >
                <Hash className="w-4 h-4 shrink-0" />
                <span className="text-sm truncate">{channel.name}</span>
              </button>

              {channels.length > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteChannel(channel.id);
                  }}
                  className="absolute right-1 top-1/2 -translate-y-1/2 p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-danger/10 transition-all text-muted-foreground hover:text-danger"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-border space-y-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-accent/20 flex items-center justify-center text-sm shrink-0">
            👤
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-foreground">Boss</p>
            <p className="text-[10px] text-success">在线</p>
          </div>
        </div>
      </div>
    </div>
  );
}
