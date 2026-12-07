import express from "express";
import mongoose from "mongoose";
import { MulterError } from "multer";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import app from "@/app";
import { Conversation } from "@/models/conversation.model";
import { Message } from "@/models/message.model";
import { Report } from "@/models/report.model";
import * as messageService from "@/services/message";
import { User } from "@/models/user.model";
import { errorHandler } from "@/middlewares/errorHandler";
import { validate } from "@/middlewares/validate";
import { objectIdSchema } from "@/schema/common.schema";
import {
  completeProfileSchema,
} from "@/schema/user.schema";
import {
  normalizeStoredDobToYmd,
  parseYmdToUtcDate,
  validateDobString,
} from "@/utils/dob";
import { generateAccessToken } from "@/utils/jwt";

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

describe("Authenticated route validation, reportUser, and search query safety", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function mockAuthenticatedUser(userId = new mongoose.Types.ObjectId().toHexString()) {
    const sessionId = new mongoose.Types.ObjectId();
    const token = generateAccessToken(userId, sessionId.toHexString());
    const userObj = {
      _id: new mongoose.Types.ObjectId(userId),
      blockedUsers: [],
      sessions: {
        id: (sid: string) =>
          sid === sessionId.toHexString()
            ? {
                _id: sessionId,
                isRevoked: false,
                expiresAt: new Date(Date.now() + 60_000),
              }
            : null,
      },
    };
    vi.spyOn(User, "findById").mockResolvedValue(userObj as never);
    return { token, userId };
  }

  it("rejects malformed ObjectIds with 400 VALIDATION_ERROR across routes", async () => {
    const { token } = mockAuthenticatedUser();

    const routes = [
      request(app).post("/api/conversation/not-an-id/archive").set("Authorization", `Bearer ${token}`),
      request(app).get("/api/messages/bad-id").set("Authorization", `Bearer ${token}`),
      request(app).patch("/api/messages/bad-id").set("Authorization", `Bearer ${token}`).send({ text: "hi" }),
      request(app).post("/api/messages/bad-id/react").set("Authorization", `Bearer ${token}`).send({ emoji: "👍" }),
      request(app).post("/api/user/bad-id/block").set("Authorization", `Bearer ${token}`),
      request(app).post("/api/user/bad-id/report").set("Authorization", `Bearer ${token}`).send({ reason: "spam" }),
      request(app).delete("/api/session/bad-id").set("Authorization", `Bearer ${token}`),
    ];

    const responses = await Promise.all(routes);
    for (const res of responses) {
      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VALIDATION_ERROR");
    }
  });

  it("validates POST /api/user/:userId/report and rejects self-report", async () => {
    const { token, userId } = mockAuthenticatedUser();
    const targetId = new mongoose.Types.ObjectId().toHexString();

    const shortReason = await request(app)
      .post(`/api/user/${targetId}/report`)
      .set("Authorization", `Bearer ${token}`)
      .send({ reason: "no" });
    expect(shortReason.status).toBe(400);

    const selfReport = await request(app)
      .post(`/api/user/${userId}/report`)
      .set("Authorization", `Bearer ${token}`)
      .send({ reason: "Self test report" });
    expect(selfReport.status).toBe(400);

    vi.spyOn(User, "findById")
      .mockResolvedValueOnce({
        _id: new mongoose.Types.ObjectId(userId),
        blockedUsers: [],
        sessions: {
          id: () => ({
            _id: new mongoose.Types.ObjectId(),
            isRevoked: false,
            expiresAt: new Date(Date.now() + 60_000),
          }),
        },
      } as never)
      .mockResolvedValueOnce({ _id: new mongoose.Types.ObjectId(targetId) } as never);
    const createSpy = vi.spyOn(Report, "create").mockResolvedValue({} as never);

    const okRes = await request(app)
      .post(`/api/user/${targetId}/report`)
      .set("Authorization", `Bearer ${token}`)
      .send({ reason: "Abusive messages" });
    expect(okRes.status).toBe(201);
    expect(createSpy).toHaveBeenCalledWith({
      reporterId: userId,
      reportedUserId: expect.any(mongoose.Types.ObjectId),
      reason: "Abusive messages",
    });
  });

  it("escapes regex metacharacters and keeps both text search and privacy $or clauses via $and", async () => {
    const { token, userId } = mockAuthenticatedUser();

    const tooShort = await request(app)
      .get("/api/user/search")
      .query({ search: "a" })
      .set("Authorization", `Bearer ${token}`);
    expect(tooShort.status).toBe(400);

    vi.spyOn(User, "findById")
      .mockResolvedValueOnce({
        _id: new mongoose.Types.ObjectId(userId),
        blockedUsers: [],
        sessions: {
          id: () => ({
            _id: new mongoose.Types.ObjectId(),
            isRevoked: false,
            expiresAt: new Date(Date.now() + 60_000),
          }),
        },
      } as never)
      .mockResolvedValueOnce({ blockedUsers: [] } as never);

    vi.spyOn(Conversation, "find").mockResolvedValue([] as never);

    let capturedQuery: Record<string, unknown> | null = null;
    const findSpy = vi.spyOn(User, "find");
    // 1st User.find call: usersWhoBlockedMe
    findSpy.mockResolvedValueOnce([] as never);
    // 2nd User.find call: user search query chain
    findSpy.mockImplementationOnce(((q: Record<string, unknown>) => {
      capturedQuery = q;
      return {
        sort: () => ({
          limit: () => Promise.resolve([]),
        }),
      };
    }) as never);

    const searchRes = await request(app)
      .get("/api/user/search")
      .query({ search: "al.*(ice)" })
      .set("Authorization", `Bearer ${token}`);

    expect(searchRes.status).toBe(200);
    expect(capturedQuery).not.toBeNull();
    expect(Array.isArray((capturedQuery as { $and?: unknown[] }).$and)).toBe(true);
    expect((capturedQuery as { $and: Array<Record<string, unknown>> }).$and[0]).toEqual({
      $or: [
        { username: { $regex: "al\\.\\*\\(ice\\)", $options: "i" } },
        { name: { $regex: "al\\.\\*\\(ice\\)", $options: "i" } },
      ],
    });
  });

  it("enforces archive/unarchive participant auth and returns slim payload", async () => {
    const { token, userId } = mockAuthenticatedUser();
    const convId = new mongoose.Types.ObjectId().toHexString();
    const otherId = new mongoose.Types.ObjectId();

    // Not found -> 404
    vi.spyOn(Conversation, "findById").mockReturnValueOnce({
      select: vi.fn().mockResolvedValue(null),
    } as never);
    const notFoundRes = await request(app)
      .post(`/api/conversation/${convId}/archive`)
      .set("Authorization", `Bearer ${token}`);
    expect(notFoundRes.status).toBe(404);

    // Non-participant -> 403
    vi.spyOn(Conversation, "findById").mockReturnValueOnce({
      select: vi.fn().mockResolvedValue({
        _id: convId,
        participants: [otherId],
      }),
    } as never);
    const forbiddenRes = await request(app)
      .post(`/api/conversation/${convId}/archive`)
      .set("Authorization", `Bearer ${token}`);
    expect(forbiddenRes.status).toBe(403);

    // Participant -> 200 with slim payload
    vi.spyOn(Conversation, "findById").mockReturnValueOnce({
      select: vi.fn().mockResolvedValue({
        _id: convId,
        participants: [new mongoose.Types.ObjectId(userId), otherId],
      }),
    } as never);
    const updateSpy = vi
      .spyOn(Conversation, "updateOne")
      .mockResolvedValue({ modifiedCount: 1 } as never);

    const okRes = await request(app)
      .post(`/api/conversation/${convId}/unarchive`)
      .set("Authorization", `Bearer ${token}`);
    expect(okRes.status).toBe(200);
    expect(okRes.body.data).toEqual({
      archived: false,
      conversationId: convId,
    });
    expect(okRes.body.data.conversation).toBeUndefined();
    expect(updateSpy).toHaveBeenCalledTimes(1);
  });

  it("returns unified { message } envelope on POST /api/messages/:conversationId and 403 for non-participants", async () => {
    const { token, userId } = mockAuthenticatedUser();
    const convId = new mongoose.Types.ObjectId().toHexString();
    const msgId = new mongoose.Types.ObjectId().toHexString();

    vi.spyOn(Conversation, "findById").mockResolvedValueOnce({
      _id: convId,
      participants: [new mongoose.Types.ObjectId()],
    } as never);
    const nonParticipantRes = await request(app)
      .post(`/api/messages/${convId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "hello" });
    expect(nonParticipantRes.status).toBe(403);

    const fakePopulated = {
      _id: msgId,
      conversationId: convId,
      text: "hello",
      senderId: { _id: userId, name: "Tester" },
      readBy: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    vi.spyOn(messageService, "sendMessage").mockResolvedValueOnce(fakePopulated as never);
    vi.spyOn(Message, "findById").mockReturnValueOnce(null as never);

    const sendRes = await request(app)
      .post(`/api/messages/${convId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "hello" });
    expect(sendRes.status).toBe(200);
    expect(sendRes.body.data).toEqual({ message: fakePopulated });
  });

  it("enforces canonical YYYY-MM-DD DOB validation and identical age boundaries on backend schemas", () => {
    const fixedToday = { year: 2026, month: 12, day: 1 };
    expect(validateDobString("", fixedToday)).toBe("Date of birth is required");
    expect(validateDobString("2024-02-30", fixedToday)).toBe(
      "Please enter a valid calendar date",
    );
    expect(validateDobString("2026-12-02", fixedToday)).toBe(
      "Date of birth cannot be in the future",
    );
    expect(validateDobString("2013-12-02", fixedToday)).toBe(
      "You must be at least 13 years old",
    );
    expect(validateDobString("2013-12-01", fixedToday)).toBeNull();
    expect(parseYmdToUtcDate("1996-04-14").toISOString()).toBe(
      "1996-04-14T00:00:00.000Z",
    );

    expect(
      completeProfileSchema.safeParse({
        name: "Alice",
        username: "alice_test",
        dob: "2099-01-01",
      }).success,
    ).toBe(false);
    expect(
      completeProfileSchema.safeParse({
        name: "Alice",
        username: "alice_test",
        dob: "04/14/1996",
      }).success,
    ).toBe(false);
    expect(normalizeStoredDobToYmd("1996/4/7")).toBe("1996-04-07");
    expect(normalizeStoredDobToYmd("04/14/1996")).toBe("1996-04-14");
    expect(normalizeStoredDobToYmd("Apr 14, 1996")).toBe("1996-04-14");
    expect(normalizeStoredDobToYmd("invalid-legacy-dob")).toBe("");
    expect(
      completeProfileSchema.safeParse({
        name: "Alice",
        username: "alice_test",
        dob: "1996-04-14",
      }).success,
    ).toBe(true);
  });
});
