import api from "@/api/axios";
import type { ApiResponse } from "@/types/api";
import type { User } from "@/types/user";

export type GetMeReturnType = {
  code: string;
  message: string;
  data: {
    user: User;
    isProfileComplete: boolean;
  };
};

export const getMeFn = async (): Promise<GetMeReturnType> => {
  const response = await api.get("/user/me");
  return response.data;
};

export const updateProfileFn = async (
  data: FormData
): Promise<GetMeReturnType> => {
  const response = await api.patch("/user/profile", data);
  return response.data;
};

export const completeProfileFn = async (
  data: FormData
): Promise<GetMeReturnType> => {
  const response = await api.patch("/user/complete-profile", data);
  return response.data;
};

export type CheckUsernameReturnType = ApiResponse<{
  available: boolean;
  reason?: string;
}>;

export const checkUsernameFn = async (
  username: string
): Promise<CheckUsernameReturnType> => {
  const response = await api.get(
    `/user/check-username?username=${encodeURIComponent(username)}`
  );
  return response.data;
};

export interface SearchUsersParams {
  search: string;
  cursor?: string;
  limit?: number;
}

export type SearchUsersResponse = ApiResponse<{
  users: User[];
  pagination: {
    nextCursor: string | null;
    hasNextPage: boolean;
    limit: number;
  };
}>;

/**
 * Search users by name or @username.
 * Prefix the query with "@" to search by username only.
 * Results exclude the currently authenticated user.
 */
export async function searchUsers(
  params: SearchUsersParams
): Promise<SearchUsersResponse> {
  const res = await api.get<SearchUsersResponse>("/user/search", {
    params: {
      search: params.search,
      cursor: params.cursor,
      limit: params.limit ?? 20,
    },
  });
  return res.data;
}

export async function blockUser(userId: string) {
  const res = await api.post<ApiResponse>(`/user/${userId}/block`);
  return res.data;
}

export async function unblockUser(userId: string) {
  const res = await api.post<ApiResponse>(`/user/${userId}/unblock`);
  return res.data;
}

export async function reportUser(userId: string, reason?: string) {
  const res = await api.post<ApiResponse>(`/user/${userId}/report`, { reason });
  return res.data;
}

export async function getBlockedUsers() {
  const res =
    await api.get<ApiResponse<{ blockedUsers: User[] }>>("/user/blocks");
  return res.data;
}

export async function changePassword(data: unknown) {
  const res = await api.patch<ApiResponse>("/user/change-password", data);
  return res.data;
}

export async function changeEmail(data: unknown) {
  const res = await api.patch<ApiResponse>("/user/change-email", data);
  return res.data;
}

export async function deleteAccount(data?: { currentPassword?: string }) {
  const res = await api.delete<ApiResponse>("/user/delete-account", { data });
  return res.data;
}

export type TwoFAStatus = {
  enabled: boolean;
  totpEnabled: boolean;
  emailEnabled: boolean;
};

export type Setup2FAResponse = ApiResponse<{
  qrDataUrl?: string;
  secret?: string;
  message?: string;
}>;

export type TwoFAStatusResponse = ApiResponse<TwoFAStatus>;

export async function setup2FA(
  method: "totp" | "email"
): Promise<Setup2FAResponse> {
  const res = await api.post<Setup2FAResponse>("/user/2fa/setup", { method });
  return res.data;
}

export async function verify2FA(
  code: string,
  method?: "totp" | "email"
): Promise<ApiResponse> {
  const res = await api.post<ApiResponse>("/user/2fa/verify", { code, method });
  return res.data;
}

export async function disable2FA(
  currentPassword: string,
  method?: "totp" | "email"
): Promise<ApiResponse> {
  const res = await api.post<ApiResponse>("/user/2fa/disable", {
    currentPassword,
    method,
  });
  return res.data;
}

export async function get2FAStatus(): Promise<TwoFAStatusResponse> {
  const res = await api.get<TwoFAStatusResponse>("/user/2fa/status");
  return res.data;
}

export async function changeUsername(data: unknown) {
  const res = await api.patch<ApiResponse>("/user/change-username", data);
  return res.data;
}
