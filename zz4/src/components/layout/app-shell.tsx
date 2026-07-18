"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import type { SessionDto } from "@/types/api";
import { cn } from "@/lib/utils/cn";

const navItems = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/requests", label: "Requests" },
  { href: "/requests/new", label: "New request" },
  { href: "/approvals", label: "Approvals" },
  { href: "/admin/templates", label: "Templates" },
];

export function AppShell({
  session,
  children,
}: {
  session: SessionDto;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const visibleNavItems = navItems.filter((item) => {
    if (item.href.startsWith("/admin")) {
      return session.role === "ADMIN";
    }

    if (item.href === "/approvals") {
      return session.role !== "EMPLOYEE";
    }

    return true;
  });

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(211,236,255,0.7),_transparent_35%),linear-gradient(180deg,_#f6fbff_0%,_#eef3f8_45%,_#edf2f7_100%)] text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-7xl gap-6 px-4 py-6 lg:px-6">
        <aside className="hidden w-72 shrink-0 rounded-[32px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur lg:flex lg:flex-col">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sky-700">Internal Request Platform</p>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">Approval workflows with durable audit trails.</h1>
          </div>
          <nav className="mt-10 flex flex-1 flex-col gap-2">
            {visibleNavItems.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "rounded-2xl px-4 py-3 text-sm font-medium transition",
                    active ? "bg-slate-950 text-white shadow-lg" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="rounded-3xl bg-slate-950 p-4 text-white">
            <p className="text-sm font-semibold">{session.name}</p>
            <p className="mt-1 text-xs uppercase tracking-[0.25em] text-slate-300">{session.role}</p>
            <p className="mt-3 text-sm text-slate-300">{session.email}</p>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-5 rounded-full border border-white/20 px-4 py-2 text-sm font-medium text-white transition hover:border-white/40 hover:bg-white/10"
            >
              Sign out
            </button>
          </div>
        </aside>
        <main className="flex-1 rounded-[32px] border border-white/70 bg-white/85 p-4 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur sm:p-6">
          <div className="mb-6 rounded-[28px] bg-slate-950 px-5 py-4 text-white lg:hidden">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold">{session.name}</p>
                <p className="text-xs uppercase tracking-[0.25em] text-slate-300">{session.role}</p>
              </div>
              <button type="button" onClick={handleLogout} className="rounded-full border border-white/20 px-4 py-2 text-sm">
                Sign out
              </button>
            </div>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
