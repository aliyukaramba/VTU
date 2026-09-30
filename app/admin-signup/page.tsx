import { notFound } from "next/navigation";
import { env } from "@/lib/env";
import { AdminAuthShell } from "@/components/auth/AdminAuthShell";
import { AdminSignupForm } from "@/components/auth/AdminSignupForm";

export const dynamic = "force-dynamic";

export default function AdminSignupPage() {
  // Hidden entirely unless an invite code has been configured.
  if (!env.ADMIN_SIGNUP_CODE) notFound();

  return (
    <AdminAuthShell title="Create admin account" subtitle="You'll need the invite code from a super admin.">
      <AdminSignupForm />
    </AdminAuthShell>
  );
}
