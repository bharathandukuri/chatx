import { z } from "zod";
import {
  GROUP_DESCRIPTION_MAX_LENGTH,
  GROUP_MAX_PARTICIPANTS,
  GROUP_NAME_MAX_LENGTH,
  GROUP_NAME_MIN_LENGTH,
} from "@/config/attachment-rules";
import { objectIdSchema } from "./common.schema";

export const conversationIdParamSchema = z.object({
  conversationId: objectIdSchema,
});

export const removeParticipantParamsSchema = z.object({
  conversationId: objectIdSchema,
  participantId: objectIdSchema,
});

export const participantBodySchema = z.object({
  participantId: objectIdSchema,
});

export const createDmSchema = z.object({
  participantId: objectIdSchema,
});

export const createGroupConversationSchema = z.object({
  name: z
    .string("Group name is required")
    .trim()
    .min(
      GROUP_NAME_MIN_LENGTH,
      `Group name must be at least ${GROUP_NAME_MIN_LENGTH} characters long`,
    )
    .max(
      GROUP_NAME_MAX_LENGTH,
      `Group name cannot exceed ${GROUP_NAME_MAX_LENGTH} characters`,
    ),
  participants: z
    .array(objectIdSchema)
    .min(1, "Add at least one participant")
    .max(GROUP_MAX_PARTICIPANTS, "Too many participants")
    .refine(
      (participants) => new Set(participants).size === participants.length,
      { error: "Participants must be unique" },
    ),
});

export const editConversationDetailsSchema = z.object({
  name: z.preprocess(
    (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
    z
      .string()
      .trim()
      .min(1, "Group name cannot be empty")
      .max(
        GROUP_NAME_MAX_LENGTH,
        `Group name cannot exceed ${GROUP_NAME_MAX_LENGTH} characters`,
      )
      .optional(),
  ),
  description: z
    .string()
    .trim()
    .max(
      GROUP_DESCRIPTION_MAX_LENGTH,
      `Description cannot exceed ${GROUP_DESCRIPTION_MAX_LENGTH} characters`,
    )
    .optional(),
  removeAvatar: z.enum(["true", "false"]).optional(),
});
