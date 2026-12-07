import { UserDocument } from "@/models/user.model";
import mongoose from "mongoose";

export interface Location {
  city?: string;
  country?: string;
  region?: string;
}

export interface RequestInfo {
  ip: string;
  browser: string;
  os: string;
  device: string;
  userAgent: string;
  location?: Location;
}
declare global {
  namespace Express {
    interface Request {
      requestInfo?: RequestInfo;
      user: UserDocument;
      sessionId: mongoose.Types.ObjectId;
      validated?: {
        body?: any;
        query?: any;
        params?: any;
      };
    }
  }
}

