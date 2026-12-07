import { env } from "@/config/env.config";
import { HTTP_STATUS } from "@/config/http.config";
import { RESPONSE_CODE, sendResponse } from "@/utils/api-response";
import { AppError } from "@/utils/app-error";
import { ErrorRequestHandler } from "express";
import mongoose from "mongoose";
import { MulterError } from "multer";
import { ZodError } from "zod";

function getUploadSizeLimitMb(field?: string): string {
  if (field === "avatar" || field === "groupAvatar") {
    return "5";
  }
  return env.MAX_FILE_SIZE_MB;
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    const errors = err.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));

    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      RESPONSE_CODE.VALIDATION_ERROR,
      "Invalid request data",
      errors,
    );
  }

  if (err instanceof MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      const limitMb = getUploadSizeLimitMb(err.field);
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        RESPONSE_CODE.VALIDATION_ERROR,
        `File size too large. Max limit is ${limitMb}MB`,
      );
    }
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      RESPONSE_CODE.VALIDATION_ERROR,
      err.message,
    );
  }

  if (err instanceof mongoose.Error.CastError) {
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      RESPONSE_CODE.VALIDATION_ERROR,
      `Invalid ${err.path || "identifier"} format`,
    );
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const errors = Object.values(err.errors).map((issue) => ({
      path: issue.path,
      message: issue.message,
    }));
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      RESPONSE_CODE.VALIDATION_ERROR,
      "Validation failed",
      errors,
    );
  }

  if (
    err &&
    typeof err === "object" &&
    "code" in err &&
    (err as { code?: number }).code === 11000
  ) {
    const keyPattern =
      (err as { keyPattern?: Record<string, unknown> }).keyPattern ?? {};
    const field = Object.keys(keyPattern)[0] ?? "resource";
    const code =
      field === "email"
        ? RESPONSE_CODE.EMAIL_ALREADY_EXISTS
        : field === "username"
          ? RESPONSE_CODE.USERNAME_ALREADY_EXISTS
          : RESPONSE_CODE.DUPLICATE_RESOURCE;
    const message =
      field === "email"
        ? "Email already exists"
        : field === "username"
          ? "Username already exists"
          : "Duplicate resource";
    return sendResponse(res, HTTP_STATUS.CONFLICT, code, message);
  }

  if (
    err &&
    typeof err === "object" &&
    "type" in err &&
    (err as { type?: string }).type === "entity.too.large"
  ) {
    return sendResponse(
      res,
      HTTP_STATUS.PAYLOAD_TOO_LARGE,
      RESPONSE_CODE.VALIDATION_ERROR,
      "Request payload too large",
    );
  }

  if (err instanceof SyntaxError && "body" in err) {
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      RESPONSE_CODE.INVALID_JSON,
      "Failed to parse JSON body",
    );
  }

  if (err instanceof AppError) {
    return sendResponse(
      res,
      err.statusCode,
      err.errorCode,
      err.message,
      undefined,
      err.error,
    );
  }

  const message =
    env.NODE_ENV === "production"
      ? "Something went wrong"
      : err?.message || "Something went wrong";

  return sendResponse(
    res,
    HTTP_STATUS.INTERNAL_SERVER_ERROR,
    RESPONSE_CODE.INTERNAL_SERVER_ERROR,
    message,
  );
};
