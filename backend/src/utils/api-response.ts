import { HttpStatusCode } from "@/config/http.config";
import { ERROR_CODES } from "@/utils/app-error";
import { Response } from "express";

export const RESPONSE_CODE = {
    SUCCESS: "SUCCESS",

    ...ERROR_CODES,
};

export type ResponseCode = (typeof RESPONSE_CODE)[keyof typeof RESPONSE_CODE];

export interface ApiResponse<Tdata = unknown, TError = unknown> {
    code: ResponseCode;
    message: string;
    timestamp: Date;
    data?: Tdata;
    error?: TError;
}

export function sendResponse<Tdata = unknown, TError = unknown>(
    res: Response,
    statusCode: HttpStatusCode,
    code: ResponseCode,
    message: string,
    data?: Tdata,
    error?: TError,
) {
    res.status(statusCode).json({
        code,
        message,
        timestamp: new Date(),
        data,
        error,
    });
}

export function successResponse<Tdata = unknown>(
    res: Response,
    statusCode: HttpStatusCode,
    message: string,
    data?: Tdata,
) {
    sendResponse(res, statusCode, RESPONSE_CODE.SUCCESS, message, data);
}
