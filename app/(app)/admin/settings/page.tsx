import { PageHeader } from "@/components/ui/PageHeader";
import { getSettings } from "@/lib/settings/service";
import { SettingsForm } from "@/components/admin/SettingsForm";

export default async function AdminSettingsPage() {
  const settings = await getSettings();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" backHref="/admin" />
      <SettingsForm initial={settings} />
    </div>
  );
}
