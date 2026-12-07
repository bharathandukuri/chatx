import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { assertTestDatabaseUri } from "./setup";

const { DEDUP_MONGO_URI, DEDUP_UPLOAD_DIR } = vi.hoisted(() => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const nodeFs = require("node:fs") as typeof import("node:fs");
  const nodeOs = require("node:os") as typeof import("node:os");
  const nodePath = require("node:path") as typeof import("node:path");
  const mongoUri = "mongodb://127.0.0.1:27017/chatx-dedup-test";
  const uploadDir = nodeFs.mkdtempSync(
    nodePath.join(nodeOs.tmpdir(), "chatx-dedup-uploads-"),
  );
  process.env.MONGO_URI = mongoUri;
  process.env.UPLOAD_DIR = uploadDir;
  return { DEDUP_MONGO_URI: mongoUri, DEDUP_UPLOAD_DIR: uploadDir };
});

import app from "@/app";
import { Conversation } from "@/models/conversation.model";
import { FileBlob } from "@/models/media-blob.model";
import { Message } from "@/models/message.model";
import { User } from "@/models/user.model";
import { storage } from "@/storage";
import { generateAccessToken } from "@/utils/jwt";

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde,
]);

const PNG_SHA256 = crypto.createHash("sha256").update(VALID_PNG).digest("hex");

function countFiles(dir: string): number {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += countFiles(full);
    else total += 1;
  }
  return total;
}

async function createVerifiedUser(name: string, email: string, username: string) {
  const user = await User.create({
    name,
    email,
    username,
    password: "Password123!",
    dob: new Date("1995-05-01"),
    isEmailVerified: true,
    sessions: [
      {
        token: "session-hash",
        deviceType: "Desktop",
        expiresAt: new Date(Date.now() + 3600_000),
      },
    ],
  });
  const token = generateAccessToken(
    user._id.toString(),
    user.sessions[0]._id.toString(),
  );
  return { user, token };
}

