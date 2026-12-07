import { z } from "zod";
import { ATTACHMENT_MAX_FILES } from "@/config/attachment-rules";
import {
  isSingleValidEmoji,
  MAX_REACTION_EMOJI_LENGTH,
} from "@/utils/emoji-validation";
import { parseMessageCursor } from "@/utils/message-cursor";
import { objectIdSchema } from "./common.schema";

export const conversationIdParamSchema = z.object({
  conversationId: objectIdSchema,
});

export const messageIdParamSchema = z.object({
  messageId: objectIdSchema,
});

const sha256HexSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[0-9a-f]{64}$/, "Invalid SHA-256 digest");

export const reusedAttachmentItemSchema = z.object({
  key: z.string().trim().min(1).max(200),
  hash: sha256HexSchema,
  name: z.string().trim().min(1).max(200),
  type: z.string().trim().min(1).max(200),
  size: z.coerce.number().int().min(1),
});

function parseJsonArrayInput(val: unknown): unknown {
  if (val === undefined || val === null || val === "") return undefined;
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return val;
    }
  }
  return val;
}

export const checkAttachmentsSchema = z.object({
  files: z
    .array(
      z.object({
        hash: sha256HexSchema,
        size: z.coerce.number().int().min(1),
        name: z.string().trim().min(1).max(200),
        type: z.string().trim().min(1).max(200),
      }),
    )
    .min(1)
    .max(ATTACHMENT_MAX_FILES),
});

export const sendMessageSchema = z.object({
  text: z.preprocess(
    (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
    z.string().trim().max(5000, "Message cannot exceed 5000 characters").optional(),
  ),
  replyTo: z.preprocess(
    (val) => (val === "" ? undefined : val),
    objectIdSchema.optional(),
  ),
  localId: z.preprocess(
    (val) => (val === "" ? undefined : val),
    z.string().trim().max(100, "localId is too long").optional(),
  ),
  reusedAttachments: z.preprocess(
    parseJsonArrayInput,
    z.array(reusedAttachmentItemSchema).max(ATTACHMENT_MAX_FILES).optional(),
  ),
});

export const getMessagesQuerySchema = z.object({
  cursor: z.preprocess(
    (val) => (val === "" ? undefined : val),
    z
      .string()
      .refine((val) => parseMessageCursor(val) !== null, "Invalid cursor")
      .optional(),
  ),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const getMessagesMediaQuerySchema = z.object({
  cursor: z.preprocess(
    (val) => (val === "" ? undefined : val),
    z
      .string()
      .refine((val) => parseMessageCursor(val) !== null, "Invalid cursor")
      .optional(),
  ),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  kind: z.enum(["media", "files"]).default("media"),
});

export const editMessageSchema = z.object({
  text: z
    .string("Message text is required")
    .trim()
    .min(1, "Message text is required")
    .max(5000, "Message cannot exceed 5000 characters"),
});

export const reactToMessageSchema = z.object({
  emoji: z
    .string("Emoji reaction is required")
    .min(1, "Emoji reaction is required")
    .max(MAX_REACTION_EMOJI_LENGTH, "Emoji reaction is too long")
    .refine(
      (val) => isSingleValidEmoji(val),
      "Reaction must be a single valid emoji",
    ),
});
