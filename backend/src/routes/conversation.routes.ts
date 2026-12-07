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
import {
  conversationReadLimiter,
  conversationWriteLimiter,
} from "@/middlewares/rateLimiter";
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

router.post("/dm", conversationWriteLimiter, validate({ body: createDmSchema }), createOrGetDmHandler);
router.post(
  "/group/create",
  conversationWriteLimiter,
  validate({ body: createGroupConversationSchema }),
  createConversationHandler,
);
router.get("/", conversationReadLimiter, getMyConversationsHandler);
router.delete(
  "/:conversationId",
  conversationWriteLimiter,
  validate({ params: conversationIdParamSchema }),
  deleteConversationHandler,
);

router.post(
  "/:conversationId/archive",
  conversationWriteLimiter,
  validate({ params: conversationIdParamSchema }),
  archiveConversationHandler,
);
router.post(
  "/:conversationId/unarchive",
  conversationWriteLimiter,
  validate({ params: conversationIdParamSchema }),
  unarchiveConversationHandler,
);
router.post(
  "/:conversationId/leave",
  conversationWriteLimiter,
  validate({ params: conversationIdParamSchema }),
  leaveConversationHandler,
);
router.post(
  "/:conversationId/participants",
  conversationWriteLimiter,
  validate({ params: conversationIdParamSchema, body: participantBodySchema }),
  addParticipantHandler,
);
router.delete(
  "/:conversationId/participants/:participantId",
  conversationWriteLimiter,
  validate({ params: removeParticipantParamsSchema }),
  removeParticipantHandler,
);
router.post(
  "/:conversationId/admins",
  conversationWriteLimiter,
  validate({ params: conversationIdParamSchema, body: participantBodySchema }),
  makeAdminHandler,
);
router.patch(
  "/:conversationId",
  conversationWriteLimiter,
  validate({ params: conversationIdParamSchema }),
  uploadAvatar("groupAvatar"),
  validate({ body: editConversationDetailsSchema }),
  editConversationDetailsHandler,
);

export default router;
