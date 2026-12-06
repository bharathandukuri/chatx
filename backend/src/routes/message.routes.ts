import { Router } from "express";
import { ATTACHMENT_MAX_FILES } from "@/config/attachment-rules";
import {
  deleteMessageHandler,
  editMessageHandler,
  getConversationMediaHandler,
  getMessagesHandler,
  markMessagesReadHandler,
  reactToMessageHandler,
  sendMessageToConversationHandler,
} from "@/controllers/message.controller";
import { authenticate } from "@/middlewares/authenticate";
import { uploadAttachments } from "@/middlewares/upload";
import { validate } from "@/middlewares/validate";
import {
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
  "/:conversationId",
  authenticate,
  validate({ params: conversationIdParamSchema }),
  uploadAttachments("attachments", ATTACHMENT_MAX_FILES),
  validate({ body: sendMessageSchema }),
  sendMessageToConversationHandler,
);
router.get(
  "/:conversationId/media",
  authenticate,
  validate({
    params: conversationIdParamSchema,
    query: getMessagesMediaQuerySchema,
  }),
  getConversationMediaHandler,
);
router.get(
  "/:conversationId",
  authenticate,
  validate({ params: conversationIdParamSchema, query: getMessagesQuerySchema }),
  getMessagesHandler,
);
router.post(
  "/:conversationId/read",
  authenticate,
  validate({ params: conversationIdParamSchema }),
  markMessagesReadHandler,
);

router.patch(
  "/:messageId",
  authenticate,
  validate({ params: messageIdParamSchema, body: editMessageSchema }),
  editMessageHandler,
);
router.delete(
  "/:messageId",
  authenticate,
  validate({ params: messageIdParamSchema }),
  deleteMessageHandler,
);
router.post(
  "/:messageId/react",
  authenticate,
  validate({ params: messageIdParamSchema, body: reactToMessageSchema }),
  reactToMessageHandler,
);

export default router;
