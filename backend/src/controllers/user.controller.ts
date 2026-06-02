import { HTTP_STATUS } from "@/config/http.config";
import { asyncHandler } from "@/middlewares/asyncHandler";
import {
  updateProfileSchema,
  completeProfileSchema,
  checkUsernameQuerySchema,
  getUsersQuerySchema,
  changePasswordSchema,
  changeEmailSchema,
  setup2FASchema,
  verify2FASchema,
  disable2FASchema,
  changeUsernameSchema,
} from "@/schema/user.schema";
import { successResponse } from "@/utils/api-response";
import {
  blockUser,
  changeEmail,
  changePassword,
  checkUsername,
  deleteAccount,
  getBlockedUsers,
  getMe,
  getUsers,
  unblockUser,
  updateProfile,
  completeProfile,
  setup2FA,
  verify2FA,
  disable2FA,
  get2FAStatus,
  changeUsername,
} from "@/services/user.service";

export const updateProfileHandler = asyncHandler(async (req, res) => {
  const user = req.user!;
  const data = updateProfileSchema.parse(req.body);
  const result = await updateProfile(user._id.toString(), data, req.file);
  return successResponse(res, HTTP_STATUS.OK, "Profile updated successfully", result);
});

export const completeProfileHandler = asyncHandler(async (req, res) => {
  const user = req.user!;
  const data = completeProfileSchema.parse(req.body);
  const result = await completeProfile(user._id.toString(), data, req.file);
  return successResponse(res, HTTP_STATUS.OK, "Profile completed successfully", result);
});

export const getMeHandler = asyncHandler(async (req, res) => {
  const result = await getMe(req.user!._id.toString());
  return successResponse(res, HTTP_STATUS.OK, "User profile retrieved successfully", result);
});

export const checkUsernameHandler = asyncHandler(async (req, res) => {
  const { username } = checkUsernameQuerySchema.parse(req.query);
  const result = await checkUsername(username);
  return successResponse(res, HTTP_STATUS.OK, "Username check", result);
});

export const getUsersHandler = asyncHandler(async (req, res) => {
  const query = getUsersQuerySchema.parse(req.query);
  const result = await getUsers(query, req.user!._id.toString());
  return successResponse(res, HTTP_STATUS.OK, "Users retrieved successfully", result);
});

export const blockUserHandler = asyncHandler(async (req, res) => {
  const userId = String(req.params.userId);
  await blockUser(req.user!._id.toString(), userId);
  return successResponse(res, HTTP_STATUS.OK, "User blocked successfully");
});

export const unblockUserHandler = asyncHandler(async (req, res) => {
  const userId = String(req.params.userId);
  await unblockUser(req.user!._id.toString(), userId);
  return successResponse(res, HTTP_STATUS.OK, "User unblocked successfully");
});

export const getUserBlocksHandler = asyncHandler(async (req, res) => {
  const result = await getBlockedUsers(req.user!._id.toString());
  return successResponse(res, HTTP_STATUS.OK, "Blocked users retrieved successfully", result);
});

export const changePasswordHandler = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
  await changePassword(req.user!._id.toString(), currentPassword, newPassword);
  return successResponse(res, HTTP_STATUS.OK, "Password changed successfully");
});

export const changeUsernameHandler = asyncHandler(async (req, res) => {
  const { newUsername, currentPassword } = changeUsernameSchema.parse(req.body);
  const result = await changeUsername(req.user!._id.toString(), newUsername, currentPassword);
  return successResponse(res, HTTP_STATUS.OK, "Username updated successfully", result);
});

export const changeEmailHandler = asyncHandler(async (req, res) => {
  const { newEmail, currentPassword } = changeEmailSchema.parse(req.body);
  const result = await changeEmail(req.user!._id.toString(), newEmail, currentPassword);
  return successResponse(res, HTTP_STATUS.OK, "Verification email sent to new address", result);
});

export const deleteAccountHandler = asyncHandler(async (req, res) => {
  await deleteAccount(req.user!._id.toString());
  return successResponse(res, HTTP_STATUS.OK, "Account permanently deleted");
});

export const setup2FAHandler = asyncHandler(async (req, res) => {
  const { method } = setup2FASchema.parse(req.body);
  const result = await setup2FA(req.user!._id.toString(), method);
  return successResponse(res, HTTP_STATUS.OK, "2FA setup initiated", result);
});

export const verify2FAHandler = asyncHandler(async (req, res) => {
  const { code, method } = verify2FASchema.parse(req.body);
  await verify2FA(req.user!._id.toString(), code, method);
  return successResponse(res, HTTP_STATUS.OK, "2FA enabled successfully");
});

export const disable2FAHandler = asyncHandler(async (req, res) => {
  const { currentPassword, method } = disable2FASchema.parse(req.body);
  await disable2FA(req.user!._id.toString(), currentPassword, method);
  return successResponse(res, HTTP_STATUS.OK, "2FA disabled successfully");
});

export const get2FAStatusHandler = asyncHandler(async (req, res) => {
  const result = await get2FAStatus(req.user!._id.toString());
  return successResponse(res, HTTP_STATUS.OK, "2FA status retrieved", result);
});
