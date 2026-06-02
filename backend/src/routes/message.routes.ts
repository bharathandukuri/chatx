import { Router } from "express";

import {
  getMessagesHandler,
  markMessagesReadHandler,
  sendMessageToConversationHandler,
  editMessageHandler,
  deleteMessageHandler,
  reactToMessageHandler,
} from "@/controllers/message.controller";

import { authenticate } from "@/middlewares/authenticate";
import { upload } from "@/middlewares/upload";

const router = Router();

router.post(
  "/:conversationId",
  authenticate,
  upload.array("attachments", 10),
  sendMessageToConversationHandler,
);
router.get("/:conversationId", authenticate, getMessagesHandler);
router.post("/:conversationId/read", authenticate, markMessagesReadHandler);

router.patch("/:messageId", authenticate, editMessageHandler);
router.delete("/:messageId", authenticate, deleteMessageHandler);
router.post("/:messageId/react", authenticate, reactToMessageHandler);

export default router;
