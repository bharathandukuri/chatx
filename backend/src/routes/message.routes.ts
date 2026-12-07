import { Router } from "express";
import { ATTACHMENT_MAX_FILES } from "@/config/attachment-rules";
import {
  checkReusableAttachmentsHandler,
  deleteMessageHandler,
  editMessageHandler,
  getConversationMediaHandler,
  getMessagesHandler,
  markMessagesReadHandler,
  reactToMessageHandler,
  sendMessageToConversationHandler,
} from "@/controllers/message.controller";
import { authenticate } from "@/middlewares/authenticate";
import {
  messageActionLimiter,
  messageReadLimiter,
  messageSendLimiter,
} from "@/middlewares/rateLimiter";
import { uploadAttachments } from "@/middlewares/upload";
import { validate } from "@/middlewares/validate";
import {
  checkAttachmentsSchema,
  conversationIdParamSchema,
  editMessageSchema,
  getMessagesMediaQuerySchema,
  getMessagesQuerySchema,
  messageIdParamSchema,
  reactToMessageSchema,
  sendMessageSchema,
} from "@/schema/message.schema";

const router = Router();

router.post(
  "/attachments/check",
  authenticate,
  messageSendLimiter,
  validate({ body: checkAttachmentsSchema }),
  checkReusableAttachmentsHandler,
);

router.post(
  "/:conversationId",
  authenticate,
  messageSendLimiter,
  validate({ params: conversationIdParamSchema }),
  uploadAttachments("attachments", ATTACHMENT_MAX_FILES),
  validate({ body: sendMessageSchema }),
  sendMessageToConversationHandler,
);
router.get(
  "/:conversationId/media",
  authenticate,
  messageReadLimiter,
  validate({
    params: conversationIdParamSchema,
    query: getMessagesMediaQuerySchema,
  }),
  getConversationMediaHandler,
);
router.get(
  "/:conversationId",
  authenticate,
  messageReadLimiter,
  validate({ params: conversationIdParamSchema, query: getMessagesQuerySchema }),
  getMessagesHandler,
);
router.post(
  "/:conversationId/read",
  authenticate,
  messageActionLimiter,
  validate({ params: conversationIdParamSchema }),
  markMessagesReadHandler,
);

router.patch(
  "/:messageId",
  authenticate,
  messageActionLimiter,
  validate({ params: messageIdParamSchema, body: editMessageSchema }),
  editMessageHandler,
);
router.delete(
  "/:messageId",
  authenticate,
  messageActionLimiter,
  validate({ params: messageIdParamSchema }),
  deleteMessageHandler,
);
router.post(
  "/:messageId/react",
  authenticate,
  messageActionLimiter,
  validate({ params: messageIdParamSchema, body: reactToMessageSchema }),
  reactToMessageHandler,
);

export default router;
