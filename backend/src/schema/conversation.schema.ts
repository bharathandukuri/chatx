import { z } from "zod";

export const createDmSchema = z.object({
  participantId: z.string("Invalid user ID"),
});

export const createGroupConversationSchema = z.object({
  name: z.string().min(3, "Group name must be at least 3 characters long"),
  participants: z
    .array(z.string("Invalid user ID"))
    .min(1, "Add at least one participant")
    .refine(
      (participants) => {
        return new Set(participants).size === participants.length;
      },
      { error: "Participants must be unique" },
    ),
});
