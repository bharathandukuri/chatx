import { Request, Response, NextFunction } from "express";

export type AsyncController = (
    req: Request,
    res: Response,
    next: NextFunction,
) => Promise<any>;

export const asyncHandler = (controller: AsyncController): AsyncController => {
    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            await controller(req, res, next);
        } catch (err) {
            next(err);
        }
    };
};
