import { z } from "zod";
import { validateDobString } from "@/lib/dob";

export const dobSchema = z.string().superRefine((val, ctx) => {
  const error = validateDobString(val);
  if (error) {
    ctx.addIssue({
      code: "custom",
      message: error,
    });
  }
});

export const profileSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(20, "Username must be at most 20 characters")
    .regex(
      /^[a-zA-Z0-9_]+$/,
      "Username can only contain letters, numbers and underscores"
    )
    .optional(),
  dob: dobSchema,
  avatar: z.union([z.instanceof(File), z.string()]).nullish(),
  bio: z.string().max(160, "Bio must be at most 160 characters").optional(),
});

export type ProfileSchemaType = z.infer<typeof profileSchema>;

export function createProfileSettingsSchema(initialDob: string) {
  const baseline = initialDob.trim();
  return profileSchema.omit({ username: true }).extend({
    dob: z.string().superRefine((val, ctx) => {
      const trimmed = val.trim();
      // Preserve existing out-of-range/legacy DOBs when the user is saving unrelated fields.
      if (trimmed === baseline) {
        return;
      }
      const error = validateDobString(trimmed);
      if (error) {
        ctx.addIssue({
          code: "custom",
          message: error,
        });
      }
    }),
  });
}

export const completeProfileSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(20, "Username must be at most 20 characters")
    .regex(
      /^[a-zA-Z0-9_]+$/,
      "Username can only contain letters, numbers and underscores"
    ),
  dob: dobSchema,
  avatar: z.union([z.instanceof(File), z.string()]).nullish(),
});

export type CompleteProfileSchemaType = z.infer<typeof completeProfileSchema>;
