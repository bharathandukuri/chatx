import { Router } from "express";
import {
  blockUserHandler,
  changeEmailHandler,
  changePasswordHandler,
  changeUsernameHandler,
  checkUsernameHandler,
  completeProfileHandler,
  deleteAccountHandler,
  disable2FAHandler,
  get2FAStatusHandler,
  getMeHandler,
  getUserBlocksHandler,
  getUsersHandler,
  reportUserHandler,
  setup2FAHandler,
  unblockUserHandler,
  updateProfileHandler,
  verify2FAHandler,
} from "@/controllers/user.controller";
import { authenticate } from "@/middlewares/authenticate";
import {
  checkUsernameLimiter,
  searchLimiter,
  sensitiveActionLimiter,
  twoFactorLimiter,
  uploadWriteLimiter,
  userReadLimiter,
} from "@/middlewares/rateLimiter";
import { uploadAvatar } from "@/middlewares/upload";
import { validate } from "@/middlewares/validate";
import {
  changeEmailSchema,
  changePasswordSchema,
  changeUsernameSchema,
  checkUsernameQuerySchema,
  completeProfileSchema,
  deleteAccountSchema,
  disable2FASchema,
  getUsersQuerySchema,
  reportUserSchema,
  setup2FASchema,
  updateProfileSchema,
  userIdParamSchema,
  verify2FASchema,
} from "@/schema/user.schema";

const userRoutes = Router();

userRoutes.use(authenticate);

userRoutes.get("/", searchLimiter, validate({ query: getUsersQuerySchema }), getUsersHandler);
userRoutes.get("/me", userReadLimiter, getMeHandler);
userRoutes.get(
  "/check-username",
  checkUsernameLimiter,
  validate({ query: checkUsernameQuerySchema }),
  checkUsernameHandler,
);
userRoutes.patch(
  "/profile",
  uploadWriteLimiter,
  uploadAvatar("avatar"),
  validate({ body: updateProfileSchema }),
  updateProfileHandler,
);
userRoutes.patch(
  "/complete-profile",
  uploadWriteLimiter,
  uploadAvatar("avatar"),
  validate({ body: completeProfileSchema }),
  completeProfileHandler,
);
userRoutes.get("/search", searchLimiter, validate({ query: getUsersQuerySchema }), getUsersHandler);

// Settings routes
userRoutes.patch(
  "/change-password",
  sensitiveActionLimiter,
  validate({ body: changePasswordSchema }),
  changePasswordHandler,
);
userRoutes.patch(
  "/change-email",
  sensitiveActionLimiter,
  validate({ body: changeEmailSchema }),
  changeEmailHandler,
);
userRoutes.patch(
  "/change-username",
  sensitiveActionLimiter,
  validate({ body: changeUsernameSchema }),
  changeUsernameHandler,
);
userRoutes.delete(
  "/delete-account",
  sensitiveActionLimiter,
  validate({ body: deleteAccountSchema }),
  deleteAccountHandler,
);

// 2FA routes
userRoutes.post(
  "/2fa/setup",
  twoFactorLimiter,
  validate({ body: setup2FASchema }),
  setup2FAHandler,
);
userRoutes.post(
  "/2fa/verify",
  twoFactorLimiter,
  validate({ body: verify2FASchema }),
  verify2FAHandler,
);
userRoutes.post(
  "/2fa/disable",
  twoFactorLimiter,
  validate({ body: disable2FASchema }),
  disable2FAHandler,
);
userRoutes.get("/2fa/status", userReadLimiter, get2FAStatusHandler);

// Block & safety routes
userRoutes.post(
  "/:userId/block",
  sensitiveActionLimiter,
  validate({ params: userIdParamSchema }),
  blockUserHandler,
);
userRoutes.post(
  "/:userId/unblock",
  sensitiveActionLimiter,
  validate({ params: userIdParamSchema }),
  unblockUserHandler,
);
userRoutes.post(
  "/:userId/report",
  sensitiveActionLimiter,
  validate({ params: userIdParamSchema, body: reportUserSchema }),
  reportUserHandler,
);
userRoutes.get("/blocks", userReadLimiter, getUserBlocksHandler);

export default userRoutes;
