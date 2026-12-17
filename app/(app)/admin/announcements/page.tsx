import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { AnnouncementForm } from "@/components/admin/AnnouncementForm";
import { ScheduledNotificationsForm } from "@/components/admin/ScheduledNotificationsForm";

export default function AdminAnnouncementsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Announcements" backHref="/admin" />
      <GlassCard>
        <AnnouncementForm />
      </GlassCard>
      <GlassCard>
        <ScheduledNotificationsForm />
      </GlassCard>
    </div>
  );
}
