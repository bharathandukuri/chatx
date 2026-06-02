import { useMutation, useQuery } from "@tanstack/react-query"
import {
  loginFn,
  registerFn,
  logoutFn,
  refreshFn,
  verifyEmailFn,
  resendVerificationFn,
  forgotPasswordFn,
  resetPasswordFn,
  verifyEmailChangeFn,
  sendMfaOtpFn,
  verifyMfaLoginFn,
  type LoginFnReturnType,
  type RegisterFnReturnType,
  type LogoutFnReturnType,
  type RefreshFnReturnType,
  type VerifyEmailFnReturnType,
  type ResendVerificationFnReturnType,
  type ForgotPasswordFnReturnType,
  type ResetPasswordFnReturnType,
  type VerifyEmailChangeFnReturnType,
  type SendMfaOtpFnReturnType,
  type VerifyMfaLoginFnReturnType,
} from "@/api/methods/auth"
import type { AxiosError } from "axios"
import type {
  LoginSchemaType,
  RegisterSchemaType,
  ForgotPasswordSchemaType,
  ResetPasswordSchemaType,
} from "@/schema/auth.schema"

export const useLogin = () => {
  return useMutation<
    LoginFnReturnType,
    AxiosError<LoginFnReturnType>,
    LoginSchemaType
  >({
    mutationFn: loginFn,
  })
}

export const useRegister = () => {
  return useMutation<
    RegisterFnReturnType,
    AxiosError<RegisterFnReturnType>,
    Omit<RegisterSchemaType, "confirmPassword">
  >({
    mutationFn: registerFn,
  })
}

export const useLogout = () => {
  return useMutation<LogoutFnReturnType, AxiosError<LogoutFnReturnType>, void>({
    mutationFn: logoutFn,
  })
}

export const useRefresh = () => {
  return useQuery<RefreshFnReturnType, AxiosError<RefreshFnReturnType>>({
    queryKey: ["refresh"],
    queryFn: refreshFn,
    retry: false,
  })
}

export const useVerifyEmail = (token: string) => {
  return useQuery<VerifyEmailFnReturnType, AxiosError<VerifyEmailFnReturnType>>(
    {
      queryKey: ["verify-email", token],
      queryFn: () => verifyEmailFn(token),
      enabled: !!token,
      retry: false,
    }
  )
}

export const useResendVerification = () => {
  return useMutation<
    ResendVerificationFnReturnType,
    AxiosError<ResendVerificationFnReturnType>,
    string
  >({
    mutationFn: resendVerificationFn,
  })
}

export const useForgotPassword = () => {
  return useMutation<
    ForgotPasswordFnReturnType,
    AxiosError<ForgotPasswordFnReturnType>,
    ForgotPasswordSchemaType
  >({
    mutationFn: forgotPasswordFn,
  })
}

export const useResetPassword = () => {
  return useMutation<
    ResetPasswordFnReturnType,
    AxiosError<ResetPasswordFnReturnType>,
    Omit<ResetPasswordSchemaType, "confirmPassword">
  >({
    mutationFn: resetPasswordFn,
  })
}

export const useVerifyEmailChange = (token: string) => {
  return useQuery<VerifyEmailChangeFnReturnType, AxiosError<VerifyEmailChangeFnReturnType>>(
    {
      queryKey: ["verify-email-change", token],
      queryFn: () => verifyEmailChangeFn(token),
      enabled: !!token,
      retry: false,
    }
  )
}

export const useSendMfaOtp = () => {
  return useMutation<SendMfaOtpFnReturnType, AxiosError<SendMfaOtpFnReturnType>, string>({
    mutationFn: sendMfaOtpFn,
  })
}

export const useVerifyMfaLogin = () => {
  return useMutation<
    VerifyMfaLoginFnReturnType,
    AxiosError<VerifyMfaLoginFnReturnType>,
    { mfaToken: string; code: string; method: "totp" | "email" }
  >({
    mutationFn: verifyMfaLoginFn,
  })
}
