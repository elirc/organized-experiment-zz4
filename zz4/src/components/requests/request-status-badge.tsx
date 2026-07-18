import type { RequestStatus } from "@prisma/client";

import { cn } from "@/lib/utils/cn";

const statusStyles: Record<RequestStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  SUBMITTED: "bg-amber-100 text-amber-900",
  APPROVED: "bg-emerald-100 text-emerald-900",
  REJECTED: "bg-rose-100 text-rose-900",
  CANCELLED: "bg-slate-200 text-slate-700",
};

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span className={cn("inline-flex rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em]", statusStyles[status])}>
      {status}
    </span>
  );
}
