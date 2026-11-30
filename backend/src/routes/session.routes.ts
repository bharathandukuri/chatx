import { Router } from "express";
import {
  getSessionsHandler,
  revokeOtherSessionsHandler,
  revokeSessionHandler,
} from "@/controllers/session.controller";
import { authenticate } from "@/middlewares/authenticate";
import { validate } from "@/middlewares/validate";
import { sessionIdParamSchema } from "@/schema/session.schema";

const sessionRoutes = Router();

sessionRoutes.use(authenticate);

sessionRoutes.get("/", getSessionsHandler);
sessionRoutes.post("/revoke-others", revokeOtherSessionsHandler);
sessionRoutes.delete(
  "/:sessionId",
  validate({ params: sessionIdParamSchema }),
  revokeSessionHandler,
);

export default sessionRoutes;
