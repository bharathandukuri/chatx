import { z } from "zod";
import { nameSchema, usernameSchema, emailSchema, passwordSchema } from "./auth.schema";

export const updateProfileSchema = z.object({
  name: nameSchema.optional(),
  bio: z.string().max(160, "Bio cannot exceed 160 characters").optional(),
  removeAvatar: z.enum(["true", "false"]).optional(),
  username: usernameSchema.optional(),
  dob: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date format",
    })
    .optional(),
  privacyOnlineStatus: z.enum(["everyone", "conversations", "nobody"]).optional(),
  privacyLastSeen: z.enum(["everyone", "conversations", "nobody"]).optional(),
  privacyReadReceipts: z.union([z.boolean(), z.enum(["true", "false"])]).transform((val) => val === true || val === "true").optional(),
  privacyAllowUnknown: z.union([z.boolean(), z.enum(["true", "false"])]).transform((val) => val === true || val === "true").optional(),
});

export const completeProfileSchema = z.object({
  name: nameSchema,
  username: usernameSchema,
  dob: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date format",
    }),
  bio: z.string().max(160, "Bio cannot exceed 160 characters").optional(),
  removeAvatar: z.enum(["true", "false"]).optional(),
});

export const changeUsernameSchema = z.object({
  newUsername: usernameSchema,
  currentPassword: z.string().min(1, "Current password is required"),
});

export const checkUsernameQuerySchema = z.object({
  username: usernameSchema,
});

export const getUsersQuerySchema = z.object({
  search: z
    .string("Search query is required")
    .trim()
    .min(3, "Search query must be at least 3 characters"),
  cursor: z.string().optional(),
  limit: z.string().regex(/^\d+$/, "Limit must be a number").optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: passwordSchema,
});

export const changeEmailSchema = z.object({
  newEmail: emailSchema,
  currentPassword: z.string().min(1, "Current password is required"),
});

export const setup2FASchema = z.object({
  method: z.enum(["totp", "email"]),
});

export const verify2FASchema = z.object({
  code: z.string().min(6).max(8),
  method: z.enum(["totp", "email"]).optional(),
});

export const disable2FASchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  method: z.enum(["totp", "email"]).optional(),
});

