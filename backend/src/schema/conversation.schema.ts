import { z } from "zod";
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
    .min(3, "Group name must be at least 3 characters long")
    .max(100, "Group name cannot exceed 100 characters"),
  participants: z
    .array(objectIdSchema)
    .min(1, "Add at least one participant")
    .max(100, "Too many participants")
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
      .max(100, "Group name cannot exceed 100 characters")
      .optional(),
  ),
  description: z
    .string()
    .trim()
    .max(500, "Description cannot exceed 500 characters")
    .optional(),
  removeAvatar: z.enum(["true", "false"]).optional(),
});
