import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { getSettings, settingsSchema, updateSettings, type SettingsPatch } from "@/lib/settings/service";

export const dynamic = "force-dynamic";

export const GET = withAdminAuth("MANAGE_SETTINGS", async () => {
  return NextResponse.json(await getSettings());
});

const patchSchema = z.object({
  maintenance: settingsSchema.shape.maintenance.partial().optional(),
  services: settingsSchema.shape.services.partial().optional(),
  limits: settingsSchema.shape.limits.partial().optional(),
  referrals: settingsSchema.shape.referrals.partial().optional(),
  welcome: settingsSchema.shape.welcome.partial().optional(),
  social: settingsSchema.shape.social.partial().optional(),
});

export const PUT = withAdminAuth("MANAGE_SETTINGS", async (req, session) => {
  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings", details: parsed.error.flatten() }, { status: 422 });
  }

  try {
    const next = await updateSettings(parsed.data as SettingsPatch, session.user.id);
    return NextResponse.json(next);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Couldn't save settings" }, { status: 422 });
  }
});
