import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { assertTestDatabaseUri } from "./setup";

const { MEDIA_MONGO_URI } = vi.hoisted(() => {
  const mongoUri = "mongodb://127.0.0.1:27017/chatx-media-test";
  process.env.MONGO_URI = mongoUri;
  return { MEDIA_MONGO_URI: mongoUri };
});

import app from "@/app";
import { Conversation } from "@/models/conversation.model";
import { Message } from "@/models/message.model";
import { User } from "@/models/user.model";
import { issueSessionAndTokens } from "@/services/auth/session.service";

const TEST_MONGO_URI = MEDIA_MONGO_URI;

async function createUserWithToken(params: {
  name: string;
  email: string;
  username: string;
}) {
  const user = await User.create({
    name: params.name,
    email: params.email,
    username: params.username,
    password: "Password123!",
    isEmailVerified: true,
    isProfileComplete: true,
    dob: "1996-05-15",
  });
  const issued = await issueSessionAndTokens(user, {
    ip: "127.0.0.1",
    browser: "Vitest",
    os: "Linux",
    device: "desktop",
    userAgent: "Vitest/1.0",
  });
  return { user: issued.user, accessToken: issued.accessToken };
}

describe("GET /api/messages/:conversationId/media", () => {
  beforeAll(async () => {
    assertTestDatabaseUri(TEST_MONGO_URI);
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGO_URI);
    }
    await Promise.all([
      User.syncIndexes(),
      Conversation.syncIndexes(),
      Message.syncIndexes(),
    ]);
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      User.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
    ]);
    await mongoose.disconnect();
  });

  it("enforces participant authorization, query validation, type filtering, totalCount, and cursor pagination", async () => {
    const alice = await createUserWithToken({
      name: "Alice Media",
      email: "alice-media@test.local",
      username: "alice_media",
    });
    const bob = await createUserWithToken({
      name: "Bob Media",
      email: "bob-media@test.local",
      username: "bob_media",
    });
    const outsider = await createUserWithToken({
      name: "Mallory Outside",
      email: "mallory-media@test.local",
      username: "mallory_media",
    });

    const conv = await Conversation.create({
      participants: [alice.user._id, bob.user._id],
      isGroup: false,
    });

    const baseTime = new Date("2026-12-01T10:00:00.000Z").getTime();

    await Message.create([
      {
        conversationId: conv._id,
        senderId: alice.user._id,
        text: "Text only",
        isDeleted: false,
        createdAt: new Date(baseTime + 1000),
        updatedAt: new Date(baseTime + 1000),
      },
      {
        conversationId: conv._id,
        senderId: alice.user._id,
        attachments: [
          {
            url: "/uploads/images/photo-1.png",
            key: "images/photo-1.png",
            type: "image/png",
            name: "photo-1.png",
            size: 1024,
          },
          {
            url: "/uploads/attachments/voice-1.wav",
            key: "attachments/voice-1.wav",
            type: "audio/wav",
            name: "voice-1.wav",
            size: 2048,
          },
        ],
        isDeleted: false,
        createdAt: new Date(baseTime + 2000),
        updatedAt: new Date(baseTime + 2000),
      },
      {
        conversationId: conv._id,
        senderId: bob.user._id,
        attachments: [
          {
            url: "/uploads/videos/clip-2.mp4",
            key: "videos/clip-2.mp4",
            type: "video/mp4",
            name: "clip-2.mp4",
            size: 4096,
          },
        ],
        isDeleted: false,
        createdAt: new Date(baseTime + 3000),
        updatedAt: new Date(baseTime + 3000),
      },
      {
        conversationId: conv._id,
        senderId: alice.user._id,
        attachments: [
          {
            url: "/uploads/attachments/spec.pdf",
            key: "attachments/spec.pdf",
            type: "application/pdf",
            name: "spec.pdf",
            size: 512,
          },
          {
            url: "/uploads/attachments/archive.zip",
            key: "attachments/archive.zip",
            type: "application/zip",
            name: "archive.zip",
            size: 900,
          },
        ],
        isDeleted: false,
        createdAt: new Date(baseTime + 4000),
        updatedAt: new Date(baseTime + 4000),
      },
      {
        conversationId: conv._id,
        senderId: bob.user._id,
        attachments: [
          {
            url: "/uploads/images/photo-3.jpg",
            key: "images/photo-3.jpg",
            type: "image/jpeg",
            name: "photo-3.jpg",
            size: 1500,
          },
        ],
        isDeleted: false,
        createdAt: new Date(baseTime + 5000),
        updatedAt: new Date(baseTime + 5000),
      },
      {
        conversationId: conv._id,
        senderId: bob.user._id,
        attachments: [
          {
            url: "/uploads/images/deleted-photo.png",
            key: "images/deleted-photo.png",
            type: "image/png",
            name: "deleted-photo.png",
            size: 999,
          },
        ],
        isDeleted: true,
        createdAt: new Date(baseTime + 6000),
        updatedAt: new Date(baseTime + 6000),
      },
    ]);

    // 1. Auth & non-participant rejection
    const unauth = await request(app).get(
      `/api/messages/${conv._id.toString()}/media`,
    );
    expect(unauth.status).toBe(401);

    const forbidden = await request(app)
      .get(`/api/messages/${conv._id.toString()}/media`)
      .set("Authorization", `Bearer ${outsider.accessToken}`);
    expect(forbidden.status).toBe(403);

    const notFound = await request(app)
      .get(`/api/messages/${new mongoose.Types.ObjectId().toString()}/media`)
      .set("Authorization", `Bearer ${alice.accessToken}`);
    expect(notFound.status).toBe(404);

    // 2. Query validation
    const badKind = await request(app)
      .get(`/api/messages/${conv._id.toString()}/media?kind=invalid`)
      .set("Authorization", `Bearer ${alice.accessToken}`);
    expect(badKind.status).toBe(400);
    expect(badKind.body.code).toBe("VALIDATION_ERROR");

    const badCursor = await request(app)
      .get(`/api/messages/${conv._id.toString()}/media?cursor=bogus`)
      .set("Authorization", `Bearer ${alice.accessToken}`);
    expect(badCursor.status).toBe(400);

    // 3. Paginated visual media (3 valid images/videos; excludes deleted, audio, pdf/zip)
    const page1 = await request(app)
      .get(`/api/messages/${conv._id.toString()}/media?kind=media&limit=2`)
      .set("Authorization", `Bearer ${alice.accessToken}`);
    expect(page1.status).toBe(200);
    expect(page1.body.data.totalCount).toBe(3);
    expect(page1.body.data.hasMore).toBe(true);
    expect(page1.body.data.nextCursor).toBeTruthy();
    expect(page1.body.data.items.map((i: any) => i.file.name)).toEqual([
      "photo-3.jpg",
      "clip-2.mp4",
    ]);

    const page2 = await request(app)
      .get(
        `/api/messages/${conv._id.toString()}/media?kind=media&limit=2&cursor=${encodeURIComponent(page1.body.data.nextCursor)}`,
      )
      .set("Authorization", `Bearer ${alice.accessToken}`);
    expect(page2.status).toBe(200);
    expect(page2.body.data.totalCount).toBe(3);
    expect(page2.body.data.hasMore).toBe(false);
    expect(page2.body.data.nextCursor).toBeNull();
    expect(page2.body.data.items.map((i: any) => i.file.name)).toEqual([
      "photo-1.png",
    ]);

    // 4. Shared files endpoint excludes visual media & audio
    const filesRes = await request(app)
      .get(`/api/messages/${conv._id.toString()}/media?kind=files&limit=20`)
      .set("Authorization", `Bearer ${bob.accessToken}`);
    expect(filesRes.status).toBe(200);
    expect(filesRes.body.data.totalCount).toBe(2);
    expect(filesRes.body.data.items.map((i: any) => i.file.name)).toEqual([
      "spec.pdf",
      "archive.zip",
    ]);
  });
});