describe("Content-addressed file deduplication", () => {
  beforeAll(async () => {
    assertTestDatabaseUri(DEDUP_MONGO_URI);
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(DEDUP_MONGO_URI);
    }
    storage.ensureDirectories();
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
      FileBlob.deleteMany({}),
    ]);
    fs.rmSync(path.join(DEDUP_UPLOAD_DIR, "images"), {
      recursive: true,
      force: true,
    });
    fs.rmSync(path.join(DEDUP_UPLOAD_DIR, "avatars"), {
      recursive: true,
      force: true,
    });
    storage.ensureDirectories();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase().catch(() => {});
    await mongoose.disconnect();
    fs.rmSync(DEDUP_UPLOAD_DIR, { recursive: true, force: true });
  });

  it("stores identical uploads once on disk, ref-counts blobs across deletes, and removes disk bytes when last reference deletes", async () => {
    const alice = await createVerifiedUser("Alice", "alice-d@example.com", "aliced");
    const bob = await createVerifiedUser("Bob", "bob-d@example.com", "bobd");

    const conv = await Conversation.create({
      isGroup: false,
      participants: [alice.user._id, bob.user._id],
    });

    // Alice uploads VALID_PNG
    const upload1 = await request(app)
      .post(`/api/messages/${conv._id.toString()}`)
      .set("Authorization", `Bearer ${alice.token}`)
      .attach("attachments", VALID_PNG, {
        filename: "first-name.png",
        contentType: "image/png",
      });
    expect(upload1.status).toBe(200);

    // Bob uploads the EXACT same bytes under a different filename
    const upload2 = await request(app)
      .post(`/api/messages/${conv._id.toString()}`)
      .set("Authorization", `Bearer ${bob.token}`)
      .attach("attachments", VALID_PNG, {
        filename: "renamed-copy.png",
        contentType: "image/png",
      });
    expect(upload2.status).toBe(200);

    const msg1 = upload1.body.data.message;
    const msg2 = upload2.body.data.message;

    expect(msg1.attachments[0].key).toBe(`images/${PNG_SHA256}.png`);
    expect(msg1.attachments[0].hash).toBe(PNG_SHA256);
    expect(msg2.attachments[0].key).toBe(msg1.attachments[0].key);
    expect(msg1.attachments[0].name).toBe("first-name.png");
    expect(msg2.attachments[0].name).toBe("renamed-copy.png");

    // Physically only ONE image file exists on disk and refCount is 2
    const imagesDir = path.join(DEDUP_UPLOAD_DIR, "images");
    expect(countFiles(imagesDir)).toBe(1);
    const blobAfterTwo = await FileBlob.findOne({ key: msg1.attachments[0].key });
    expect(blobAfterTwo?.refCount).toBe(2);

    // Deleting Alice's message preserves Bob's file on disk (refCount -> 1)
    const del1 = await request(app)
      .delete(`/api/messages/${msg1._id}`)
      .set("Authorization", `Bearer ${alice.token}`);
    expect(del1.status).toBe(200);
    await new Promise((r) => setTimeout(r, 30));

    expect(countFiles(imagesDir)).toBe(1);
    const blobAfterOneDelete = await FileBlob.findOne({ key: msg1.attachments[0].key });
    expect(blobAfterOneDelete?.refCount).toBe(1);

    // Deleting Bob's message drops refCount to 0 and unlinks physical file
    const del2 = await request(app)
      .delete(`/api/messages/${msg2._id}`)
      .set("Authorization", `Bearer ${bob.token}`);
    expect(del2.status).toBe(200);
    await new Promise((r) => setTimeout(r, 30));

    expect(countFiles(imagesDir)).toBe(0);
    expect(await FileBlob.findOne({ key: msg1.attachments[0].key })).toBeNull();
  });

  it("allows an owner to pre-check and reuse their uploaded file without re-uploading bytes while blocking cross-user hash reuse", async () => {
    const alice = await createVerifiedUser("Alice", "alice-r@example.com", "alicer");
    const bob = await createVerifiedUser("Bob", "bob-r@example.com", "bobr");

    const conv = await Conversation.create({
      isGroup: false,
      participants: [alice.user._id, bob.user._id],
    });

    // Alice uploads once
    const first = await request(app)
      .post(`/api/messages/${conv._id.toString()}`)
      .set("Authorization", `Bearer ${alice.token}`)
      .attach("attachments", VALID_PNG, {
        filename: "spec-shot.png",
        contentType: "image/png",
      });
    expect(first.status).toBe(200);
    const firstAtt = first.body.data.message.attachments[0];

    // Alice checks before sending again -> reusable match returned
    const checkAlice = await request(app)
      .post("/api/messages/attachments/check")
      .set("Authorization", `Bearer ${alice.token}`)
      .send({
        files: [
          {
            hash: PNG_SHA256,
            size: VALID_PNG.length,
            name: "spec-shot-copy.png",
            type: "image/png",
          },
        ],
      });
    expect(checkAlice.status).toBe(200);
    expect(checkAlice.body.data.matches).toEqual([
      expect.objectContaining({
        index: 0,
        reusable: true,
        key: firstAtt.key,
        hash: PNG_SHA256,
        name: "spec-shot-copy.png",
      }),
    ]);

    // Alice sends a 2nd message with 0 multipart files using reusedAttachments
    const reusedRes = await request(app)
      .post(`/api/messages/${conv._id.toString()}`)
      .set("Authorization", `Bearer ${alice.token}`)
      .send({
        text: "Reusing same screenshot cleanly",
        reusedAttachments: [
          {
            key: firstAtt.key,
            hash: PNG_SHA256,
            name: "spec-shot-copy.png",
            type: "image/png",
            size: VALID_PNG.length,
          },
        ],
      });
    expect(reusedRes.status).toBe(200);
    expect(reusedRes.body.data.message.attachments[0].key).toBe(firstAtt.key);

    const blob = await FileBlob.findOne({ key: firstAtt.key });
    expect(blob?.refCount).toBe(2);

    // Security: Bob has never uploaded that file -> pre-check says reusable: false and send rejects reuse
    const checkBob = await request(app)
      .post("/api/messages/attachments/check")
      .set("Authorization", `Bearer ${bob.token}`)
      .send({
        files: [
          {
            hash: PNG_SHA256,
            size: VALID_PNG.length,
            name: "probe.png",
            type: "image/png",
          },
        ],
      });
    expect(checkBob.status).toBe(200);
    expect(checkBob.body.data.matches).toEqual([{ index: 0, reusable: false }]);

    const spoofRes = await request(app)
      .post(`/api/messages/${conv._id.toString()}`)
      .set("Authorization", `Bearer ${bob.token}`)
      .send({
        text: "Spoof attempt",
        reusedAttachments: [
          {
            key: firstAtt.key,
            hash: PNG_SHA256,
            name: "probe.png",
            type: "image/png",
            size: VALID_PNG.length,
          },
        ],
      });
    expect(spoofRes.status).toBe(400);
  });
});
