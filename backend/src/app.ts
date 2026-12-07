import express, { Router } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import mongoose from "mongoose";
import { env } from "./config/env.config";
import { pingRedis } from "./config/redis.config";
import { errorHandler } from "./middlewares/errorHandler";
import { globalApiLimiter } from "./middlewares/rateLimiter";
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

const normalizedBasePath = env.BASE_PATH.replace(/\/+$/, "") || "/api";

app.get("/health", async (req, res) => {
  const mongoState = mongoose.connection.readyState === 1 ? "up" : "down";
  const redisState = await pingRedis();
  const isProdHealthy =
    env.NODE_ENV !== "production" ||
    (mongoState === "up" && redisState !== "down");

  res.status(isProdHealthy ? 200 : 503).json({
    status: isProdHealthy ? "ok" : "degraded",
    services: {
      mongodb: mongoState,
      redis: redisState,
    },
    requestInfo: req.requestInfo,
  });
});

app.use("/uploads", uploadRoutes);

const apiRouter = Router();
apiRouter.use((_req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  next();
});
apiRouter.use(globalApiLimiter);
apiRouter.use("/auth", authRoutes);
apiRouter.use("/user", userRoutes);
apiRouter.use("/conversation", conversationRoutes);
apiRouter.use("/messages", messageRoutes);
apiRouter.use("/session", sessionRoutes);

app.use(normalizedBasePath, apiRouter);

app.use(errorHandler);

export default app;
