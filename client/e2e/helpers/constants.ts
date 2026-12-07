export const BACKEND_PORT = Number(process.env.PW_BACKEND_PORT || 8150);
export const CLIENT_PORT = Number(process.env.PW_CLIENT_PORT || 5250);
export const BASE_URL =
  process.env.PW_BASE_URL || `http://127.0.0.1:${CLIENT_PORT}`;
export const BACKEND_URL =
  process.env.PW_BACKEND_URL || `http://127.0.0.1:${BACKEND_PORT}`;
export const MONGO_URI =
  process.env.PW_MONGO_URI ||
  "mongodb://127.0.0.1:27017/chatx-playwright-test";
export const MAILPIT_API =
  process.env.PW_MAILPIT_API || "http://127.0.0.1:8025/api/v1";
export const DEMO_PASSWORD = "DemoPass123!";
