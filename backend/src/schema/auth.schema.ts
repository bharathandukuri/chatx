import {z} from "zod";

export const nameSchema = z
    .string("Name is required")
    .min(2, "Name must be at least 2 characters long")
    .max(50, "Name cannot exceed 50 characters");

export const usernameSchema = z
    .string("Username is required")
    .min(3, "Username must be at least 3 characters long")
    .max(20, "Username cannot exceed 20 characters")
    .regex(
        /^[a-zA-Z0-9_]+$/,
        "Username can only contain letters, numbers, and underscores",
    );

export const emailSchema = z.preprocess(
    (val) => (typeof val === "string" ? val.trim().toLowerCase() : val),
    z.email("Invalid email address"),
);

export const emailParamSchema = z.object({
    email: emailSchema,
});

export const passwordSchema = z
    .string("Password is required")
    .min(8, "Password must be at least 8 characters long")
    .max(100, "Password cannot exceed 100 characters");

export const regitserSchema = z.object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
});

export type RegisterSchemaType = z.infer<typeof regitserSchema>;

export const loginSchema = z.object({
    email: emailSchema,
    password: passwordSchema,
});

export const resetPasswordSchema = z.object({
    token: z.string("Token is required"),
    password: passwordSchema,
});
export type ResetPasswordSchemaType = z.infer<typeof resetPasswordSchema>;

export type LoginSchemaType = z.infer<typeof loginSchema>;

export const verifyEmailSchema = z.object({
    token: z.string("Token is required").min(1, "Token is required"),
})

export const verifyEmailChangeSchema = z.object({
    token: z.string("Token is required").min(1, "Token is required"),
})
export const mfaOtpSchema = z.object({
    mfaToken: z.string("Token is required").min(1, "Token is required"),
})

export const mfaLoginSchema = z.object({
    mfaToken: z.string("Token is required").min(1, "Token is required"),
    code: z.string("Code is required").min(1, "Code is required"),
    method: z.enum(["totp", "email"])
})

export type MfaLoginSchemaType = z.infer<typeof mfaLoginSchema>;