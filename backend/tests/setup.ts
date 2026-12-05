import os from "node:os";
import path from "node:path";

process.env.NODE_ENV ??= "test";
process.env.PORT ??= "5000";
process.env.FRONTEND_URL ??= "http://localhost:5173";
process.env.BASE_PATH ??= "/api";
process.env.MONGO_URI ??= "mongodb://127.0.0.1:27017/chatx-test";
process.env.JWT_ACCESS_SECRET ??= "test-access-secret";
process.env.JWT_REFRESH_SECRET ??= "test-refresh-secret";
process.env.EMAIL_FROM ??= "ChatX <no-reply@chatx-test.local>";
process.env.VERIFICATION_TOKEN_SECRET ??= "test-verification-secret";
process.env.UPLOAD_DIR ??= path.join(os.tmpdir(), "chatx-vitest-uploads");

export function assertTestDatabaseUri(mongoUri: string): string {
  let dbName = "";
  try {
    dbName = new URL(mongoUri).pathname.replace(/^\/+/, "");
  } catch {
    throw new Error(`Invalid MONGO_URI for test run: "${mongoUri}"`);
  }

  if (!dbName || !dbName.endsWith("-test")) {
    throw new Error(
      `Refusing to run test suite against non-test MongoDB database "${dbName || "(empty)"}". Database name must end with "-test".`,
    );
  }

  return dbName;
}

assertTestDatabaseUri(process.env.MONGO_URI);
