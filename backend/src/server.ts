import "dotenv/config";
import http from "http";
import app from "@/app";
import { env } from "@/config/env.config";
import connectDB from "./config/database.config";
import { storage } from "@/storage";
import { initSocket } from "@/socket";

async function startServer() {
  storage.ensureDirectories();
  await connectDB();

  const httpServer = http.createServer(app);

  initSocket(httpServer);

  httpServer.listen(env.PORT, () => {
    console.log(`Server is running on port ${env.PORT}`);
  });
}

startServer().then();

