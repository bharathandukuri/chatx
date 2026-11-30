import { Router } from "express";
import { authenticate } from "@/middlewares/authenticate";
import { uploadAvatar } from "@/middlewares/upload";
import {
  getMeHandler,
  updateProfileHandler,
  completeProfileHandler,
  checkUsernameHandler,
  getUsersHandler,
  blockUserHandler,
  unblockUserHandler,
  getUserBlocksHandler,
  changePasswordHandler,
  changeEmailHandler,
  deleteAccountHandler,
  setup2FAHandler,
  verify2FAHandler,
  disable2FAHandler,
  get2FAStatusHandler,
  changeUsernameHandler,
} from "@/controllers/user.controller";

const userRoutes = Router();

userRoutes.use(authenticate);

userRoutes.get("/", getUsersHandler);
userRoutes.get("/me", getMeHandler);
userRoutes.get("/check-username", checkUsernameHandler);
userRoutes.patch("/profile", uploadAvatar("avatar"), updateProfileHandler);
userRoutes.patch("/complete-profile", uploadAvatar("avatar"), completeProfileHandler);
userRoutes.get("/search", getUsersHandler);

// Settings routes
userRoutes.patch("/change-password", changePasswordHandler);
userRoutes.patch("/change-email", changeEmailHandler);
userRoutes.patch("/change-username", changeUsernameHandler);
userRoutes.delete("/delete-account", deleteAccountHandler);

// 2FA routes
userRoutes.post("/2fa/setup", setup2FAHandler);
userRoutes.post("/2fa/verify", verify2FAHandler);
userRoutes.post("/2fa/disable", disable2FAHandler);
userRoutes.get("/2fa/status", get2FAStatusHandler);

// Block routes
userRoutes.post("/:userId/block", blockUserHandler);
userRoutes.post("/:userId/unblock", unblockUserHandler);
userRoutes.get("/blocks", getUserBlocksHandler);

export default userRoutes;
