import { Router } from "express";
import {
  registerHandler,
  verifyEmailHandler,
  resendVerificationHandler,
  loginHandler,
  logoutHandler,
  refreshHandler,
  forgotPasswordHandler,
  resetPasswordHandler,
  verifyEmailChangeHandler,
  sendMfaOtpHandler,
  verifyMfaLoginHandler,
} from "@/controllers/auth.controller";

const authRoutes = Router();

authRoutes.post("/register", registerHandler);
authRoutes.get("/verify-email", verifyEmailHandler);
authRoutes.get("/resend-verification/:email", resendVerificationHandler);

authRoutes.get("/verify-email-change", verifyEmailChangeHandler);

authRoutes.post("/login", loginHandler);
authRoutes.post("/logout", logoutHandler);
authRoutes.post("/refresh", refreshHandler);

authRoutes.post("/forgot-password/:email", forgotPasswordHandler);
authRoutes.post("/reset-password", resetPasswordHandler);

authRoutes.post("/2fa/send-otp", sendMfaOtpHandler);
authRoutes.post("/2fa/verify-login", verifyMfaLoginHandler);

export default authRoutes;
