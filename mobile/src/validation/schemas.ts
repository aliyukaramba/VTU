import { z } from "zod";

const passwordRule = z
  .string()
  .min(10, "Your password must be at least 10 characters.")
  .max(128, "Keep your password under 128 characters.")
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Include at least one letter and one number.");

const naira = (min: number, max: number, label = "amount") =>
  z.coerce
    .number({ error: `Enter an ${label}.` })
    .int(`The ${label} must be a whole number of naira.`)
    .min(min, `The minimum ${label} is ₦${min.toLocaleString("en-NG")}.`)
    .max(max, `The maximum ${label} is ₦${max.toLocaleString("en-NG")}.`);

const phone = z
  .string()
  .trim()
  .min(1, "Enter a phone number.")
  .refine((v) => /^(\+?234|0)?\d{9,11}$/.test(v.replace(/[\s()-]/g, "")), "That phone number doesn't look right.");

const meter = z.string().trim().regex(/^\d{6,13}$/, "Enter a valid meter number.");
const smartcard = z.string().trim().regex(/^\d{8,12}$/, "Enter a valid smartcard or IUC number.");

export const loginSchema = z.object({
  // An email or a phone number. The server decides which one it is.
  identifier: z.string().trim().min(3, "Enter your email or phone number."),
  password: z.string().min(1, "Enter your password."),
  totp: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code.").optional().or(z.literal("")),
});

export const registerSchema = z.object({
  firstName: z.string().trim().min(1, "Enter your first name.").max(80),
  lastName: z.string().trim().min(1, "Enter your last name.").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  phoneNumber: phone,
  password: passwordRule,
  referralCode: z.string().trim().max(32).optional(),
});

export const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
});

export const resetSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  code: z.string().trim().min(4, "Enter the code we emailed you.").max(12),
  newPassword: passwordRule,
});

export const airtimeSchema = z.object({
  network: z.enum(["MTN", "GLO", "AIRTEL", "9MOBILE"], { error: "Choose a network." }),
  phoneNumber: phone,
  amountNaira: naira(50, 50_000),
});

export const dataSchema = z.object({
  serviceProductId: z.string().min(1, "Choose a data plan."),
  phoneNumber: phone,
});

export const electricitySchema = z.object({
  discoCode: z.string().min(1, "Choose your electricity company."),
  meterType: z.enum(["PREPAID", "POSTPAID"], { error: "Choose a meter type." }),
  meterNumber: meter,
  amountNaira: naira(500, 500_000),
  phoneNumber: phone,
});

export const cableSchema = z.object({
  cableProvider: z.enum(["DSTV", "GOTV", "STARTIMES"], { error: "Choose a provider." }),
  smartcardNumber: smartcard,
  serviceProductId: z.string().min(1, "Choose a package."),
  phoneNumber: phone,
});

export const fundSchema = z.object({
  amountNaira: naira(100, 10_000_000, "funding amount"),
});

export const profileSchema = z.object({
  firstName: z.string().trim().min(1, "Enter your first name.").max(80),
  lastName: z.string().trim().min(1, "Enter your last name.").max(80),
  dateOfBirth: z
    .string()
    .trim()
    .regex(/^$|^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD.")
    .optional(),
  line1: z.string().trim().max(120).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: passwordRule,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { path: ["confirmPassword"], message: "The passwords don't match." })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ["newPassword"],
    message: "Your new password must be different from the current one.",
  });

export const pinSchema = z
  .object({
    currentPin: z.string().optional(),
    newPin: z.string().regex(/^\d{4,6}$/, "Your PIN must be 4 to 6 digits."),
    confirmPin: z.string(),
  })
  .refine((v) => v.newPin === v.confirmPin, { path: ["confirmPin"], message: "The PINs don't match." });

export type AirtimeInput = z.input<typeof airtimeSchema>;
export type ElectricityInput = z.input<typeof electricitySchema>;
export type FundInput = z.input<typeof fundSchema>;
