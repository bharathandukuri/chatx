import { z } from "zod";
import {
  REPORT_REASON_MAX_LENGTH,
  REPORT_REASON_MIN_LENGTH,
  USER_SEARCH_MAX_LENGTH,
  USER_SEARCH_MIN_LENGTH,
} from "@/config/attachment-rules";
import { validateDobString } from "@/utils/dob";
import { emailSchema, nameSchema, passwordSchema, usernameSchema } from "./auth.schema";
import { objectIdSchema } from "./common.schema";

export const dobSchema = z.string().superRefine((val, ctx) => {
  const error = validateDobString(val);
  if (error) {
    ctx.addIssue({
      code: "custom",
      message: error,
    });
  }
});

export const userIdParamSchema = z.object({
  userId: objectIdSchema,
});

export const reportUserSchema = z.object({
  reason: z.preprocess(
    (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
    z
      .string()
      .trim()
      .min(
        REPORT_REASON_MIN_LENGTH,
        `Reason must be at least ${REPORT_REASON_MIN_LENGTH} characters`,
      )
      .max(
        REPORT_REASON_MAX_LENGTH,
        `Reason cannot exceed ${REPORT_REASON_MAX_LENGTH} characters`,
      )
      .optional(),
  ),
});

export const updateProfileSchema = z.object({
  name: nameSchema.optional(),
  bio: z.string().max(160, "Bio cannot exceed 160 characters").optional(),
  removeAvatar: z.enum(["true", "false"]).optional(),
  username: usernameSchema.optional(),
  dob: z.string().trim().optional(),
  privacyOnlineStatus: z.enum(["everyone", "conversations", "nobody"]).optional(),
  privacyLastSeen: z.enum(["everyone", "conversations", "nobody"]).optional(),
  privacyReadReceipts: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .transform((val) => val === true || val === "true")
    .optional(),
  privacyAllowUnknown: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .transform((val) => val === true || val === "true")
    .optional(),
});

export const completeProfileSchema = z.object({
  name: nameSchema,
  username: usernameSchema,
  dob: dobSchema,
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
    .min(
      USER_SEARCH_MIN_LENGTH,
      `Search query must be at least ${USER_SEARCH_MIN_LENGTH} characters`,
    )
    .max(
      USER_SEARCH_MAX_LENGTH,
      `Search query cannot exceed ${USER_SEARCH_MAX_LENGTH} characters`,
    ),
  cursor: z.preprocess(
    (val) => (val === "" ? undefined : val),
    objectIdSchema.optional(),
  ),
  limit: z.coerce.number().int().min(1).max(50).default(10),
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

export const deleteAccountSchema = z.object({
  currentPassword: z
    .string("Current password is required")
    .min(1, "Current password is required"),
});
