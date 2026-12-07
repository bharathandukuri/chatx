import { HTTP_STATUS } from "@/config/http.config";
import { asyncHandler } from "@/middlewares/asyncHandler";
import { successResponse } from "@/utils/api-response";
import {
  checkReusableAttachments,
  deleteMessage,
  editMessage,
  getConversationMedia,
  getMessages,
  markMessagesRead,
  reactToMessage,
  sendMessage,
  type CheckAttachmentCandidate,
  type ReusableAttachmentInput,
} from "@/services/message";

export const checkReusableAttachmentsHandler = asyncHandler(async (req, res) => {
  const sender = req.user!;
  const body = (req.validated?.body ?? req.body) as {
    files: CheckAttachmentCandidate[];
  };
  const result = await checkReusableAttachments(sender._id.toString(), body.files);
  return successResponse(
    res,
    HTTP_STATUS.OK,
    "Attachment deduplication check complete",
    result,
  );
});

export const sendMessageToConversationHandler = asyncHandler(async (req, res) => {
  const { conversationId } = (req.validated?.params ?? req.params) as { conversationId: string };
  const sender = req.user!;
  const body = (req.validated?.body ?? req.body) as {
    text?: string;
    replyTo?: string;
    localId?: string;
    reusedAttachments?: ReusableAttachmentInput[];
  };
  const text = body.text?.trim();
  const replyTo = body.replyTo;
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];

  const populatedMessage = await sendMessage({
    conversationId,
    userId: sender._id.toString(),
    text,
    replyTo,
    files,
    reusedAttachments: body.reusedAttachments,
    localId: body.localId,
  });

  return successResponse(res, HTTP_STATUS.OK, "Message sent successfully", {
    message: populatedMessage,
  });
});

export const getMessagesHandler = asyncHandler(async (req, res) => {
  const { conversationId } = (req.validated?.params ?? req.params) as { conversationId: string };
  const query = (req.validated?.query ?? req.query) as {
    cursor?: string;
    limit?: number | string;
  };
  const cursor = query.cursor;
  const limit = Number(query.limit) || 50;

  const result = await getMessages(
    conversationId,
    req.user!._id.toString(),
    cursor,
    limit,
  );

  return successResponse(res, HTTP_STATUS.OK, "Messages retrieved successfully", result);
});

export const getConversationMediaHandler = asyncHandler(async (req, res) => {
  const { conversationId } = (req.validated?.params ?? req.params) as {
    conversationId: string;
  };
  const query = (req.validated?.query ?? req.query) as {
    cursor?: string;
    limit?: number | string;
    kind?: "media" | "files";
  };
  const result = await getConversationMedia({
    conversationId,
    userId: req.user!._id.toString(),
    cursor: query.cursor,
    limit: Number(query.limit) || 20,
    kind: query.kind === "files" ? "files" : "media",
  });

  return successResponse(
    res,
    HTTP_STATUS.OK,
    "Conversation media retrieved successfully",
    result,
  );
});

export const markMessagesReadHandler = asyncHandler(async (req, res) => {
  const { conversationId } = (req.validated?.params ?? req.params) as { conversationId: string };
  const result = await markMessagesRead(conversationId, req.user!._id.toString());
  return successResponse(res, HTTP_STATUS.OK, "Messages marked as read", result);
});

export const editMessageHandler = asyncHandler(async (req, res) => {
  const { messageId } = (req.validated?.params ?? req.params) as { messageId: string };
  const body = (req.validated?.body ?? req.body) as { text?: string };
  const text = body.text?.trim() ?? "";
  const result = await editMessage(messageId, req.user!._id.toString(), text);
  return successResponse(res, HTTP_STATUS.OK, "Message edited successfully", result);
});

export const deleteMessageHandler = asyncHandler(async (req, res) => {
  const { messageId } = (req.validated?.params ?? req.params) as { messageId: string };
  const result = await deleteMessage(messageId, req.user!._id.toString());
  return successResponse(res, HTTP_STATUS.OK, "Message deleted successfully", result);
});

export const reactToMessageHandler = asyncHandler(async (req, res) => {
  const { messageId } = (req.validated?.params ?? req.params) as { messageId: string };
  const { emoji } = (req.validated?.body ?? req.body) as { emoji: string };
  const result = await reactToMessage(messageId, req.user!._id.toString(), emoji);
  return successResponse(res, HTTP_STATUS.OK, "Message reaction toggled", result);
});
