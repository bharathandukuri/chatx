import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./config/env.config";
import { errorHandler } from "./middlewares/errorHandler";
import { requestInfo } from "./middlewares/requestInfo";
import authRoutes from "./routes/auth.routes";
import userRoutes from "./routes/user.routes";
import sessionRoutes from "./routes/session.routes";
import path from "path";
import messageRoutes from "./routes/message.routes";
import conversationRoutes from "./routes/conversation.routes";

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(cookieParser());
app.use(cors({ origin: env.FRONTEND_URL, credentials: true }));

app.use(requestInfo);

app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok", requestInfo: req.requestInfo });
});

app.use("/auth", authRoutes);
app.use("/user", userRoutes);

app.use("/conversation", conversationRoutes);
app.use("/messages", messageRoutes);

app.use("/session", sessionRoutes);

app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

app.use(errorHandler);

export default app;
