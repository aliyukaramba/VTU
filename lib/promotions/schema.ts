import { z } from "zod";

/** App screens a promo card may open. Anything else is refused, so a card can't open an arbitrary path. */
export const PROMO_SCREENS = ["/data", "/airtime", "/cable-tv", "/electricity", "/giveaway", "/wallet", "/referrals", "/transactions"] as const;

const httpsUrl = z
  .string()
  .trim()
  .url("Enter a valid link.")
  .max(500, "Keep the link under 500 characters.")
  .refine((u) => u.startsWith("https://"), "Use an https:// link.");

export const promotionBase = z.object({
  title: z.string().trim().min(1, "Add a title.").max(60, "Keep the title under 60 characters."),
  body: z.string().trim().max(140, "Keep the text under 140 characters.").default(""),
  // Optional: an empty field stores null, and the card shows its title and text on a coloured panel.
  imageUrl: z.union([httpsUrl, z.literal("")]).transform((v) => (v ? v : null)),
  actionType: z.enum(["SCREEN", "URL"], { errorMap: () => ({ message: "Choose what the card opens." }) }),
  actionTarget: z.string().trim().min(1, "Choose where the card goes.").max(500),
  sortOrder: z.number().int().min(0).max(999).default(0),
  enabled: z.boolean().default(true),
  // ISO times, or empty/null for no limit. The admin form converts its local time to ISO first.
  startsAt: z.union([z.string().datetime(), z.literal(""), z.null()]).transform((v) => (v ? new Date(v) : null)),
  endsAt: z.union([z.string().datetime(), z.literal(""), z.null()]).transform((v) => (v ? new Date(v) : null)),
});

export const promotionInput = promotionBase.superRefine((v, ctx) => {
  if (v.startsAt && v.endsAt && v.endsAt <= v.startsAt) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "The end time must be after the start time.", path: ["endsAt"] });
  }
  if (v.actionType === "SCREEN" && !(PROMO_SCREENS as readonly string[]).includes(v.actionTarget)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Choose one of the app screens.", path: ["actionTarget"] });
  }
  if (v.actionType === "URL" && !v.actionTarget.startsWith("https://")) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Use an https:// link.", path: ["actionTarget"] });
  }
});
