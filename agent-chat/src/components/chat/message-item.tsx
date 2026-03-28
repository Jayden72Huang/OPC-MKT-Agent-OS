"use client";

import React from "react";
import Markdown from "react-markdown";
import { Agent, ChatMessage } from "@/types";
import { AgentAvatar } from "@/components/ui/agent-avatar";
import { formatTime } from "@/lib/utils";

interface MessageItemProps {
  message: ChatMessage;
  agent?: Agent;
}

function renderContent(content: string): React.ReactNode {
  return (
    <Markdown
      components={{
        p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
        li: ({ children }) => <li className="ml-4 list-disc">{children}</li>,
        h1: ({ children }) => <h1 className="text-lg font-bold mb-2 mt-3">{children}</h1>,
        h2: ({ children }) => <h2 className="text-base font-bold mb-1.5 mt-2">{children}</h2>,
        h3: ({ children }) => <h3 className="text-sm font-bold mb-1 mt-2">{children}</h3>,
        strong: ({ children }) => <strong className="font-bold">{children}</strong>,
        em: ({ children }) => <em className="italic">{children}</em>,
        ul: ({ children }) => <ul className="mb-2 space-y-0.5">{children}</ul>,
        ol: ({ children }) => <ol className="mb-2 space-y-0.5 list-decimal ml-4">{children}</ol>,
        code: ({ className, children }) => {
          const isBlock = className?.includes("language-");
          if (isBlock) {
            return (
              <code className="block bg-surface-light rounded-md p-3 text-xs font-mono overflow-x-auto my-2">
                {children}
              </code>
            );
          }
          return <code className="bg-surface-hover rounded px-1 py-0.5 text-xs font-mono">{children}</code>;
        },
        pre: ({ children }) => <pre className="my-2">{children}</pre>,
        blockquote: ({ children }) => (
          <blockquote className="border-l-2 border-accent/50 pl-3 my-2 text-foreground/70">{children}</blockquote>
        ),
        a: ({ href, children }) => (
          <a href={href} target="_blank" rel="noopener noreferrer" className="text-accent underline hover:text-accent-light">
            {children}
          </a>
        ),
      }}
    >
      {content}
    </Markdown>
  );
}

export function MessageItem({ message, agent }: MessageItemProps) {
  const isUser = message.role === "user";
  const isSummary = message.role === "summary";
  const isRoundDivider = message.role === "round-divider";
  const isModerator = message.role === "moderator";
  const isWaiting = message.isWaiting === true;

  // Round divider
  if (isRoundDivider) {
    return (
      <div className="flex items-center gap-3 px-4 py-3 my-1">
        <div className="flex-1 h-px bg-accent/20" />
        <span className="text-[11px] font-medium text-accent/60 shrink-0">
          {message.content}
        </span>
        <div className="flex-1 h-px bg-accent/20" />
      </div>
    );
  }

  // Moderator message
  if (isModerator) {
    return (
      <div className="mx-4 my-2 rounded-xl border border-moderator/30 bg-moderator/5 overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-2 border-b border-moderator/20 bg-moderator/10">
          <span className="text-sm">🎙️</span>
          <span className="text-xs font-semibold text-moderator-light">主持人</span>
          <span className="text-[10px] text-muted-foreground ml-auto">
            {formatTime(message.timestamp)}
          </span>
        </div>
        <div className="px-4 py-2.5 text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap break-words">
          {message.isStreaming ? (
            <>
              {renderContent(message.content)}
              <span className="inline-block w-2 h-4 bg-moderator-light animate-pulse ml-0.5 align-middle" />
            </>
          ) : (
            renderContent(message.content)
          )}
        </div>
      </div>
    );
  }

  // Summary message
  if (isSummary) {
    return (
      <div className="mx-4 my-3 rounded-xl border border-accent/30 bg-accent/5 overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-accent/20 bg-accent/10">
          <span className="text-sm">📋</span>
          <span className="text-xs font-semibold text-accent">讨论总结</span>
        </div>
        <div className="px-4 py-3 text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap break-words">
          {message.isStreaming ? (
            <>
              {renderContent(message.content)}
              <span className="inline-block w-2 h-4 bg-accent animate-pulse ml-0.5 align-middle" />
            </>
          ) : (
            renderContent(message.content)
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="group flex gap-3 px-4 py-2 hover:bg-surface-light/50 transition-colors">
      {/* Avatar */}
      <div
        className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 text-lg transition-opacity"
        style={{
          backgroundColor: isUser ? "var(--muted)" : (agent?.avatar?.startsWith("/") ? "transparent" : `${agent?.color}20`),
          border: isUser ? "none" : (agent?.avatar?.startsWith("/") ? "none" : `2px solid ${agent?.color}40`),
          opacity: isWaiting ? 0.5 : 1,
        }}
      >
        {isUser ? "👤" : (
          agent ? <AgentAvatar avatar={agent.avatar} name={agent.name} size="md" /> : "🤖"
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2">
          <span
            className="font-semibold text-sm"
            style={{ color: isUser ? "var(--foreground)" : agent?.color }}
          >
            {isUser ? "You" : agent?.name || "Unknown Agent"}
          </span>
          {!isUser && agent && (
            <span className="text-xs text-muted-foreground">
              @{agent.nameEn}
            </span>
          )}
          <span className="text-xs text-muted-foreground">
            {formatTime(message.timestamp)}
          </span>
        </div>
        <div className="text-sm text-foreground/90 leading-relaxed mt-0.5 whitespace-pre-wrap break-words">
          {isWaiting ? (
            <div className="flex items-center gap-2 text-muted-foreground/60 py-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent/60 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-accent/40" />
              </span>
              <span className="text-xs">等待发言...</span>
            </div>
          ) : message.isStreaming ? (
            <>
              {renderContent(message.content)}
              <span className="inline-block w-2 h-4 bg-accent animate-pulse ml-0.5 align-middle" />
            </>
          ) : (
            renderContent(message.content)
          )}
        </div>
      </div>
    </div>
  );
}
