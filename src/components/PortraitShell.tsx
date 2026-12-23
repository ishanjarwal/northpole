"use client";

import React from "react";

const SNOWFLAKES = [
  { left: "3%", duration: "6.5s", delay: "-1s", size: "11px" },
  { left: "8%", duration: "8s", delay: "-4s", size: "15px" },
  { left: "13%", duration: "5.8s", delay: "-2s", size: "10px" },
  { left: "19%", duration: "7.5s", delay: "-5.5s", size: "14px" },
  { left: "24%", duration: "6.2s", delay: "-0.5s", size: "12px" },
  { left: "30%", duration: "8.5s", delay: "-3s", size: "16px" },
  { left: "36%", duration: "5.5s", delay: "-4.5s", size: "11px" },
  { left: "42%", duration: "7.2s", delay: "-1.5s", size: "14px" },
  { left: "48%", duration: "6.8s", delay: "-6s", size: "17px" },
  { left: "54%", duration: "5.9s", delay: "-2.5s", size: "10px" },
  { left: "60%", duration: "7.8s", delay: "-0.8s", size: "13px" },
  { left: "66%", duration: "6.4s", delay: "-3.8s", size: "15px" },
  { left: "72%", duration: "8.2s", delay: "-5s", size: "11px" },
  { left: "78%", duration: "5.6s", delay: "-1.2s", size: "14px" },
  { left: "84%", duration: "7.4s", delay: "-4.2s", size: "12px" },
  { left: "90%", duration: "6.1s", delay: "-2.8s", size: "16px" },
  { left: "96%", duration: "7.9s", delay: "-0.3s", size: "11px" },
  { left: "27%", duration: "6.9s", delay: "-3.2s", size: "13px" },
  { left: "51%", duration: "5.4s", delay: "-1.8s", size: "12px" },
  { left: "75%", duration: "6.6s", delay: "-4.8s", size: "15px" },
];

const FAIRY_LIGHTS = [
  "bg-rose-400 shadow-rose-400/70",
  "bg-amber-300 shadow-amber-300/70",
  "bg-emerald-400 shadow-emerald-400/70",
  "bg-sky-300 shadow-sky-300/70",
  "bg-rose-400 shadow-rose-400/70",
  "bg-amber-300 shadow-amber-300/70",
  "bg-emerald-400 shadow-emerald-400/70",
  "bg-amber-200 shadow-amber-200/70",
  "bg-rose-400 shadow-rose-400/70",
];

export function PortraitShell({
  children,
  badge,
}: {
  children: React.ReactNode;
  badge?: string;
}) {
  return (
    <div className="relative min-h-dvh w-full flex items-center justify-center bg-[radial-gradient(ellipse_at_top,_#a31628_0%,_#5a0915_55%,_#290309_100%)] md:py-6 md:px-4 overflow-hidden">
      {/* Ambient falling snow across both outer backdrop and mobile/portrait screen */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-20" aria-hidden="true">
        {SNOWFLAKES.map((flake, i) => (
          <span
            key={i}
            className="animate-snowfall absolute -top-6 text-white/35 select-none"
            style={{
              left: flake.left,
              animationDuration: flake.duration,
              animationDelay: flake.delay,
              fontSize: flake.size,
            }}
          >
            ❄
          </span>
        ))}
      </div>

      {/* Mobile-first Portrait App Container */}
      <main className="relative z-10 w-full max-w-[430px] min-h-dvh md:min-h-[800px] md:max-h-[880px] flex flex-col bg-gradient-to-b from-[#8c1020] via-[#6b0b18] to-[#3f050d] md:rounded-[2.25rem] md:border-[3px] md:border-white/35 md:shadow-[0_28px_90px_rgba(0,0,0,0.75)] overflow-hidden">
        {/* Twinkling Fairy Lights Strand */}
        <div
          className="relative flex items-center justify-between px-6 pt-2.5 pb-1.5 border-b border-white/15 bg-black/20"
          aria-hidden="true"
        >
          <div className="absolute inset-x-4 top-2.5 h-[1px] bg-white/30" />
          {FAIRY_LIGHTS.map((color, idx) => (
            <span
              key={idx}
              className={`relative z-10 h-2.5 w-2.5 rounded-full shadow-[0_0_10px_2px] animate-twinkle ${color}`}
              style={{ animationDelay: `${idx * 0.25}s` }}
            />
          ))}
        </div>

        {/* Festive Top Brand Bar */}
        <header className="px-5 pt-3.5 pb-3 flex items-center justify-between border-b border-white/15 bg-gradient-to-r from-white/10 via-transparent to-white/10">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-white text-rose-700 border border-white/60 flex items-center justify-center shadow-md text-lg">
              🎅
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white leading-tight">
                Family Gift Exchange
              </h1>
              <p className="text-[11px] text-rose-100/85 leading-tight">
                Christmas 2026 • Secret Santa
              </p>
            </div>
          </div>
          {badge && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/95 text-rose-800 shadow-xs">
              {badge}
            </span>
          )}
        </header>

        {/* Scrollable Inner Content */}
        <div className="flex-1 overflow-y-auto portrait-scroll px-5 py-4 flex flex-col">
          {children}
        </div>
      </main>
    </div>
  );
}
