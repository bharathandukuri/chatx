import { HTTP_STATUS, HttpStatusCode } from "@/config/http.config";

export const ERROR_CODES = {
  USER_NOT_FOUND: "USER_NOT_FOUND",
  INVALID_CREDENTIALS: "INVALID_CREDENTIALS",
  UNAUTHORIZED: "UNAUTHORIZED",
  INTERNAL_SERVER_ERROR: "INTERNAL_SERVER_ERROR",
  INVALID_JSON: "INVALID_JSON",
  VALIDATION_ERROR: "VALIDATION_ERROR",

  EMAIL_ALREADY_EXISTS: "EMAIL_ALREADY_EXISTS",
  USERNAME_ALREADY_EXISTS: "USERNAME_ALREADY_EXISTS",
  USERNAME_TAKEN: "USERNAME_TAKEN",
  EMAIL_NOT_VERIFIED: "EMAIL_NOT_VERIFIED",
  INVALID_VERIFICATION_CODE: "INVALID_VERIFICATION_CODE",
  VERIFICATION_TOKEN_EXPIRED: "VERIFICATION_TOKEN_EXPIRED",
  EMAIL_ALREADY_VERIFIED: "EMAIL_ALREADY_VERIFIED",

  INVALID_VERIFICATION_TOKEN: "INVALID_VERIFICATION_TOKEN",
  INVALID_SESSION: "INVALID_SESSION",
  SESSION_EXPIRED: "SESSION_EXPIRED",
  SECURITY_BREACH: "SECURITY_BREACH",
  FILE_UPLOAD_FAILED: "FILE_UPLOAD_FAILED",
  INVALID_QUERY: "INVALID_QUERY",

  EMAIL_SENDING_FAILED: "EMAIL_SENDING_FAILED",

  SESSION_NOT_FOUND: "SESSION_NOT_FOUND",
  SESSION_ALREADY_REVOKED: "SESSION_ALREADY_REVOKED",
  USERS_NOT_FOUND: "USERS_NOT_FOUND",

  CONVERSATION_NOT_FOUND: "CONVERSATION_NOT_FOUND",

  MISSING_RECIPIENT_ID: "MISSING_RECIPIENT_ID",
  RECIPIENT_NOT_FOUND: "RECIPIENT_NOT_FOUND",
  BAD_REQUEST: "BAD_REQUEST",
  FORBIDDEN: "FORBIDDEN",
  DUPLICATE_RESOURCE: "DUPLICATE_RESOURCE",
  MESSAGE_NOT_FOUND: "MESSAGE_NOT_FOUND",

  TWO_FA_ALREADY_ENABLED: "TWO_FA_ALREADY_ENABLED",
  TWO_FA_NOT_ENABLED: "TWO_FA_NOT_ENABLED",
  TWO_FA_INVALID_CODE: "TWO_FA_INVALID_CODE",
  TWO_FA_CODE_EXPIRED: "TWO_FA_CODE_EXPIRED",
  TWO_FA_NO_PENDING: "TWO_FA_NO_PENDING",
  INVALID_MFA_TOKEN: "INVALID_MFA_TOKEN",
  USER_PRIVACY_RESTRICTED: "USER_PRIVACY_RESTRICTED",
  USER_BLOCKED: "USER_BLOCKED",
  TOO_MANY_REQUESTS: "TOO_MANY_REQUESTS",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export class AppError<TError = unknown> extends Error {
  constructor(
    public statusCode: HttpStatusCode,
    public message: string,
    public errorCode: ErrorCode,
    public error?: TError,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.error = error;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string, errorCode: ErrorCode, error?: unknown) {
    super(HTTP_STATUS.NOT_FOUND, message, errorCode, error);
  }
}
export class UnauthorizedError extends AppError {
  constructor(message: string, errorCode: ErrorCode, error?: unknown) {
    super(HTTP_STATUS.UNAUTHORIZED, message, errorCode, error);
  }
}

export class InternalServerError extends AppError {
  constructor(message: string, errorCode: ErrorCode, error?: unknown) {
    super(HTTP_STATUS.INTERNAL_SERVER_ERROR, message, errorCode, error);
  }
}

export class BadRequestError extends AppError {
  constructor(message: string, errorCode: ErrorCode, error?: unknown) {
    super(HTTP_STATUS.BAD_REQUEST, message, errorCode, error);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, errorCode: ErrorCode, error?: unknown) {
    super(HTTP_STATUS.CONFLICT, message, errorCode, error);
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message: string, errorCode: ErrorCode, error?: unknown) {
    super(HTTP_STATUS.TOO_MANY_REQUESTS, message, errorCode, error);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string, errorCode: ErrorCode = ERROR_CODES.FORBIDDEN, error?: unknown) {
    super(HTTP_STATUS.FORBIDDEN, message, errorCode, error);
  }
}
