import { Router } from "express";
import { authenticate } from "@/middlewares/authenticate";
import {
  getSessionsHandler,
  revokeSessionHandler,
} from "@/controllers/session.controller";

const sessionRoutes = Router();

sessionRoutes.use(authenticate);

sessionRoutes.get("/", getSessionsHandler);
sessionRoutes.delete("/:sessionId", revokeSessionHandler);

export default sessionRoutes;
