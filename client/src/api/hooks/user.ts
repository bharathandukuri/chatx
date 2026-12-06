import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  getMeFn,
  updateProfileFn,
  completeProfileFn,
  checkUsernameFn,
  searchUsers,
  changePassword,
  changeEmail,
  deleteAccount,
  setup2FA,
  verify2FA,
  disable2FA,
  get2FAStatus,
  changeUsername,
  blockUser,
  unblockUser,
  getBlockedUsers,
  reportUser,
  type GetMeReturnType,
  type CheckUsernameReturnType,
  type SearchUsersResponse,
  type TwoFAStatusResponse,
} from "@/api/methods/user";
import useAuth from "@/context/auth.context";
import type { AxiosError } from "axios";

export const useGetMe = () => {
  const { isAuthenticated } = useAuth();
  return useQuery<GetMeReturnType, AxiosError<GetMeReturnType>>({
    queryKey: ["me"],
    queryFn: getMeFn,
    enabled: isAuthenticated,
    retry: 1,
  });
};

export const useUpdateProfile = () => {
  const queryClient = useQueryClient();
  return useMutation<GetMeReturnType, AxiosError<GetMeReturnType>, FormData>({
    mutationFn: updateProfileFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });
};

export const useCompleteProfile = () => {
  const queryClient = useQueryClient();
  return useMutation<GetMeReturnType, AxiosError<GetMeReturnType>, FormData>({
    mutationFn: completeProfileFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });
};

export const useCheckUsername = (username: string) => {
  return useQuery<CheckUsernameReturnType, AxiosError<CheckUsernameReturnType>>(
    {
      queryKey: ["check-username", username],
      queryFn: () => checkUsernameFn(username),
      enabled: username.length >= 3,
      staleTime: 10_000,
    }
  );
};

export const useSearchUsersInfinite = (query: string) => {
  return useInfiniteQuery<SearchUsersResponse, AxiosError>({
    queryKey: ["search-users", query],
    queryFn: ({ pageParam }) =>
      searchUsers({
        search: query,
        cursor: pageParam as string | undefined,
        limit: 20,
      }),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => {
      const pagination = lastPage.data?.pagination;
      return pagination?.hasNextPage ? pagination.nextCursor : undefined;
    },
    enabled: query.trim().length >= 2,
    staleTime: 5_000,
  });
};

export const useChangePassword = () => {
  return useMutation({
    mutationFn: changePassword,
  });
};

export const useChangeEmail = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: changeEmail,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });
};

export const useDeleteAccount = () => {
  return useMutation({
    mutationFn: deleteAccount,
  });
};

export const use2FAStatus = () => {
  return useQuery<TwoFAStatusResponse, AxiosError>({
    queryKey: ["2fa-status"],
    queryFn: get2FAStatus,
  });
};

export const useSetup2FA = () => {
  return useMutation({
    mutationFn: setup2FA,
  });
};

export const useVerify2FA = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { code: string; method?: "totp" | "email" }) =>
      verify2FA(variables.code, variables.method),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["2fa-status"] });
    },
  });
};

export const useDisable2FA = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: {
      currentPassword: string;
      method?: "totp" | "email";
    }) => disable2FA(variables.currentPassword, variables.method),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["2fa-status"] });
    },
  });
};

export const useChangeUsername = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: changeUsername,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });
};

export const useGetBlockedUsers = () => {
  return useQuery({
    queryKey: ["blocked-users"],
    queryFn: getBlockedUsers,
  });
};

export const useBlockUser = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: blockUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["blocked-users"] });
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });
};

export const useUnblockUser = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: unblockUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["blocked-users"] });
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });
};

export const useReportUser = () => {
  return useMutation({
    mutationFn: ({ userId, reason }: { userId: string; reason: string }) =>
      reportUser(userId, reason),
  });
};
