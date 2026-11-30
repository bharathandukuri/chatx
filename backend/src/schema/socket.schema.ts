import { z } from "zod";
import { objectIdSchema } from "./common.schema";

/** Validates socket event payloads that identify a target conversation. */
export const conversationSocketPayloadSchema = z.object({
  conversationId: objectIdSchema,
});

export type ConversationSocketPayload = z.infer<
  typeof conversationSocketPayloadSchema
>;
