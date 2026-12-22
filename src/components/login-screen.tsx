"use client";

import { useState } from "react";
import { BedDouble, HeartPulse, Loader2, Lock, UserCheck } from "lucide-react";
import type { AppUser } from "@/lib/types";
import { formatAdvisorRoomLabel } from "@/lib/advisor-scope";
import { BrandLogo } from "@/components/brand-logo";
import { RoleBadge } from "@/components/status-badge";
import { swalError } from "@/lib/sweetalert";

interface LoginScreenProps {
  users: AppUser[];
  syncMode?: "loading" | "database" | "fallback";
  onLogin: (user: AppUser) => void;
}

export function LoginScreen({
  users,
  syncMode = "loading",
  onLogin,
}: LoginScreenProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const showDemoQuickLogin =
    process.env.NODE_ENV !== "production" ||
    process.env.NEXT_PUBLIC_DEMO_MODE === "true";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = (await res.json()) as { user?: AppUser; error?: string };
      if (!res.ok || !data.user) {
        const message = data.error || "Username atau password tidak sesuai.";
        setError(message);
        await swalError("Login Gagal", message);
        return;
      }
      onLogin(data.user);
    } catch {
      const cleaned = username.trim().toLowerCase();
      const found = users.find(
        (u) =>
          u.isActive &&
          u.username.toLowerCase() === cleaned &&
          u.password === password
      );
      if (!found) {
        const message =
          "Username atau password tidak sesuai (password demo: 123).";
        setError(message);
        await swalError("Login Gagal", message);
        return;
      }
      onLogin(found);
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickLogin = async (user: AppUser) => {
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quickLoginUserId: user.id }),
      });
      const data = (await res.json()) as { user?: AppUser; error?: string };
      if (res.ok && data.user) {
        onLogin(data.user);
        return;
      }
      if (data.error) {
        setError(data.error);
        await swalError("Login Gagal", data.error);
        return;
      }
    } catch {
      // Fallback to local user object if offline
    } finally {
      setSubmitting(false);
    }
    onLogin(user);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-100 via-teal-50/40 to-sky-50/60 px-4 py-8">
      <div className="w-full max-w-md space-y-5">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <BrandLogo size={56} className="h-14 w-14 drop-shadow-xs" />
            <div className="min-w-0 flex-1">
              <h1 className="text-lg font-bold tracking-tight text-slate-900">
                Keamanan & Kesehatan TBI4
              </h1>
              <p className="text-xs text-slate-500">
                Masuk sesuai tugas (Keamanan, Kesehatan, Pembina, atau kombinasi)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
            <span
              className={`h-2 w-2 rounded-full ${
                syncMode === "database"
                  ? "bg-emerald-500"
                  : syncMode === "fallback"
                    ? "bg-amber-500"
                    : "bg-slate-400 animate-pulse"
              }`}
            />
            <span>
              {syncMode === "database"
                ? "Terhubung ke Database MySQL (Sinkron Multi-Petugas aktif)"
                : syncMode === "fallback"
                  ? "Mode Demo Lokal (Database belum terhubung)"
                  : "Menghubungkan ke Database..."}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="keamanan / kesehatan / pembina"
                className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password demo: 123"
                className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 text-sm font-bold text-white shadow-sm hover:bg-teal-800 active:bg-teal-900 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              Masuk Sistem
            </button>
          </form>
        </div>

        {showDemoQuickLogin && (
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-600">
              <UserCheck className="h-4 w-4 text-teal-700" />
              <span>Masuk Cepat Akun Demo (Uji Multi-Role)</span>
            </div>
            <p className="text-xs text-slate-500">
              Ketuk salah satu akun di bawah untuk mencoba akses 1 role, 2 role,
              atau ketiganya sekaligus (password default:{" "}
              <code className="font-mono font-semibold">123</code>).
            </p>

            <div className="space-y-2">
              {users
                .filter((u) => u.isActive)
                .map((user) => (
                  <button
                    key={user.id}
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleQuickLogin(user)}
                    className="flex w-full flex-col items-start gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left transition hover:border-teal-500 hover:bg-teal-50/40 disabled:opacity-60"
                  >
                    <div className="w-full min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {user.name}
                      </p>
                      <p className="truncate font-mono text-[11px] text-slate-500">
                        @{user.username} • {user.phone}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {user.roles.map((r) => (
                        <RoleBadge key={r} role={r} />
                      ))}
                      {user.roles.includes("PEMBINA") &&
                        user.assignedRooms?.map((room) => (
                          <span
                            key={`${user.id}-${room.dormitory}-${room.room}`}
                            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-800 ring-1 ring-inset ring-violet-600/20"
                          >
                            <BedDouble className="h-3 w-3 shrink-0" />
                            {formatAdvisorRoomLabel(room)}
                          </span>
                        ))}
                    </div>
                  </button>
                ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400">
          <HeartPulse className="h-3.5 w-3.5" />
          <span>Keamanan • Kesehatan (UKS & Berobat) • Pantauan Pembina</span>
        </div>
      </div>
    </div>
  );
}
