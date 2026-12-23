"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Check,
  Gift,
  Heart,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { PortraitShell } from "./PortraitShell";
import { MemberAvatar } from "./MemberAvatar";

interface Candidate {
  id: string;
  name: string;
  username: string;
  avatar?: string;
  isGrayedOut: boolean;
}

interface MemberMeResponse {
  isAssigned: boolean;
  assignedAt?: string;
  me: {
    id: string;
    name: string;
    username: string;
    avatar?: string;
    preferences?: string;
    choices?: string[];
    currentStep?: 1 | 2 | 3;
    completed?: boolean;
  };
  assignedRecipient?: {
    id: string;
    name: string;
    username: string;
    avatar?: string;
    preferences: string;
  } | null;
  candidates?: Candidate[];
  totalMembers?: number;
  completedCount?: number;
}

const RANK_LABELS = ["1st", "2nd", "3rd"];
const RANK_BADGE_STYLES = [
  "bg-amber-400 text-amber-950 border-amber-200",
  "bg-slate-200 text-slate-900 border-white",
  "bg-orange-400 text-orange-950 border-orange-200",
];

export function MemberPortal() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<MemberMeResponse | null>(null);

  // Manual login state
  const [loginUsername, setLoginUsername] = useState("");
  const [loginCode, setLoginCode] = useState("");

  // Form state
  const [preferences, setPreferences] = useState("");
  const [selectedChoices, setSelectedChoices] = useState<string[]>([]);
  const [unwrapped, setUnwrapped] = useState(false);

  const syncStepUrl = useCallback((step: number) => {
    const params = new URLSearchParams(window.location.search);
    params.delete("auth");
    params.set("step", String(step));
    const nextUrl = `/?${params.toString()}`;
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, []);

  const fetchMe = useCallback(async () => {
    try {
      const res = await fetch("/api/member/me", { cache: "no-store" });
      if (res.status === 401) {
        setData(null);
        setLoading(false);
        return;
      }
      if (!res.ok) {
        throw new Error("Failed to load your profile.");
      }
      const json = (await res.json()) as MemberMeResponse;
      setData(json);

      if (!json.isAssigned && json.me) {
        setPreferences(json.me.preferences ?? "");
        setSelectedChoices(json.me.choices ?? []);
        const step = json.me.currentStep ?? 1;
        syncStepUrl(step);
      } else if (json.isAssigned) {
        const params = new URLSearchParams(window.location.search);
        if (params.has("auth") || params.has("step")) {
          window.history.replaceState(null, "", "/");
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [syncStepUrl]);

  // Detect ?auth=<base64> magic link on mount
  const authToken = searchParams.get("auth");
  useEffect(() => {
    let cancelled = false;

    async function init() {
      if (authToken) {
        try {
          const res = await fetch("/api/auth/member/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: authToken }),
          });
          if (!res.ok) {
            const errJson = (await res.json()) as { error?: string };
            if (!cancelled) {
              setError(errJson.error || "Invalid login link.");
              setLoading(false);
            }
            return;
          }
        } catch {
          if (!cancelled) {
            setError("Could not verify your login link.");
            setLoading(false);
          }
          return;
        }
      }
      if (!cancelled) {
        await fetchMe();
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, [authToken, fetchMe]);

  async function handleManualLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/member/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: loginUsername.trim(),
          code: loginCode.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Login failed.");
        return;
      }
      await fetchMe();
    } catch {
      setError("Network error while logging in.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/member/login", { method: "DELETE" });
    setData(null);
    setUnwrapped(false);
    router.replace("/", { scroll: false });
  }

  async function handleSavePreferences(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/member/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferences }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Could not save preferences.");
        return;
      }
      await fetchMe();
    } catch {
      setError("Network error saving preferences.");
    } finally {
      setSubmitting(false);
    }
  }

  function toggleCandidate(candidate: Candidate) {
    setError(null);
    if (selectedChoices.includes(candidate.id)) {
      setSelectedChoices((prev) => prev.filter((id) => id !== candidate.id));
      return;
    }
    if (candidate.isGrayedOut) {
      return;
    }
    if (selectedChoices.length >= 3) {
      setError("You already picked 3 people. Tap one of your picks to swap them.");
      return;
    }
    setSelectedChoices((prev) => [...prev, candidate.id]);
  }

  async function handleSaveChoices() {
    if (selectedChoices.length !== 3) {
      setError("Please select 3 family members in order of preference.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/member/choices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choices: selectedChoices }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Could not save your top 3 choices.");
        return;
      }
      await fetchMe();
    } catch {
      setError("Network error saving choices.");
    } finally {
      setSubmitting(false);
    }
  }

  async function goToStep(step: 1 | 2) {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/member/step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step }),
      });
      if (res.ok) {
        await fetchMe();
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <PortraitShell>
        <div className="flex-1 flex flex-col items-center justify-center text-center py-16 gap-3">
          <div className="h-14 w-14 rounded-2xl bg-rose-600/20 border border-rose-400/30 flex items-center justify-center text-3xl animate-float-slow">
            🎁
          </div>
          <p className="text-sm text-rose-100/90 font-medium">
            Checking your North Pole invite...
          </p>
        </div>
      </PortraitShell>
    );
  }

  // NOT LOGGED IN
  if (!data) {
    return (
      <PortraitShell badge="Member Login">
        <div className="flex-1 flex flex-col justify-between gap-6 animate-pop-in">
          <div className="space-y-4">
            <div className="rounded-2xl bg-white/95 text-stone-800 border-2 border-white p-5 text-center space-y-2 shadow-xl">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-rose-100 border border-rose-200 flex items-center justify-center text-2xl animate-float-slow">
                🎅
              </div>
              <h2 className="text-xl font-bold text-rose-900">
                Welcome to Family Gifting
              </h2>
              <p className="text-xs leading-relaxed text-stone-600">
                Instead of a random lottery, everyone shares their gift hints and picks
                their top 3 family members to gift. Open your personal magic link, or sign
                in below with your username and 4-digit secret code.
              </p>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-500/20 border border-rose-400/40 px-3.5 py-2.5 text-xs text-rose-100">
                {error}
              </div>
            )}

            <form onSubmit={handleManualLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-amber-100/90 mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="e.g. cousin_alex"
                  className="w-full rounded-xl bg-black/30 border border-white/15 px-3.5 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-amber-300/60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-amber-100/90 mb-1.5">
                  4-Digit Secret Code
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-amber-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={loginCode}
                    onChange={(e) => setLoginCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="1234"
                    className="w-full rounded-xl bg-black/30 border border-white/15 pl-10 pr-3.5 py-3 text-sm tracking-[0.35em] font-mono text-white placeholder:text-white/35 focus:outline-none focus:border-amber-300/60"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-white hover:bg-rose-50 text-rose-800 font-bold text-sm shadow-lg transition disabled:opacity-50 cursor-pointer"
              >
                {submitting ? "Signing in..." : "Enter Christmas Workshop ✨"}
              </button>
            </form>
          </div>

          <div className="pt-4 border-t border-white/10 text-center">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-xs text-amber-200/75 hover:text-amber-100 transition"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Organizer / Admin Dashboard
            </Link>
          </div>
        </div>
      </PortraitShell>
    );
  }

  // FINAL ASSIGNMENT REVEAL (Form is completely hidden!)
  if (data.isAssigned && data.assignedRecipient) {
    const recipient = data.assignedRecipient;
    return (
      <PortraitShell badge="Match Ready!">
        <div className="flex-1 flex flex-col justify-between gap-5 animate-pop-in">
          <div className="space-y-4">
            {/* Greeting */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <MemberAvatar name={data.me.name} avatar={data.me.avatar} size={38} />
                <div>
                  <p className="text-xs text-rose-100/80">Signed in as</p>
                  <p className="text-sm font-bold text-white">{data.me.name}</p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 transition cursor-pointer"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

            {!unwrapped ? (
              <div className="rounded-3xl bg-gradient-to-b from-rose-900/60 to-red-950/80 border-2 border-amber-300/40 p-6 text-center space-y-4 shadow-2xl mt-4">
                <div className="mx-auto h-20 w-20 rounded-3xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-5xl animate-float-slow">
                  🎁
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-xl font-bold text-amber-100">
                    Your Christmas Match is Ready!
                  </h2>
                  <p className="text-xs text-rose-100/80 leading-relaxed">
                    Everyone in the family has finished their picks. Tap below to reveal the
                    one person you are gifting this Christmas and read their secret hints.
                  </p>
                </div>
                <button
                  onClick={() => setUnwrapped(true)}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-amber-950 font-bold text-sm shadow-lg hover:brightness-105 transition cursor-pointer"
                >
                  Tap to Unwrap Your Match ✨
                </button>
              </div>
            ) : (
              <div className="space-y-4 animate-pop-in">
                <div className="rounded-3xl bg-white text-stone-800 border-2 border-white p-5 text-center space-y-3 shadow-2xl">
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-100 border border-rose-200 text-[11px] font-semibold text-rose-800">
                    <Sparkles className="w-3 h-3" /> Your 1-to-1 Gift Match
                  </span>

                  <div className="flex flex-col items-center gap-2 pt-1">
                    <MemberAvatar name={recipient.name} avatar={recipient.avatar} size={72} />
                    <div>
                      <h2 className="text-2xl font-extrabold text-rose-950 tracking-tight">
                        {recipient.name}
                      </h2>
                      <p className="text-xs text-stone-500">@{recipient.username}</p>
                    </div>
                  </div>
                </div>

                {/* Secret Preferences Card */}
                <div className="rounded-2xl bg-[#fffdf5] text-stone-800 p-4 shadow-xl border-2 border-amber-300/60 space-y-2">
                  <div className="flex items-center gap-2 text-rose-700 font-bold text-xs uppercase tracking-wider">
                    <Heart className="w-3.5 h-3.5 fill-rose-600" />
                    Secret Gift Hints & Preferences
                  </div>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap text-stone-700">
                    {recipient.preferences || "No hints written."}
                  </p>
                  <p className="text-[11px] text-stone-500 pt-1 border-t border-stone-200">
                    Only you can see these hints. Keep it a secret! 🤫
                  </p>
                </div>

                {/* Venue Box Instruction */}
                <div className="rounded-2xl bg-black/25 border border-white/20 p-3.5 flex items-start gap-3">
                  <Gift className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                  <p className="text-xs text-rose-50/90 leading-relaxed">
                    <strong className="text-amber-200">Christmas Day Tip:</strong> Wrap your
                    gift with a single tag showing{" "}
                    <strong className="text-white">{recipient.name}&apos;s</strong> name so we
                    can drop it into the family gift box!
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </PortraitShell>
    );
  }

  // PRE-ASSIGNMENT 3-STEP FLOW
  const currentStep = data.me.currentStep ?? 1;
  const candidates = data.candidates ?? [];

  return (
    <PortraitShell badge={`Step ${currentStep} of 3`}>
      <div className="flex-1 flex flex-col gap-4 animate-pop-in">
        {/* Logged-in User Mini Header */}
        <div className="flex items-center justify-between bg-black/25 border border-white/10 rounded-2xl px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <MemberAvatar name={data.me.name} avatar={data.me.avatar} size={36} />
            <div>
              <p className="text-xs font-bold text-white leading-tight">
                Hi, {data.me.name}!
              </p>
              <p className="text-[11px] text-rose-100/75 leading-tight">
                @{data.me.username}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 transition cursor-pointer"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Step Progress Bar */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { num: 1, label: "Gift Hints" },
            { num: 2, label: "Top 3 Picks" },
            { num: 3, label: "All Set" },
          ].map((s) => {
            const active = currentStep === s.num;
            const done = currentStep > s.num || (s.num === 3 && data.me.completed);
            return (
              <div
                key={s.num}
                className={`rounded-xl px-2.5 py-2 border text-center transition ${
                  active
                    ? "bg-white text-rose-800 border-white shadow-sm"
                    : done
                    ? "bg-white/20 border-white/40 text-white"
                    : "bg-black/20 border-white/10 text-white/55"
                }`}
              >
                <div className="text-[11px] font-bold">
                  {done ? "✓ " : `${s.num}. `}
                  {s.label}
                </div>
              </div>
            );
          })}
        </div>

        {error && (
          <div className="rounded-xl bg-rose-500/20 border border-rose-400/40 px-3.5 py-2.5 text-xs text-rose-100">
            {error}
          </div>
        )}

        {/* STEP 1: PREFERENCES */}
        {currentStep === 1 && (
          <form onSubmit={handleSavePreferences} className="flex-1 flex flex-col gap-3.5">
            <div className="rounded-2xl bg-white/95 text-stone-800 border border-white p-4 space-y-1.5 shadow-md">
              <h2 className="text-base font-bold text-rose-900">
                Step 1: Write Your Gift Hints
              </h2>
              <p className="text-xs text-stone-600 leading-relaxed">
                Share clues about what you like—without asking for a gift directly! For
                example: <em>&ldquo;Size M t-shirt, 32 waist pants, I love hot coffee, or
                I often lose my keys.&rdquo;</em> Only the person assigned to gift you will
                ever see this.
              </p>
            </div>

            <textarea
              required
              rows={6}
              value={preferences}
              onChange={(e) => setPreferences(e.target.value)}
              placeholder="Write your sizes, hobbies, favorite drinks, or everyday hints here..."
              className="w-full flex-1 min-h-[150px] rounded-2xl bg-black/30 border border-white/15 p-3.5 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-amber-300/60 resize-none"
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-white hover:bg-rose-50 text-rose-800 font-bold text-sm shadow-lg transition disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Saving..." : "Save & Continue to Top 3 →"}
            </button>
          </form>
        )}

        {/* STEP 2: CHOOSE TOP 3 */}
        {currentStep === 2 && (
          <div className="flex-1 flex flex-col gap-3">
            <div className="rounded-2xl bg-white/95 text-stone-800 border border-white p-4 space-y-1.5 shadow-md">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-rose-900">
                  Step 2: Pick Your Top 3
                </h2>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">
                  {selectedChoices.length} / 3 picked
                </span>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">
                Tap 3 family members you&apos;d love to gift in order (1st, 2nd, 3rd).
                Members with the highest popularity are dimmed so everyone gets picked!
              </p>
            </div>

            {candidates.length < 3 ? (
              <div className="rounded-2xl bg-amber-500/15 border border-amber-300/30 p-4 text-xs text-amber-100 leading-relaxed">
                At least 3 other family members need to be added by the organizer before
                you can pick your top 3. Check back soon!
              </div>
            ) : (
              <div className="space-y-2">
                {candidates.map((c) => {
                  const rankIdx = selectedChoices.indexOf(c.id);
                  const isSelected = rankIdx !== -1;
                  const disabled = c.isGrayedOut && !isSelected;

                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => toggleCandidate(c)}
                      className={`w-full flex items-center justify-between gap-3 p-3 rounded-2xl border text-left transition ${
                        isSelected
                          ? "bg-white text-stone-900 border-white shadow-md cursor-pointer"
                          : disabled
                          ? "bg-black/20 border-white/5 opacity-45 grayscale cursor-not-allowed"
                          : "bg-black/25 border-white/15 hover:border-white/45 cursor-pointer"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <MemberAvatar name={c.name} avatar={c.avatar} size={44} />
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-semibold truncate ${
                              isSelected ? "text-rose-950" : "text-white"
                            }`}
                          >
                            {c.name}
                          </p>
                          <p
                            className={`text-[11px] truncate ${
                              isSelected ? "text-stone-500" : "text-rose-100/75"
                            }`}
                          >
                            @{c.username}
                          </p>
                        </div>
                      </div>

                      {isSelected ? (
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-extrabold border shrink-0 ${RANK_BADGE_STYLES[rankIdx]}`}
                        >
                          {RANK_LABELS[rankIdx]}
                        </span>
                      ) : disabled ? (
                        <span className="px-2 py-1 rounded-full text-[10px] font-medium bg-white/10 text-white/70 shrink-0">
                          Popular
                        </span>
                      ) : (
                        <span className="h-7 w-7 rounded-full border border-white/20 flex items-center justify-center text-white/40 shrink-0">
                          +
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mt-auto pt-2 flex flex-col gap-2">
              <button
                type="button"
                disabled={submitting || selectedChoices.length !== 3}
                onClick={handleSaveChoices}
                className="w-full py-3.5 rounded-xl bg-white hover:bg-rose-50 text-rose-800 font-bold text-sm shadow-lg transition disabled:opacity-45 cursor-pointer"
              >
                {submitting ? "Locking in..." : "Confirm My Top 3 Picks 🎁"}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => goToStep(1)}
                className="w-full py-2 text-xs text-amber-200/80 hover:text-amber-100 transition cursor-pointer"
              >
                ← Back to Edit Gift Hints
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: COMPLETED / WAITING ROOM */}
        {currentStep === 3 && (
          <div className="flex-1 flex flex-col justify-between gap-4">
            <div className="rounded-3xl bg-white text-stone-800 border-2 border-white p-6 text-center space-y-3 shadow-xl mt-2">
              <div className="mx-auto h-14 w-14 rounded-full bg-rose-100 border border-rose-200 flex items-center justify-center text-rose-700">
                <Check className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-bold text-rose-950">
                Step 3: You&apos;re All Set! 🎄
              </h2>
              <p className="text-xs text-stone-600 leading-relaxed">
                Your gift hints and top 3 picks are saved. Once every family member
                finishes their picks, the organizer will run the Christmas match and your
                1-to-1 assignment will appear right here!
              </p>

              <div className="pt-2 flex items-center justify-center gap-2 text-xs font-semibold text-rose-800">
                <UserCheck className="w-4 h-4" />
                {data.completedCount ?? 0} of {data.totalMembers ?? 0} family members ready
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => fetchMe()}
                className="w-full py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Check if Match is Ready
              </button>
              <button
                type="button"
                onClick={() => goToStep(2)}
                className="w-full py-2 text-xs text-amber-200/75 hover:text-amber-100 transition cursor-pointer"
              >
                Change Top 3 Picks
              </button>
            </div>
          </div>
        )}
      </div>
    </PortraitShell>
  );
}
