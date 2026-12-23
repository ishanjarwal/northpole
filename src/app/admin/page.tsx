"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Copy,
  ImagePlus,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { PortraitShell } from "@/components/PortraitShell";
import { MemberAvatar } from "@/components/MemberAvatar";

interface AdminMemberRow {
  id: string;
  name: string;
  username: string;
  code: string;
  avatar?: string;
  magicToken: string;
  completed: boolean;
  currentStep: 1 | 2 | 3;
  createdAt: string;
}

interface AdminMembersResponse {
  members: AdminMemberRow[];
  totalCount: number;
  completedCount: number;
  allCompleted: boolean;
  isAssigned: boolean;
  assignedAt?: string;
  baseUrl?: string;
}

/**
 * Center-crops any uploaded image to a crisp 64x64 base64 data URL.
 */
function resizeImageTo64x64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not supported"));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, 64, 64);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => reject(new Error("Invalid image file."));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.readAsDataURL(file);
  });
}

export default function AdminPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [loginUser, setLoginUser] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [dashboard, setDashboard] = useState<AdminMembersResponse | null>(null);

  // Add Member form state
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [avatar, setAvatar] = useState<string | undefined>(undefined);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [memberToDelete, setMemberToDelete] = useState<AdminMemberRow | null>(null);

  const loadDashboard = useCallback(async () => {
    const res = await fetch("/api/admin/members", { cache: "no-store" });
    if (res.status === 401) {
      setAuthenticated(false);
      setDashboard(null);
      return;
    }
    if (!res.ok) {
      throw new Error("Failed to load dashboard.");
    }
    const json = (await res.json()) as AdminMembersResponse;
    setAuthenticated(true);
    setDashboard(json);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const res = await fetch("/api/admin/members", { cache: "no-store" });
        if (cancelled) return;
        if (res.status === 401) {
          setAuthenticated(false);
          setDashboard(null);
          return;
        }
        if (!res.ok) {
          setAuthenticated(false);
          return;
        }
        const json = (await res.json()) as AdminMembersResponse;
        if (!cancelled) {
          setAuthenticated(true);
          setDashboard(json);
        }
      } catch {
        if (!cancelled) setAuthenticated(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: loginUser, password: loginPass }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Invalid credentials.");
        return;
      }
      await loadDashboard();
    } catch {
      setError("Network error logging in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAdminLogout() {
    await fetch("/api/auth/admin/login", { method: "DELETE" });
    setAuthenticated(false);
    setDashboard(null);
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await resizeImageTo64x64(file);
      setAvatar(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process image.");
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, avatar }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Failed to add member.");
        return;
      }
      setName("");
      setUsername("");
      setAvatar(undefined);
      await loadDashboard();
    } catch {
      setError("Network error adding member.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteMember(id: string) {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/members/${id}`, { method: "DELETE" });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Could not remove member.");
        return;
      }
      setMemberToDelete(null);
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  }

  async function handleCalculateAssign() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/assign", { method: "POST" });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Assignment failed.");
        return;
      }
      await loadDashboard();
    } catch {
      setError("Network error calculating assignments.");
    } finally {
      setBusy(false);
    }
  }

  function buildMagicLink(token: string): string {
    const base =
      dashboard?.baseUrl ||
      (typeof window !== "undefined" ? window.location.origin : "");
    return `${base}/?auth=${encodeURIComponent(token)}`;
  }

  async function copyLink(id: string, link: string) {
    await navigator.clipboard.writeText(link);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  }

  if (authenticated === null) {
    return (
      <PortraitShell badge="Admin">
        <div className="flex-1 flex items-center justify-center text-sm text-rose-100/85">
          Checking organizer session...
        </div>
      </PortraitShell>
    );
  }

  if (!authenticated) {
    return (
      <PortraitShell badge="Admin Login">
        <div className="flex-1 flex flex-col justify-between gap-6 animate-pop-in">
          <div className="space-y-4">
            <div className="rounded-2xl bg-white text-stone-800 border border-white p-5 text-center space-y-2 shadow-xl">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-rose-100 border border-rose-200 flex items-center justify-center text-rose-700">
                <Lock className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-rose-950">
                Organizer Dashboard
              </h2>
              <p className="text-xs text-stone-600 leading-relaxed">
                Sign in with the admin credentials from your environment configuration to
                add family members, share their magic login links, and trigger the final
                Christmas match.
              </p>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-500/20 border border-rose-400/40 px-3.5 py-2.5 text-xs text-rose-100">
                {error}
              </div>
            )}

            <form onSubmit={handleAdminLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-amber-100/90 mb-1.5">
                  Admin Username
                </label>
                <input
                  type="text"
                  required
                  value={loginUser}
                  onChange={(e) => setLoginUser(e.target.value)}
                  placeholder="admin"
                  className="w-full rounded-xl bg-black/30 border border-white/15 px-3.5 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-amber-300/60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-amber-100/90 mb-1.5">
                  Admin Password
                </label>
                <input
                  type="password"
                  required
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl bg-black/30 border border-white/15 px-3.5 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-amber-300/60"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-amber-950 font-bold text-sm shadow-lg transition disabled:opacity-50 cursor-pointer"
              >
                {busy ? "Signing in..." : "Sign In as Organizer"}
              </button>
            </form>
          </div>

          <div className="pt-4 border-t border-white/10 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-emerald-200/80 hover:text-white transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Member Login
            </Link>
          </div>
        </div>
      </PortraitShell>
    );
  }

  return (
    <PortraitShell badge="Organizer">
      <div className="flex-1 flex flex-col gap-4 animate-pop-in">
        {/* Top Controls */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">
              Family Roster ({dashboard?.completedCount ?? 0}/{dashboard?.totalCount ?? 0}{" "}
              Done)
            </h2>
            <p className="text-[11px] text-rose-100/80">
              Choices & hints stay private—only completion is shown.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => loadDashboard()}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 transition cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleAdminLogout}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 transition cursor-pointer"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-500/20 border border-rose-400/40 px-3.5 py-2.5 text-xs text-rose-100">
            {error}
          </div>
        )}

        {/* Assignment Complete Banner */}
        {dashboard?.isAssigned && (
          <div className="rounded-2xl bg-emerald-600/25 border border-emerald-400/50 p-4 space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-200">
              <Sparkles className="w-4 h-4 text-amber-300" />
              Christmas Assignments Complete!
            </div>
            <p className="text-xs text-emerald-100/85 leading-relaxed">
              Every family member has been matched 1-to-1. When they open their magic
              link, they will see who they are gifting and their secret hints.
            </p>
          </div>
        )}

        {/* Calculate / Assign Button — ONLY appears when ALL members have completed */}
        {dashboard && !dashboard.isAssigned && dashboard.allCompleted && (
          <button
            type="button"
            disabled={busy}
            onClick={handleCalculateAssign}
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-amber-950 font-extrabold text-sm shadow-xl shadow-amber-950/40 hover:brightness-105 transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {busy ? "Calculating Matches..." : "Calculate & Assign Christmas Gifts 🎁"}
          </button>
        )}

        {/* Add Member Form (hidden once assigned) */}
        {!dashboard?.isAssigned && (
          <form
            onSubmit={handleAddMember}
            className="rounded-2xl bg-black/25 border border-white/10 p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-200/90">
                Add Family Member
              </h3>
              <span className="text-[10px] text-rose-100/75">
                4-digit code auto-generated
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name"
                className="rounded-xl bg-black/35 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-amber-300/60"
              />
              <input
                type="text"
                required
                value={username}
                onChange={(e) =>
                  setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.-]/g, ""))
                }
                placeholder="username"
                className="rounded-xl bg-black/35 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-amber-300/60"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-emerald-100 cursor-pointer transition">
                <ImagePlus className="w-4 h-4 text-amber-300" />
                <span>{avatar ? "Change 64×64 Photo" : "Optional 64×64 Photo"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </label>

              {avatar && (
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={avatar}
                    alt="64x64 preview"
                    width={32}
                    height={32}
                    className="h-8 w-8 rounded-full object-cover border border-amber-300/50"
                  />
                  <button
                    type="button"
                    onClick={() => setAvatar(undefined)}
                    className="text-[11px] text-rose-300 hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="ml-auto px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </form>
        )}

        {/* Tabular Dashboard */}
        <div className="rounded-2xl bg-black/30 border border-white/10 overflow-hidden">
          <div className="overflow-x-auto portrait-scroll">
            <table className="w-full text-left border-collapse min-w-[540px]">
              <thead>
                <tr className="border-b border-white/10 bg-white/5 text-[10px] uppercase tracking-wider text-amber-200/80">
                  <th className="py-2.5 px-3">Member</th>
                  <th className="py-2.5 px-2">Code</th>
                  <th className="py-2.5 px-2">Login Link</th>
                  <th className="py-2.5 px-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-xs">
                {dashboard?.members.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-white/50 text-xs">
                      No family members added yet. Add at least 4 members above!
                    </td>
                  </tr>
                )}
                {dashboard?.members.map((m) => {
                  const link = buildMagicLink(m.magicToken);
                  return (
                    <tr
                      key={m.id}
                      className={
                        m.completed ? "bg-emerald-500/10" : "hover:bg-white/[0.03]"
                      }
                    >
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <MemberAvatar name={m.name} avatar={m.avatar} size={32} />
                          <div>
                            <div className="font-semibold text-white leading-tight">
                              {m.name}
                            </div>
                            <div className="text-[11px] text-emerald-200/70">
                              @{m.username}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-2.5 px-2 font-mono font-bold text-amber-200">
                        {m.code}
                      </td>

                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-1.5 max-w-[190px]">
                          <span className="truncate text-[11px] text-white/65 font-mono">
                            {link}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyLink(m.id, link)}
                            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-200 shrink-0 transition cursor-pointer"
                            title="Copy magic login link"
                          >
                            {copiedId === m.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-300" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>

                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {m.completed ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 text-[11px] font-semibold">
                              <Check className="w-3 h-3" /> Done
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-200 text-[11px]">
                              Step {m.currentStep}/3
                            </span>
                          )}
                          {!dashboard.isAssigned && (
                            <button
                              type="button"
                              onClick={() => setMemberToDelete(m)}
                              className="p-1 rounded-lg text-rose-300/70 hover:text-rose-200 hover:bg-rose-500/20 transition cursor-pointer"
                              title="Remove member"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="pt-2 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-emerald-200/75 hover:text-white transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Go to Member View
          </Link>
        </div>

        {/* Delete Member Confirmation Modal */}
        {memberToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs px-4">
            <div className="w-full max-w-[360px] rounded-2xl bg-[#3d060f] border border-white/30 p-5 shadow-2xl space-y-4 animate-pop-in">
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-white">
                  Remove Family Member?
                </h3>
                <p className="text-xs text-rose-100/85 leading-relaxed">
                  Are you sure you want to remove{" "}
                  <strong className="text-white">{memberToDelete.name}</strong> (@
                  {memberToDelete.username})? Their 4-digit secret code and any saved
                  progress will be deleted.
                </p>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setMemberToDelete(null)}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDeleteMember(memberToDelete.id)}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white transition disabled:opacity-50 cursor-pointer"
                >
                  {busy ? "Removing..." : "Yes, Remove"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PortraitShell>
  );
}
