import api from "@/api/axios"
import type { Session } from "@/types/user"
import type { ApiResponse } from "@/types/api"

export type GetSessionsReturnType = ApiResponse<{
  sessions: Session[]
  currentSessionId: string
}>

export const getSessionsFn = async (): Promise<GetSessionsReturnType> => {
  const response = await api.get("/session")
  return response.data
}

export type RevokeSessionReturnType = ApiResponse

export const revokeSessionFn = async (sessionId: string): Promise<RevokeSessionReturnType> => {
  const response = await api.delete(`/session/${sessionId}`)
  return response.data
}

export type RevokeOtherSessionsReturnType = ApiResponse<{
  revokedCount: number
}>

export const revokeOtherSessionsFn = async (): Promise<RevokeOtherSessionsReturnType> => {
  const response = await api.post("/session/revoke-others")
  return response.data
}
