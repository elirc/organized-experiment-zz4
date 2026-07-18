import Link from "next/link";

import { AppShell } from "@/components/layout/app-shell";
import { requirePageSession } from "@/lib/auth/guards";
import { dashboardService } from "@/services/dashboardService";

export default async function DashboardPage() {
  const session = await requirePageSession();
  const summary = await dashboardService.getSummary(session);

  return (
    <AppShell session={session}>
      <section className="space-y-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sky-700">Operations overview</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight text-slate-950">Ship approvals without hiding the data boundaries.</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
            This dashboard is intentionally backend-shaped: it shows owned drafts, pending approvals, and open submitted work using the same access rules the API applies.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Open requests", value: summary.openRequests },
            { label: "My drafts", value: summary.myDrafts },
            { label: "Pending approvals", value: summary.pendingApprovals },
            { label: "Approved requests", value: summary.recentlyApproved },
          ].map((card) => (
            <div key={card.label} className="rounded-[28px] border border-slate-200 bg-slate-50 p-5">
              <p className="text-sm font-medium text-slate-500">{card.label}</p>
              <p className="mt-4 text-4xl font-semibold tracking-tight text-slate-950">{card.value}</p>
            </div>
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {[
            { href: "/requests/new", title: "Create draft", description: "Start a new access, purchase, onboarding, or policy exception request." },
            { href: "/requests", title: "Browse requests", description: "Review request status, current stage, and audit trails." },
            { href: "/approvals", title: "Work queue", description: "Approve or reject the stages currently assigned to your role." },
          ].map((item) => (
            <Link key={item.href} href={item.href} className="rounded-[28px] border border-slate-200 p-5 transition hover:bg-slate-50">
              <p className="text-lg font-semibold text-slate-950">{item.title}</p>
              <p className="mt-3 text-sm leading-6 text-slate-600">{item.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
