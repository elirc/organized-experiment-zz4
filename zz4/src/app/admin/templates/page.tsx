import { TemplateAdminPanel } from "@/components/admin/template-admin-panel";
import { AppShell } from "@/components/layout/app-shell";
import { requirePagePermission } from "@/lib/auth/guards";

export default async function TemplateAdminPage() {
  const session = await requirePagePermission("MANAGE_TEMPLATES");

  return (
    <AppShell session={session}>
      <TemplateAdminPanel />
    </AppShell>
  );
}
