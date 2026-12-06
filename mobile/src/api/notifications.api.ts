import { api, call } from "./client";
import type { NotificationRow } from "@/types/api";

export const notificationsApi = {
  list: () => call(api.get<{ data: NotificationRow[] }>("/api/notifications")).then((r) => r.data),
  unreadCount: () => call(api.get<{ unread: number }>("/api/notifications/unread-count")).then((r) => r.unread),
  markAllRead: () => call(api.post<{ ok: boolean }>("/api/notifications/read-all")),
};
