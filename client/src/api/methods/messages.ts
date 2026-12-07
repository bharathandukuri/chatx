import api from "../axios";
import { type AxiosProgressEvent } from "axios";
import type { ApiResponse } from "@/types/api";
import type { PopulatedMessage, PublicUser } from "@/types/chat";
import type { FileDetails } from "@/types/file-details";

export interface CheckAttachmentCandidate {
  hash: string;
  size: number;
  name: string;
  type: string;
}

export interface ReusableAttachmentMatch {
  index: number;
  reusable: boolean;
  key?: string;
  url?: string;
  hash?: string;
  type?: string;
  name?: string;
  size?: number;
}

export interface ReusableAttachmentPayload {
  key: string;
  hash: string;
  name: string;
  type: string;
  size: number;
}

export async function checkReusableAttachments(
  files: CheckAttachmentCandidate[],
  signal?: AbortSignal
) {
  const res = await api.post<ApiResponse<{ matches: ReusableAttachmentMatch[] }>>(
    "/messages/attachments/check",
    { files },
    { signal }
  );
  return res.data;
}

export interface SendMessagePayload {
  text?: string;
  replyTo?: string;
  files?: File[];
  reusedAttachments?: ReusableAttachmentPayload[];
  localId?: string;
}

export type SendMessageResponse = ApiResponse<{ message: PopulatedMessage }>;

export async function sendMessage(
  conversationId: string,
  payload: SendMessagePayload,
  signal?: AbortSignal,
  onUploadProgress?: (progressEvent: AxiosProgressEvent) => void
) {
  const formData = new FormData();
  if (payload.text) formData.append("text", payload.text);
  if (payload.replyTo) formData.append("replyTo", payload.replyTo);
  if (payload.localId) formData.append("localId", payload.localId);
  if (payload.reusedAttachments?.length) {
    formData.append(
      "reusedAttachments",
      JSON.stringify(payload.reusedAttachments)
    );
  }

  payload.files?.forEach((file) => formData.append("attachments", file));

  const res = await api.post<SendMessageResponse>(
    `/messages/${conversationId}`,
    formData,
    {
      signal,
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: onUploadProgress,
    }
  );
  return res.data;
}

export interface GetMessagesData {
  messages: PopulatedMessage[];
  nextCursor: string | null;
}

export type GetMessagesResponse = ApiResponse<GetMessagesData>;

export async function getMessages(
  conversationId: string,
  cursor?: string,
  limit: number = 50
) {
  const res = await api.get<GetMessagesResponse>(
    `/messages/${conversationId}`,
    {
      params: { cursor, limit },
    }
  );
  return res.data;
}

export async function markMessagesRead(conversationId: string) {
  const res = await api.post<ApiResponse<{ modifiedCount: number }>>(
    `/messages/${conversationId}/read`
  );
  return res.data;
}

export async function editMessage(messageId: string, text: string) {
  const res = await api.patch<ApiResponse<{ message: PopulatedMessage }>>(
    `/messages/${messageId}`,
    { text }
  );
  return res.data;
}

export async function deleteMessage(messageId: string) {
  const res = await api.delete<ApiResponse<{ message: PopulatedMessage }>>(
    `/messages/${messageId}`
  );
  return res.data;
}

export async function reactToMessage(messageId: string, emoji: string) {
  const res = await api.post<ApiResponse<{ message: PopulatedMessage }>>(
    `/messages/${messageId}/react`,
    { emoji }
  );
  return res.data;
}

export type ConversationMediaKind = "media" | "files";

export interface ConversationMediaItem {
  mediaId: string;
  messageId: string;
  attachmentIndex: number;
  file: FileDetails;
  sender: PublicUser | null;
  createdAt: string;
}

export interface GetConversationMediaData {
  items: ConversationMediaItem[];
  totalCount: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export type GetConversationMediaResponse = ApiResponse<GetConversationMediaData>;

export async function getConversationMedia(
  conversationId: string,
  params: {
    kind?: ConversationMediaKind;
    cursor?: string;
    limit?: number;
  } = {}
) {
  const res = await api.get<GetConversationMediaResponse>(
    `/messages/${conversationId}/media`,
    { params }
  );
  return res.data;
}
