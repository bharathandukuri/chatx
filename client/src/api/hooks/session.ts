import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  getSessionsFn,
  revokeOtherSessionsFn,
  revokeSessionFn,
  type GetSessionsReturnType,
  type RevokeOtherSessionsReturnType,
  type RevokeSessionReturnType,
} from "@/api/methods/session"
import type { AxiosError } from "axios"

export const SESSIONS_QUERY_KEY = ["sessions"] as const

export const useGetSessions = () => {
  return useQuery<GetSessionsReturnType, AxiosError<GetSessionsReturnType>>({
    queryKey: SESSIONS_QUERY_KEY,
    queryFn: getSessionsFn,
  })
}

export const useRevokeSession = () => {
  const queryClient = useQueryClient()

  return useMutation<RevokeSessionReturnType, AxiosError<RevokeSessionReturnType>, string>({
    mutationFn: revokeSessionFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SESSIONS_QUERY_KEY })
    },
  })
}

export const useRevokeOtherSessions = () => {
  const queryClient = useQueryClient()

  return useMutation<
    RevokeOtherSessionsReturnType,
    AxiosError<RevokeOtherSessionsReturnType>,
    void
  >({
    mutationFn: revokeOtherSessionsFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SESSIONS_QUERY_KEY })
    },
  })
}
