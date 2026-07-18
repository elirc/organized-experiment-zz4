import { AppShell } from "@/components/layout/app-shell";
import { RequestCreateForm } from "@/components/requests/request-create-form";
import { requirePageSession } from "@/lib/auth/guards";

export default async function NewRequestPage() {
  const session = await requirePageSession();

  return (
    <AppShell session={session}>
      <RequestCreateForm />
    </AppShell>
  );
}
