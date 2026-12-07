import { Request, Response, NextFunction } from "express";
import { UAParser } from "ua-parser-js";
import geoip from "geoip-lite";
import type { Location, RequestInfo } from "@/@types/global";

export const requestInfo = (
    req: Request,
    _res: Response,
    next: NextFunction,
) => {
    const forwarded = req.headers["x-forwarded-for"];

    const ip =
        req.ip ||
        (typeof forwarded === "string"
            ? forwarded.split(",")[0].trim()
            : req.socket.remoteAddress || "");

    const ua = req.headers["user-agent"] || "";
    const parser = new UAParser(ua);

    const browser = `${parser.getBrowser().name || ""} ${
        parser.getBrowser().version || ""
    }`.trim();

    const os = `${parser.getOS().name || ""} ${
        parser.getOS().version || ""
    }`.trim();

    const device = parser.getDevice().type || "desktop";

    const geo = geoip.lookup(ip);

    const location: Location | undefined = geo
        ? {
              city: geo.city || "Unknown",
              country: geo.country || "Unknown",
              region: geo.region || "Unknown",
          }
        : undefined;

    req.requestInfo = {
        ip,
        browser,
        os,
        device,
        userAgent: ua,
        location,
    } satisfies RequestInfo;

    next();
};
