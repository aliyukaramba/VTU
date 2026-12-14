-- Adds the SEND_ANNOUNCEMENTS permission and grants it to SUPER_ADMIN.
-- Safe to run more than once. Run in the Neon SQL editor (drizzle/meta is missing, so migrations are applied by hand).

INSERT INTO "permissions" ("id", "key", "description")
SELECT 'perm_send_announcements', 'SEND_ANNOUNCEMENTS', 'Send push and in-app announcements to all users'
WHERE NOT EXISTS (SELECT 1 FROM "permissions" WHERE "key" = 'SEND_ANNOUNCEMENTS');

INSERT INTO "role_permissions" ("id", "role_id", "permission_id")
SELECT 'rp_super_send_announcements', r."id", p."id"
FROM "roles" r, "permissions" p
WHERE r."key" = 'SUPER_ADMIN'
  AND p."key" = 'SEND_ANNOUNCEMENTS'
  AND NOT EXISTS (
    SELECT 1 FROM "role_permissions" rp WHERE rp."role_id" = r."id" AND rp."permission_id" = p."id"
  );
