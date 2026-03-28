"use client";

interface AgentAvatarProps {
  avatar: string;
  name: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const sizeMap = {
  sm: "w-6 h-6 text-sm",
  md: "w-10 h-10 text-lg",
  lg: "w-12 h-12 text-xl",
  xl: "w-16 h-16 text-3xl",
};

export function AgentAvatar({ avatar, name, size = "md", className = "" }: AgentAvatarProps) {
  const sizeClass = sizeMap[size];
  const isImage = avatar.startsWith("/");

  if (isImage) {
    return (
      <img
        src={avatar}
        alt={name}
        className={`${sizeClass} rounded-full object-cover ${className}`}
      />
    );
  }

  return (
    <span
      className={`${sizeClass} rounded-full flex items-center justify-center shrink-0 ${className}`}
    >
      {avatar}
    </span>
  );
}
