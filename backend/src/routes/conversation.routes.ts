import { Router } from "express";
import {
  createConversationHandler,
  createOrGetDmHandler,
  deleteConversationHandler,
  getMyConversationsHandler,
  archiveConversationHandler,
  unarchiveConversationHandler,
  leaveConversationHandler,
  addParticipantHandler,
  removeParticipantHandler,
  makeAdminHandler,
  editConversationDetailsHandler,
} from "@/controllers/conversation.controller";
import { authenticate } from "@/middlewares/authenticate";
import { uploadAvatar } from "@/middlewares/upload";

const router = Router();

router.use(authenticate);

router.post("/dm", createOrGetDmHandler);
router.post("/group/create", createConversationHandler);
router.get("/", getMyConversationsHandler);
router.delete("/:conversationId", deleteConversationHandler);

router.post("/:conversationId/archive", archiveConversationHandler);
router.post("/:conversationId/unarchive", unarchiveConversationHandler);
router.post("/:conversationId/leave", leaveConversationHandler);
router.post("/:conversationId/participants", addParticipantHandler);
router.delete(
  "/:conversationId/participants/:participantId",
  removeParticipantHandler,
);
router.post("/:conversationId/admins", makeAdminHandler);
router.patch(
  "/:conversationId",
  uploadAvatar("groupAvatar"),
  editConversationDetailsHandler,
);

export default router;
