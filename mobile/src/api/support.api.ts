import { api, call } from "./client";

export type SupportTicket = {
  id: string;
  subject: string;
  status: "OPEN" | "IN_PROGRESS" | "CLOSED" | string;
  createdAt: string;
};

export type SupportMessage = {
  id: string;
  authorType: "CUSTOMER" | "ADMIN";
  body: string;
  createdAt: string;
};

export const supportApi = {
  list: () => call(api.get<{ data: SupportTicket[] }>("/api/support/tickets")).then((r) => r.data),
  create: (subject: string) => call(api.post<SupportTicket>("/api/support/tickets", { subject })),
  get: (id: string) => call(api.get<{ ticket: SupportTicket; messages: SupportMessage[] }>(`/api/support/tickets/${id}`)),
  reply: (id: string, body: string) => call(api.post<SupportMessage>(`/api/support/tickets/${id}/messages`, { body })),
};
