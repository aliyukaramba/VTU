import { api, call } from "./client";

/** Only the links an admin has filled in. Missing keys mean "don't show that button". */
export type SocialLinks = Partial<{ whatsapp: string; instagram: string; facebook: string; x: string }>;

export const socialApi = {
  links: () => call(api.get<{ data: SocialLinks }>("/api/social-links")).then((r) => r.data),
};
