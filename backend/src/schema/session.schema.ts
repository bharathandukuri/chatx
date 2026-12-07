import { z } from "zod";
import { objectIdSchema } from "./common.schema";

export const sessionIdParamSchema = z.object({
  sessionId: objectIdSchema,
});
