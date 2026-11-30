import { Router } from "express";
import {
  addParticipantHandler,
  archiveConversationHandler,
  createConversationHandler,
  createOrGetDmHandler,
  deleteConversationHandler,
  editConversationDetailsHandler,
  getMyConversationsHandler,
  leaveConversationHandler,
  makeAdminHandler,
  removeParticipantHandler,
  unarchiveConversationHandler,
} from "@/controllers/conversation.controller";
import { authenticate } from "@/middlewares/authenticate";
import { uploadAvatar } from "@/middlewares/upload";
import { validate } from "@/middlewares/validate";
import {
  conversationIdParamSchema,
  createDmSchema,
  createGroupConversationSchema,
  editConversationDetailsSchema,
  participantBodySchema,
  removeParticipantParamsSchema,
} from "@/schema/conversation.schema";

const router = Router();

router.use(authenticate);

router.post("/dm", validate({ body: createDmSchema }), createOrGetDmHandler);
router.post(
  "/group/create",
  validate({ body: createGroupConversationSchema }),
  createConversationHandler,
);
router.get("/", getMyConversationsHandler);
router.delete(
  "/:conversationId",
  validate({ params: conversationIdParamSchema }),
  deleteConversationHandler,
);

router.post(
  "/:conversationId/archive",
  validate({ params: conversationIdParamSchema }),
  archiveConversationHandler,
);
router.post(
  "/:conversationId/unarchive",
  validate({ params: conversationIdParamSchema }),
  unarchiveConversationHandler,
);
router.post(
  "/:conversationId/leave",
  validate({ params: conversationIdParamSchema }),
  leaveConversationHandler,
);
router.post(
  "/:conversationId/participants",
  validate({ params: conversationIdParamSchema, body: participantBodySchema }),
  addParticipantHandler,
);
router.delete(
  "/:conversationId/participants/:participantId",
  validate({ params: removeParticipantParamsSchema }),
  removeParticipantHandler,
);
router.post(
  "/:conversationId/admins",
  validate({ params: conversationIdParamSchema, body: participantBodySchema }),
  makeAdminHandler,
);
router.patch(
  "/:conversationId",
  validate({ params: conversationIdParamSchema }),
  uploadAvatar("groupAvatar"),
  validate({ body: editConversationDetailsSchema }),
  editConversationDetailsHandler,
);

export default router;
