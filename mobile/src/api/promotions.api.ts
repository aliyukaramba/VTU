import { api, call } from "./client";

export type Promotion = {
  id: string;
  title: string;
  body: string;
  imageUrl: string;
  actionType: "SCREEN" | "URL";
  /** An app route like "/data" when actionType is SCREEN, or an https link when it is URL. */
  actionTarget: string;
};

export const promotionsApi = {
  list: () => call(api.get<{ data: Promotion[] }>("/api/promotions")).then((r) => r.data),
};
