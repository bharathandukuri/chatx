import {asyncHandler} from "@/middlewares/asyncHandler";
import {createDmSchema, createGroupConversationSchema,} from "@/schema/conversation.schema";
import {successResponse} from "@/utils/api-response";
import {HTTP_STATUS} from "@/config/http.config";
import {
    addParticipant,
    archiveConversation,
    createGroup,
    createOrGetDm,
    deleteConversation,
    editConversationDetails,
    getMyConversations,
    leaveConversation,
    makeAdmin,
    removeParticipant,
    unarchiveConversation,
} from "@/services/conversation.service";

export const createOrGetDmHandler = asyncHandler(async (req, res) => {
    const user = req.user!;
    const {participantId} = req.validated?.body ?? createDmSchema.parse(req.body);
    const result = await createOrGetDm(user._id.toString(), participantId);
    return successResponse(res, HTTP_STATUS.OK, "Direct message conversation ready", result);
});

export const createConversationHandler = asyncHandler(async (req, res) => {
    const user = req.user!;
    const {name, participants} = req.validated?.body ?? createGroupConversationSchema.parse(req.body);
    const result = await createGroup(user._id.toString(), {name, participants});
    return successResponse(res, HTTP_STATUS.CREATED, "Group conversation created successfully", result);
});

export const deleteConversationHandler = asyncHandler(async (req, res) => {
    const user = req.user!;
    const {conversationId} = (req.validated?.params ?? req.params) as { conversationId: string };
    const result = await deleteConversation(user._id.toString(), conversationId);
    return successResponse(res, HTTP_STATUS.OK, "Conversation deleted successfully", result);
});

export const getMyConversationsHandler = asyncHandler(async (req, res) => {
    const user = req.user!;
    const result = await getMyConversations(user._id.toString());
    return successResponse(res, HTTP_STATUS.OK, "Conversations retrieved successfully", result);
});

export const archiveConversationHandler = asyncHandler(async (req, res) => {
    const user = req.user!;
    const {conversationId} = (req.validated?.params ?? req.params) as { conversationId: string };
    const result = await archiveConversation(conversationId, user._id.toString());
    return successResponse(res, HTTP_STATUS.OK, "Conversation archived successfully", result);
});

export const unarchiveConversationHandler = asyncHandler(async (req, res) => {
    const user = req.user!;
    const {conversationId} = (req.validated?.params ?? req.params) as { conversationId: string };
    const result = await unarchiveConversation(conversationId, user._id.toString());
    return successResponse(res, HTTP_STATUS.OK, "Conversation unarchived successfully", result);
});

export const leaveConversationHandler = asyncHandler(async (req, res) => {
    const user = req.user!;
    const {conversationId} = (req.validated?.params ?? req.params) as { conversationId: string };
    const result = await leaveConversation(conversationId, user._id.toString());

    if ("deleted" in result) {
        return successResponse(res, HTTP_STATUS.OK, "Group left and deleted because you were the last member");
    }

    return successResponse(res, HTTP_STATUS.OK, "Left conversation successfully", result);
});

export const addParticipantHandler = asyncHandler(async (req, res) => {
    const user = req.user!;
    const {conversationId} = (req.validated?.params ?? req.params) as { conversationId: string };
    const {participantId} = (req.validated?.body ?? req.body) as { participantId: string };
    const result = await addParticipant(conversationId, user._id.toString(), participantId);
    return successResponse(res, HTTP_STATUS.OK, "Participant added successfully", result);
});

export const removeParticipantHandler = asyncHandler(async (req, res) => {
    const user = req.user!;
    const {conversationId, participantId} = (req.validated?.params ?? req.params) as {
        conversationId: string;
        participantId: string;
    };
    const result = await removeParticipant(conversationId, user._id.toString(), participantId);
    return successResponse(res, HTTP_STATUS.OK, "Participant removed successfully", result);
});

export const makeAdminHandler = asyncHandler(async (req, res) => {
    const user = req.user!;
    const {conversationId} = (req.validated?.params ?? req.params) as { conversationId: string };
    const {participantId} = (req.validated?.body ?? req.body) as { participantId: string };
    const result = await makeAdmin(conversationId, user._id.toString(), participantId);
    return successResponse(res, HTTP_STATUS.OK, "Participant promoted to admin successfully", result);
});

export const editConversationDetailsHandler = asyncHandler(async (req, res) => {
    const user = req.user!;
    const {conversationId} = (req.validated?.params ?? req.params) as { conversationId: string };
    const {name, description, removeAvatar} = (req.validated?.body ?? req.body) as {
        name?: string;
        description?: string;
        removeAvatar?: string;
    };
    const result = await editConversationDetails(
        conversationId,
        user._id.toString(),
        {name, description, removeAvatar},
        req.file,
    );
    return successResponse(res, HTTP_STATUS.OK, "Group details updated successfully", result);
});
