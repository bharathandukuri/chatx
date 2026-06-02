import { HTTP_STATUS } from "@/config/http.config";
import { asyncHandler } from "@/middlewares/asyncHandler";
import { successResponse } from "@/utils/api-response";
import {
  deleteMessage,
  editMessage,
  getMessages,
  markMessagesRead,
  reactToMessage,
  sendMessage,
} from "@/services/message.service";

export const sendMessageToConversationHandler = asyncHandler(async (req, res) => {
  const { conversationId } = req.params as { conversationId: string };
  const sender = req.user!;
  const text = (req.body.text as string | undefined)?.trim();
  const replyTo = req.body.replyTo as string | undefined;
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];

  const populatedMessage = await sendMessage({
    conversationId,
    userId: sender._id.toString(),
    text,
    replyTo,
    files,
    localId: req.body.localId,
  });

  return successResponse(res, HTTP_STATUS.OK, "Message sent successfully", populatedMessage);
});

export const getMessagesHandler = asyncHandler(async (req, res) => {
  const { conversationId } = req.params as { conversationId: string };
  const cursor = req.query.cursor as string | undefined;
  const limit = parseInt(req.query.limit as string) || 50;

  const result = await getMessages(
    conversationId,
    req.user!._id.toString(),
    cursor,
    limit,
  );

  return successResponse(res, HTTP_STATUS.OK, "Messages retrieved successfully", result);
});

export const markMessagesReadHandler = asyncHandler(async (req, res) => {
  const { conversationId } = req.params as { conversationId: string };
  const result = await markMessagesRead(conversationId, req.user!._id.toString());
  return successResponse(res, HTTP_STATUS.OK, "Messages marked as read", result);
});

export const editMessageHandler = asyncHandler(async (req, res) => {
  const { messageId } = req.params as { messageId: string };
  const text = (req.body.text as string | undefined)?.trim() ?? "";
  const result = await editMessage(messageId, req.user!._id.toString(), text);
  return successResponse(res, HTTP_STATUS.OK, "Message edited successfully", result);
});

export const deleteMessageHandler = asyncHandler(async (req, res) => {
  const { messageId } = req.params as { messageId: string };
  const result = await deleteMessage(messageId, req.user!._id.toString());
  return successResponse(res, HTTP_STATUS.OK, "Message deleted successfully", result);
});

export const reactToMessageHandler = asyncHandler(async (req, res) => {
  const { messageId } = req.params as { messageId: string };
  const { emoji } = req.body as { emoji: string };
  const result = await reactToMessage(messageId, req.user!._id.toString(), emoji);
  return successResponse(res, HTTP_STATUS.OK, "Message reaction toggled", result);
});
