import express from "express";
import mongoose from "mongoose";
import { MulterError } from "multer";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { errorHandler } from "@/middlewares/errorHandler";
import { validate } from "@/middlewares/validate";
import { objectIdSchema } from "@/schema/common.schema";

describe("validate middleware & errorHandler mappings", () => {
  const testApp = express();
  testApp.use(express.json());

  testApp.get(
    "/items/:id",
    validate({
      params: z.object({ id: objectIdSchema }),
      query: z.object({ limit: z.coerce.number().int().min(1).max(50).default(20) }),
    }),
    (req, res) => {
      res.status(200).json({
        params: req.validated?.params,
        query: req.validated?.query,
      });
    },
  );

  testApp.post(
    "/items",
    validate({ body: z.object({ name: z.string().trim().min(2) }) }),
    (req, res) => {
      res.status(200).json({ body: req.validated?.body });
    },
  );

  testApp.get("/cast-error", () => {
    throw new mongoose.Error.CastError("ObjectId", "bad-id", "conversationId");
  });

  testApp.get("/mongoose-validation", () => {
    const err = new mongoose.Error.ValidationError();
    err.addError("text", new mongoose.Error.ValidatorError({ message: "Text required", path: "text" }));
    throw err;
  });

  testApp.get("/duplicate-key", () => {
    const dupErr = Object.assign(new Error("E11000"), {
      code: 11000,
      keyPattern: { username: 1 },
    });
    throw dupErr;
  });

  testApp.get("/multer-size", () => {
    throw new MulterError("LIMIT_FILE_SIZE", "avatar");
  });

  testApp.get("/multer-attachment-size", () => {
    throw new MulterError("LIMIT_FILE_SIZE", "attachments");
  });

  testApp.use(errorHandler);

  it("validates params and coerces query in Express 5 without throwing", async () => {
    const validId = new mongoose.Types.ObjectId().toHexString();
    const res = await request(testApp).get(`/items/${validId}?limit=15`);
    expect(res.status).toBe(200);
    expect(res.body.params.id).toBe(validId);
    expect(res.body.query.limit).toBe(15);
  });

  it("rejects malformed ObjectId including 12-char fake string", async () => {
    const res = await request(testApp).get("/items/twelvechars1");
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VALIDATION_ERROR");
  });

  it("validates request body and returns 400 VALIDATION_ERROR", async () => {
    const res = await request(testApp).post("/items").send({ name: "a" });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VALIDATION_ERROR");
  });

  it("maps Mongoose CastError and ValidationError to 400 VALIDATION_ERROR", async () => {
    const castRes = await request(testApp).get("/cast-error");
    expect(castRes.status).toBe(400);
    expect(castRes.body.code).toBe("VALIDATION_ERROR");
    expect(castRes.body.message).toContain("conversationId");

    const valRes = await request(testApp).get("/mongoose-validation");
    expect(valRes.status).toBe(400);
    expect(valRes.body.code).toBe("VALIDATION_ERROR");
  });

  it("maps Mongo duplicate key error to 409 conflict", async () => {
    const res = await request(testApp).get("/duplicate-key");
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("USERNAME_ALREADY_EXISTS");
  });

  it("formats dynamic Multer LIMIT_FILE_SIZE messages for avatars vs attachments", async () => {
    const avatarRes = await request(testApp).get("/multer-size");
    expect(avatarRes.status).toBe(400);
    expect(avatarRes.body.message).toBe("File size too large. Max limit is 5MB");

    const attRes = await request(testApp).get("/multer-attachment-size");
    expect(attRes.status).toBe(400);
    expect(attRes.body.message).toBe("File size too large. Max limit is 25MB");
  });
});
