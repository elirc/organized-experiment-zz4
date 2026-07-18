"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { apiFetch } from "@/lib/http/client";

export function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("alice.employee@corp.local");
  const [password, setPassword] = useState("Password123!");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loginMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["session"] });
      router.push("/dashboard");
      router.refresh();
    },
    onError: (error) => {
      setErrorMessage(error instanceof Error ? error.message : "Unable to sign in.");
    },
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setErrorMessage(null);
        loginMutation.mutate();
      }}
      className="rounded-[32px] border border-white/60 bg-white/85 p-8 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur"
    >
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sky-700">Demo sign-in</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">Internal Request & Approval Platform</h1>
        <p className="mt-3 max-w-lg text-sm leading-6 text-slate-600">
          Use any seeded user from `prisma/seed.ts`. The default demo credentials below log you in as an employee so you can create a request end-to-end.
        </p>
      </div>
      <div className="mt-8 grid gap-4">
        <label>
          <span className="mb-2 block text-sm font-medium text-slate-700">Email</span>
          <input
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-12 w-full rounded-2xl border border-slate-200 px-4 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
          />
        </label>
        <label>
          <span className="mb-2 block text-sm font-medium text-slate-700">Password</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-12 w-full rounded-2xl border border-slate-200 px-4 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
          />
        </label>
      </div>
      {errorMessage ? <p className="mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{errorMessage}</p> : null}
      <button
        type="submit"
        disabled={loginMutation.isPending}
        className="mt-6 h-12 w-full rounded-full bg-slate-950 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loginMutation.isPending ? "Signing in..." : "Sign in"}
      </button>
      <div className="mt-6 rounded-2xl bg-slate-100 p-4 text-sm text-slate-600">
        <p className="font-semibold text-slate-900">Useful demo roles</p>
        <p className="mt-2">Employee: `alice.employee@corp.local`</p>
        <p>Manager: `mary.manager@corp.local`</p>
        <p>Admin: `admin.platform@corp.local`</p>
        <p className="mt-2">Password for all seeded users: `Password123!`</p>
      </div>
    </form>
  );
}
