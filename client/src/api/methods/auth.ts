import type {
  LoginSchemaType,
  RegisterSchemaType,
  ForgotPasswordSchemaType,
  ResetPasswordSchemaType,
} from "@/schema/auth.schema";
import api from "@/api/axios";
import type { ApiResponse } from "@/types/api";
import type { User } from "@/types/user";

export type LoginFnReturnType = ApiResponse<{
  mfaRequired: boolean;
  mfaToken: string;
  allowedMethods: ("totp" | "email")[];
  accessToken: string;
}>;
export const loginFn = async (payload: LoginSchemaType) => {
  const res = await api.post<LoginFnReturnType>("/auth/login", payload);
  return res.data;
};

export type RegisterFnReturnType = ApiResponse;
export const registerFn = async (
  payload: Omit<RegisterSchemaType, "confirmPassword">
) => {
  const res = await api.post<RegisterFnReturnType>("/auth/register", payload);
  return res.data;
};

export type LogoutFnReturnType = ApiResponse;
export const logoutFn = async () => {
  const res = await api.post<LogoutFnReturnType>("/auth/logout");
  return res.data;
};

export const logoutAllFn = async () => {
  const res = await api.post<LogoutFnReturnType>("/auth/logout-all");
  return res.data;
};

export type RefreshFnReturnType = ApiResponse<{ accessToken: string }>;
export const refreshFn = async () => {
  const res = await api.post<RefreshFnReturnType>(
    "/auth/refresh",
    {},
    {
      withCredentials: true,
    }
  );
  return res.data;
};

export type VerifyEmailFnReturnType = ApiResponse<{
  alreadyVerified?: boolean;
}>;
export const verifyEmailFn = async (token: string) => {
  const res = await api.get<VerifyEmailFnReturnType>("/auth/verify-email", {
    params: { token },
  });
  return res.data;
};

export type ResendVerificationFnReturnType = ApiResponse;
export const resendVerificationFn = async (email: string) => {
  const res = await api.get<ResendVerificationFnReturnType>(
    `/auth/resend-verification/${encodeURIComponent(email)}`
  );
  return res.data;
};

export type ForgotPasswordFnReturnType = ApiResponse;
export const forgotPasswordFn = async (payload: ForgotPasswordSchemaType) => {
  const res = await api.post<ForgotPasswordFnReturnType>(
    `/auth/forgot-password/${encodeURIComponent(payload.email.trim())}`
  );
  return res.data;
};

export type ResetPasswordFnReturnType = ApiResponse;
export const resetPasswordFn = async (
  payload: Omit<ResetPasswordSchemaType, "confirmPassword">
) => {
  const res = await api.post<ResetPasswordFnReturnType>(
    "/auth/reset-password",
    payload
  );
  return res.data;
};

export type VerifyEmailChangeFnReturnType = ApiResponse;
export const verifyEmailChangeFn = async (token: string) => {
  const res = await api.get<VerifyEmailChangeFnReturnType>(
    "/auth/verify-email-change",
    {
      params: { token },
    }
  );
  return res.data;
};

export type SendMfaOtpFnReturnType = ApiResponse;
export const sendMfaOtpFn = async (mfaToken: string) => {
  const res = await api.post<SendMfaOtpFnReturnType>("/auth/2fa/send-otp", {
    mfaToken,
  });
  return res.data;
};

export type VerifyMfaLoginFnReturnType = ApiResponse<{
  accessToken: string;
  user: User;
}>;
export const verifyMfaLoginFn = async (payload: {
  mfaToken: string;
  code: string;
  method: "totp" | "email";
}) => {
  const res = await api.post<VerifyMfaLoginFnReturnType>(
    "/auth/2fa/verify-login",
    payload
  );
  return res.data;
};
