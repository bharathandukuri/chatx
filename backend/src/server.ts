import "dotenv/config";
import http from "http";
import mongoose from "mongoose";
import app from "@/app";
import { verifySharedAttachmentRules } from "@/config/attachment-rules";
import { env } from "@/config/env.config";
import {
  attachSocketRedisAdapter,
  connectRedis,
  disconnectRedis,
} from "@/config/redis.config";
import {
  clearAllPresenceTimers,
  resetAllPresence,
} from "@/services/presence.service";
import { initSocket } from "@/socket";
import { storage } from "@/storage";
import { verifyEmailTransport } from "@/utils/email";
import connectDB from "./config/database.config";

async function startServer() {
  verifySharedAttachmentRules();
  storage.ensureDirectories();
  await connectDB();
  await connectRedis();
  await resetAllPresence();

  const httpServer = http.createServer(app);
  const io = initSocket(httpServer);
  await attachSocketRedisAdapter(io);

  let shuttingDown = false;
  async function shutdown(signal: string) {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}, shutting down gracefully...`);

    const forceTimer = setTimeout(() => {
      console.error("Graceful shutdown timed out; forcing exit.");
      process.exit(1);
    }, 10_000);
    forceTimer.unref();

    try {
      clearAllPresenceTimers();
      await new Promise<void>((resolve) => {
        io.close(() => resolve());
      });
      await resetAllPresence();
      await disconnectRedis();
      await mongoose.connection.close();
      clearTimeout(forceTimer);
      process.exit(0);
    } catch (err) {
      console.error("Error during shutdown:", err);
      process.exit(1);
    }
  }

  process.once("SIGTERM", () => void shutdown("SIGTERM"));
  process.once("SIGINT", () => void shutdown("SIGINT"));

  httpServer.listen(env.PORT, () => {
    console.log(`Server is running on port ${env.PORT}`);
    void verifyEmailTransport();
  });
}

startServer().then();
