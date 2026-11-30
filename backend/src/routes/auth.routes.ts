import { Router } from "express";
import {
  forgotPasswordHandler,
  loginHandler,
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

authRoutes.post("/register", validate({ body: regitserSchema }), registerHandler);
authRoutes.get(
  "/verify-email",
  validate({ query: verifyEmailSchema }),
  verifyEmailHandler,
);
authRoutes.get(
  "/resend-verification/:email",
  validate({ params: emailParamSchema }),
  resendVerificationHandler,
);

authRoutes.get(
  "/verify-email-change",
  validate({ query: verifyEmailChangeSchema }),
  verifyEmailChangeHandler,
);

authRoutes.post("/login", validate({ body: loginSchema }), loginHandler);
authRoutes.post("/logout", logoutHandler);
authRoutes.post("/refresh", refreshHandler);

authRoutes.post(
  "/forgot-password/:email",
  validate({ params: emailParamSchema }),
  forgotPasswordHandler,
);
authRoutes.post(
  "/reset-password",
  validate({ body: resetPasswordSchema }),
  resetPasswordHandler,
);

authRoutes.post(
  "/2fa/send-otp",
  validate({ body: mfaOtpSchema }),
  sendMfaOtpHandler,
);
authRoutes.post(
  "/2fa/verify-login",
  validate({ body: mfaLoginSchema }),
  verifyMfaLoginHandler,
);

export default authRoutes;
