import { z } from "zod"

export const profileSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(30, "Username must be at most 30 characters")
    .regex(
      /^[a-zA-Z0-9_]+$/,
      "Username can only contain letters, numbers and underscores"
    )
    .optional(),
  dob: z.string().optional(),
  avatar: z.union([z.instanceof(File), z.string()]).nullish(),
  bio: z.string().max(160, "Bio must be at most 160 characters").optional(),
})

export type ProfileSchemaType = z.infer<typeof profileSchema>

export const completeProfileSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(30, "Username must be at most 30 characters")
    .regex(
      /^[a-zA-Z0-9_]+$/,
      "Username can only contain letters, numbers and underscores"
    ),
  dob: z
    .string()
    .min(1, "Date of birth is required")
    .refine((val) => !isNaN(Date.parse(val)), "Please enter a valid date"),
  avatar: z.union([z.instanceof(File), z.string()]).nullish(),
})

export type CompleteProfileSchemaType = z.infer<typeof completeProfileSchema>
