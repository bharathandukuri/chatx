import express, { Router } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { env } from "./config/env.config";
import { errorHandler } from "./middlewares/errorHandler";
import { requestInfo } from "./middlewares/requestInfo";
import authRoutes from "./routes/auth.routes";
import userRoutes from "./routes/user.routes";
import sessionRoutes from "./routes/session.routes";
import messageRoutes from "./routes/message.routes";
import conversationRoutes from "./routes/conversation.routes";
import uploadRoutes from "./routes/upload.routes";

const app = express();
app.set("trust proxy", 1);
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

app.use(cookieParser());
app.use(cors({ origin: env.FRONTEND_URL, credentials: true }));

app.use(requestInfo);

const apiRouter = Router();
apiRouter.get("/health", (req, res) => {
  res.status(200).json({ status: "ok", requestInfo: req.requestInfo });
});
apiRouter.use("/auth", authRoutes);
apiRouter.use("/user", userRoutes);
apiRouter.use("/conversation", conversationRoutes);
apiRouter.use("/messages", messageRoutes);
apiRouter.use("/session", sessionRoutes);
apiRouter.use("/uploads", uploadRoutes);

const normalizedBasePath = env.BASE_PATH.replace(/\/+$/, "");
if (normalizedBasePath && normalizedBasePath !== "/") {
  app.use(normalizedBasePath, apiRouter);
}
app.use(apiRouter);

app.use(errorHandler);

export default app;
