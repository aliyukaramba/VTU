import { api, call } from "./client";

export type Promotion = {
  id: string;
  title: string;
  body: string;
  /** Null when the card has no picture. The slider shows the title and text on a coloured panel instead. */
  imageUrl: string | null;
  actionType: "SCREEN" | "URL";
  /** An app route like "/data" when actionType is SCREEN, or an https link when it is URL. */
  actionTarget: string;
  /** ISO date. Promotions created in the last week get a NEW tag. */
  createdAt: string;
};

export const promotionsApi = {
  list: () => call(api.get<{ data: Promotion[] }>("/api/promotions")).then((r) => r.data),
  /** Reports that a card was shown ("VIEW") or tapped ("CLICK"). Callers ignore failures. */
  track: (id: string, type: "VIEW" | "CLICK") => api.post(`/api/promotions/${id}/events`, { type }),
};
