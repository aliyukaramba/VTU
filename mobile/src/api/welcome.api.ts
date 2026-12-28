import { api, call } from "./client";

export type WelcomeResponse = {
  id: string;
  /** Null when the popup is off, or the account is too old to see it. */
  popup: { title: string; message: string; bonusSc: number } | null;
};

export const welcomeApi = {
  get: () => call(api.get<WelcomeResponse>("/api/welcome")),
};
