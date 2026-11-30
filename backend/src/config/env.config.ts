import { validateTime } from "@/utils/date-time";
import { getEnv } from "@/utils/get-env";

export const env = {
  PORT: getEnv("PORT", "5000"),
  NODE_ENV: getEnv("NODE_ENV", "development"),
  FRONTEND_URL: getEnv("FRONTEND_URL", "http://localhost:5173"),
  BASE_PATH: getEnv("BASE_PATH", "/api"),

  MONGO_URI: getEnv("MONGO_URI"),

  JWT: {
    ACCESS_TOKEN_SECRET: getEnv("JWT_ACCESS_SECRET"),
    REFRESH_TOKEN_SECRET: getEnv("JWT_REFRESH_SECRET"),
    ACCESS_TOKEN_EXPIRES_IN: validateTime(
      getEnv("JWT_ACCESS_EXPIRES_IN", "1h"),
    ),
    REFRESH_TOKEN_EXPIRES_IN: validateTime(
      getEnv("JWT_REFRESH_EXPIRES_IN", "7d"),
    ),
  },

  RESEND_API_KEY: getEnv("RESEND_API_KEY"),

  VERIFICATION_TOKEN_SECRET: getEnv("VERIFICATION_TOKEN_SECRET"),
  VERIFICATION_TOKEN_EXPIRES_IN: validateTime(
    getEnv("VERIFICATION_TOKEN_EXPIRES_IN", "1h"),
  ),

  MAX_FILE_SIZE_MB: getEnv("MAX_FILE_SIZE_MB", "25"),
  UPLOAD_DIR: getEnv("UPLOAD_DIR", "./uploads"),

  CLOUDINARY: {
    CLOUD_NAME: getEnv("CLOUDINARY_CLOUD_NAME"),
    API_KEY: getEnv("CLOUDINARY_API_KEY"),
    API_SECRET: getEnv("CLOUDINARY_API_SECRET"),
  },
} as const;
