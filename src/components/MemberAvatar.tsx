"use client";

import React from "react";

const AVATAR_COLORS = [
  "from-rose-600 to-red-800",
  "from-emerald-600 to-teal-800",
  "from-amber-500 to-orange-700",
  "from-sky-600 to-indigo-800",
  "from-purple-600 to-fuchsia-800",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function MemberAvatar({
  name,
  avatar,
  size = 44,
  className = "",
}: {
  name: string;
  avatar?: string;
  size?: number;
  className?: string;
}) {
  if (avatar) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={avatar}
        alt={name}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`rounded-full object-cover border-2 border-amber-200/40 shadow-sm shrink-0 ${className}`}
      />
    );
  }

  const colorIdx =
    name.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % AVATAR_COLORS.length;

  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-full bg-gradient-to-br ${AVATAR_COLORS[colorIdx]} border-2 border-amber-200/40 flex items-center justify-center font-bold text-white shadow-sm shrink-0 select-none ${className}`}
    >
      <span style={{ fontSize: Math.max(12, Math.round(size * 0.36)) }}>
        {getInitials(name)}
      </span>
    </div>
  );
}
