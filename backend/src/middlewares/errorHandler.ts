import { HTTP_STATUS } from "@/config/http.config";
import { RESPONSE_CODE, sendResponse } from "@/utils/api-response";
import { AppError } from "@/utils/app-error";
import { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { MulterError } from "multer";

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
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
            return sendResponse(
                res,
                HTTP_STATUS.BAD_REQUEST,
                RESPONSE_CODE.VALIDATION_ERROR,
                "File size too large. Max limit is 2MB",
            );
        }
        return sendResponse(
            res,
            HTTP_STATUS.BAD_REQUEST,
            RESPONSE_CODE.VALIDATION_ERROR,
            err.message,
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

    sendResponse(
        res,
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        RESPONSE_CODE.INTERNAL_SERVER_ERROR,
        err.message || "Something went wrong",
    );
};
