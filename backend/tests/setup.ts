import os from "node:os";
import path from "node:path";

process.env.NODE_ENV ??= "test";
process.env.PORT ??= "5000";
process.env.FRONTEND_URL ??= "http://localhost:5173";
process.env.BASE_PATH ??= "/api";
process.env.MONGO_URI ??= "mongodb://127.0.0.1:27017/chatx-test";
process.env.JWT_ACCESS_SECRET ??= "test-access-secret";
process.env.JWT_REFRESH_SECRET ??= "test-refresh-secret";
process.env.RESEND_API_KEY ??= "re_test_123456789";
process.env.VERIFICATION_TOKEN_SECRET ??= "test-verification-secret";
process.env.UPLOAD_DIR ??= path.join(os.tmpdir(), "chatx-vitest-uploads");
process.env.CLOUDINARY_CLOUD_NAME ??= "test-cloud";
process.env.CLOUDINARY_API_KEY ??= "test-key";
process.env.CLOUDINARY_API_SECRET ??= "test-secret";
