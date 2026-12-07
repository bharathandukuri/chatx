import { Router } from "express";
import {
  forgotPasswordHandler,
  loginHandler,
  logoutAllHandler,
  logoutHandler,
  refreshHandler,
  registerHandler,
  resendVerificationHandler,
  resetPasswordHandler,
  sendMfaOtpHandler,
  verifyEmailChangeHandler,
  verifyEmailHandler,
  verifyMfaLoginHandler,
} from "@/controllers/auth.controller";
import { authenticate } from "@/middlewares/authenticate";
import {
  forgotPasswordLimiter,
  loginLimiter,
  refreshLimiter,
  registerLimiter,
  resendVerificationLimiter,
  resetPasswordLimiter,
  twoFactorLimiter,
} from "@/middlewares/rateLimiter";
import { validate } from "@/middlewares/validate";
import {
  emailParamSchema,
  loginSchema,
  mfaLoginSchema,
  mfaOtpSchema,
  regitserSchema,
  resetPasswordSchema,
  verifyEmailChangeSchema,
  verifyEmailSchema,
} from "@/schema/auth.schema";

const authRoutes = Router();

authRoutes.post(
  "/register",
  registerLimiter,
  validate({ body: regitserSchema }),
  registerHandler,
);
authRoutes.get(
  "/verify-email",
  refreshLimiter,
  validate({ query: verifyEmailSchema }),
  verifyEmailHandler,
);
authRoutes.get(
  "/resend-verification/:email",
  resendVerificationLimiter,
  validate({ params: emailParamSchema }),
  resendVerificationHandler,
);

authRoutes.get(
  "/verify-email-change",
  refreshLimiter,
  validate({ query: verifyEmailChangeSchema }),
  verifyEmailChangeHandler,
);

authRoutes.post(
  "/login",
  loginLimiter,
  validate({ body: loginSchema }),
  loginHandler,
);
authRoutes.post("/logout", refreshLimiter, logoutHandler);
authRoutes.post("/logout-all", authenticate, refreshLimiter, logoutAllHandler);
authRoutes.post("/refresh", refreshLimiter, refreshHandler);

authRoutes.post(
  "/forgot-password/:email",
  forgotPasswordLimiter,
  validate({ params: emailParamSchema }),
  forgotPasswordHandler,
);
authRoutes.post(
  "/reset-password",
  resetPasswordLimiter,
  validate({ body: resetPasswordSchema }),
  resetPasswordHandler,
);

authRoutes.post(
  "/2fa/send-otp",
  twoFactorLimiter,
  validate({ body: mfaOtpSchema }),
  sendMfaOtpHandler,
);
authRoutes.post(
  "/2fa/verify-login",
  twoFactorLimiter,
  validate({ body: mfaLoginSchema }),
  verifyMfaLoginHandler,
);

export default authRoutes;
