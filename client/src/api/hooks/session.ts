import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  getSessionsFn,
  revokeSessionFn,
  type GetSessionsReturnType,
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
