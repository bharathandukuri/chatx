import type { ApiResponse } from "@/types/api";
import type { PopulatedConversation } from "@/types/chat";
import api from "../axios";

export interface CreateConversationPayload {
  name: string;
  participants: string[];
}

export type CreateGroupResponse = ApiResponse<{
  conversation: PopulatedConversation;
}>;

export type CreateDmResponse = ApiResponse<{
  conversation: PopulatedConversation;
}>;

export async function createOrGetDm(participantId: string) {
  const res = await api.post<CreateDmResponse>("/conversation/dm", {
    participantId,
  });
  return res.data;
}

export async function createGroup(payload: CreateConversationPayload) {
  const res = await api.post<CreateGroupResponse>(
    "/conversation/group/create",
    payload
  );
  return res.data;
}

export type GetMyConversationsResponse = ApiResponse<{
  conversations: PopulatedConversation[];
}>;

export async function getMyConversations() {
  const res = await api.get<GetMyConversationsResponse>("/conversation/");
  return res.data;
}

export type DeleteConversationResponse = ApiResponse;

export async function deleteConversation(conversationId: string) {
  const res = await api.delete<DeleteConversationResponse>(
    `/conversation/${conversationId}`
  );
  return res.data;
}

export type ArchiveConversationResponse = ApiResponse<{
  archived: boolean;
  conversationId: string;
}>;

export async function archiveConversation(conversationId: string) {
  const res = await api.post<ArchiveConversationResponse>(
    `/conversation/${conversationId}/archive`
  );
  return res.data;
}

export async function unarchiveConversation(conversationId: string) {
  const res = await api.post<ArchiveConversationResponse>(
    `/conversation/${conversationId}/unarchive`
  );
  return res.data;
}

export async function leaveConversation(conversationId: string) {
  const res = await api.post<ApiResponse<{ conversation: PopulatedConversation }>>(
    `/conversation/${conversationId}/leave`
  );
  return res.data;
}

export async function addParticipant(conversationId: string, participantId: string) {
  const res = await api.post<ApiResponse<{ conversation: PopulatedConversation }>>(
    `/conversation/${conversationId}/participants`,
    { participantId }
  );
  return res.data;
}

export async function removeParticipant(conversationId: string, participantId: string) {
  const res = await api.delete<ApiResponse<{ conversation: PopulatedConversation }>>(
    `/conversation/${conversationId}/participants/${participantId}`
  );
  return res.data;
}

export async function makeAdmin(conversationId: string, participantId: string) {
  const res = await api.post<ApiResponse<{ conversation: PopulatedConversation }>>(
    `/conversation/${conversationId}/admins`,
    { participantId }
  );
  return res.data;
}

export async function editConversationDetails(
  conversationId: string,
  payload: FormData
) {
  const res = await api.patch<ApiResponse<{ conversation: PopulatedConversation }>>(
    `/conversation/${conversationId}`,
    payload
  );
  return res.data;
}
