import { redirect } from "next/navigation";

import { LoginForm } from "@/components/forms/login-form";
import { getServerSession } from "@/lib/auth/session";

export default async function LoginPage() {
  const session = await getServerSession();

  if (session) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(211,236,255,0.7),_transparent_35%),linear-gradient(180deg,_#f6fbff_0%,_#eef3f8_45%,_#edf2f7_100%)] px-4 py-10">
      <div className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-6xl items-center gap-8 lg:grid-cols-[1.2fr,0.9fr]">
        <div className="rounded-[40px] bg-slate-950 p-10 text-white shadow-[0_24px_80px_rgba(15,23,42,0.16)]">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sky-300">Enterprise workflow</p>
          <h1 className="mt-4 text-5xl font-semibold tracking-tight">Access requests, purchasing, onboarding, and policy exceptions in one audit-ready system.</h1>
          <div className="mt-8 grid gap-4">
            {[
              "Shared request aggregate with versioned form and workflow definitions",
              "Role-based and manager-based approval routing",
              "Audit logs plus notification outbox processing",
            ].map((item) => (
              <div key={item} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4 text-sm text-slate-200">
                {item}
              </div>
            ))}
          </div>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
