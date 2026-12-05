import http from "node:http";
import type { AddressInfo } from "node:net";
import mongoose from "mongoose";
import request from "supertest";
import { io as createClient, Socket as ClientSocket } from "socket.io-client";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { assertTestDatabaseUri } from "./setup";

const { REACTIONS_MONGO_URI } = vi.hoisted(() => {
  const mongoUri = "mongodb://127.0.0.1:27017/chatx-reactions-test";
  process.env.MONGO_URI = mongoUri;
  return { REACTIONS_MONGO_URI: mongoUri };
});

import app from "@/app";
import { Conversation } from "@/models/conversation.model";
import { Message } from "@/models/message.model";
import { User } from "@/models/user.model";
import { createGroup, createOrGetDm } from "@/services/conversation";
import { reactToMessage, sendMessage } from "@/services/message";
import {
  dedupeReactionsKeepingLatest,
  executeDedupeReactionsMigration,
} from "../scripts/migrate-dedupe-reactions";
import { initSocket, SocketEvent } from "@/socket";
import { generateAccessToken, generateRefreshToken } from "@/utils/jwt";
import { hashToken } from "@/utils/hash";
import { isSingleValidEmoji } from "@/utils/emoji-validation";

let httpServer: http.Server;
let baseUrl: string;
const openClients: ClientSocket[] = [];

async function createUserWithToken(params: {
  name: string;
  email: string;
  username: string;
}) {
  const sessionId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const refresh = generateRefreshToken(
    userId.toHexString(),
    sessionId.toHexString(),
  );

  const user = await User.create({
    _id: userId,
    name: params.name,
    email: params.email,
    username: params.username,
    password: "hashed-password-placeholder",
    isVerified: true,
    sessions: [
      {
        _id: sessionId,
        refreshTokenHash: hashToken(refresh),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        deviceInfo: "vitest",
        createdAt: new Date(),
      },
    ],
  });

  const accessToken = generateAccessToken(
    userId.toHexString(),
    sessionId.toHexString(),
  );
  return { user, accessToken };
}

function connectSocket(token: string): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const client = createClient(baseUrl, {
      auth: { token },
      transports: ["websocket"],
      reconnection: false,
    });
    openClients.push(client);
    const timeout = setTimeout(() => {
      reject(new Error("Timed out waiting for socket connect"));
    }, 5000);
    client.on("connect", () => {
      clearTimeout(timeout);
      resolve(client);
    });
    client.on("connect_error", (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}

function waitForEvent<T>(
  socket: ClientSocket,
  eventName: string,
  predicate: (payload: T) => boolean = () => true,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.off(eventName, handler);
      reject(new Error(`Timed out waiting for socket event "${eventName}"`));
    }, 5000);

    const handler = (payload: T) => {
      if (!predicate(payload)) return;
      clearTimeout(timeout);
      socket.off(eventName, handler);
      resolve(payload);
    };

    socket.on(eventName, handler);
  });
}

describe("Message reactions atomic single-reaction flow & migration", () => {
  beforeAll(async () => {
    assertTestDatabaseUri(REACTIONS_MONGO_URI);
    await mongoose.connect(REACTIONS_MONGO_URI);

    httpServer = http.createServer(app);
    initSocket(httpServer);

    await new Promise<void>((resolve) => {
      httpServer.listen(0, "127.0.0.1", () => resolve());
    });
    const addr = httpServer.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(() => {
    while (openClients.length > 0) {
      openClients.pop()?.disconnect();
    }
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
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await mongoose.disconnect();
  });

  it("replaces a different emoji, toggles off the same emoji, and returns populated payloads + socket event", async () => {
    const alice = await createUserWithToken({
      name: "Alice Mercer",
      email: "alice-rx@test.local",
      username: "alice_rx",
    });
    const bob = await createUserWithToken({
      name: "Bob Rivera",
      email: "bob-rx@test.local",
      username: "bob_rx",
    });

    const { conversation } = await createOrGetDm(
      alice.user._id.toString(),
      bob.user._id.toString(),
    );
    const message = await sendMessage({
      conversationId: conversation!._id.toString(),
      userId: alice.user._id.toString(),
      text: "Testing reactions",
    });

    const messageId = message._id.toString();
    const conversationId = conversation!._id.toString();

    const bobSocket = await connectSocket(bob.accessToken);
    bobSocket.emit(SocketEvent.CHAT_JOIN_CONVERSATION, { conversationId });
    await new Promise((r) => setTimeout(r, 80));

    // 1. Bob reacts with 👍 -> verify HTTP populated response & Socket event shape
    const sockReactPromise = waitForEvent<any>(
      bobSocket,
      SocketEvent.CHAT_MESSAGE_REACTED,
      (p) => p._id === messageId && p.reactions?.length === 1,
    );
    const addRes = await request(app)
      .post(`/api/messages/${messageId}/react`)
      .set("Authorization", `Bearer ${bob.accessToken}`)
      .send({ emoji: "👍" });

    expect(addRes.status).toBe(200);
    expect(addRes.body.data.message.reactions).toHaveLength(1);
    expect(addRes.body.data.message.reactions[0]).toMatchObject({
      emoji: "👍",
      userId: {
        _id: bob.user._id.toString(),
        name: "Bob Rivera",
        username: "bob_rx",
      },
    });

    const sockAddPayload = await sockReactPromise;
    expect(sockAddPayload.reactions).toHaveLength(1);
    expect(sockAddPayload.reactions[0].emoji).toBe("👍");
    expect(sockAddPayload.reactions[0].userId.name).toBe("Bob Rivera");
    expect(sockAddPayload.updatedAt).toBeDefined();

    // 2. Bob sends ❤️ -> replaces 👍 (still strictly 1 reaction for Bob!)
    const replaceRes = await request(app)
      .post(`/api/messages/${messageId}/react`)
      .set("Authorization", `Bearer ${bob.accessToken}`)
      .send({ emoji: "❤️" });

    expect(replaceRes.status).toBe(200);
    expect(replaceRes.body.data.message.reactions).toHaveLength(1);
    expect(replaceRes.body.data.message.reactions[0].emoji).toBe("❤️");

    // 3. Bob sends ❤️ again -> toggles off cleanly
    const toggleOffRes = await request(app)
      .post(`/api/messages/${messageId}/react`)
      .set("Authorization", `Bearer ${bob.accessToken}`)
      .send({ emoji: "❤️" });

    expect(toggleOffRes.status).toBe(200);
    expect(toggleOffRes.body.data.message.reactions).toHaveLength(0);
  });

  it("handles parallel same-user reaction requests atomically without leaving duplicates", async () => {
    const alice = await createUserWithToken({
      name: "Alice Mercer",
      email: "alice-race@test.local",
      username: "alice_race",
    });
    const bob = await createUserWithToken({
      name: "Bob Rivera",
      email: "bob-race@test.local",
      username: "bob_race",
    });

    const { conversation } = await createOrGetDm(
      alice.user._id.toString(),
      bob.user._id.toString(),
    );
    const message = await sendMessage({
      conversationId: conversation!._id.toString(),
      userId: alice.user._id.toString(),
      text: "Race condition check",
    });
    const messageId = message._id.toString();

    const parallelEmojis = ["👍", "❤️", "😂", "😮", "😢", "🙏", "🎉", "🔥"];
    const responses = await Promise.all(
      parallelEmojis.map((emoji) =>
        request(app)
          .post(`/api/messages/${messageId}/react`)
          .set("Authorization", `Bearer ${alice.accessToken}`)
          .send({ emoji }),
      ),
    );

    for (const res of responses) {
      expect(res.status).toBe(200);
      expect(res.body.data.message.reactions.length).toBeLessThanOrEqual(1);
    }

    const stored = await Message.findById(messageId).lean();
    expect(stored?.reactions?.length ?? 0).toBeLessThanOrEqual(1);
    expect(stored?.reactions).toHaveLength(1);
  });

  it("rejects non-participants, deleted messages, system messages, and invalid emoji inputs while accepting skin-tone and ZWJ emojis", async () => {
    const alice = await createUserWithToken({
      name: "Alice Mercer",
      email: "alice-val@test.local",
      username: "alice_val",
    });
    const bob = await createUserWithToken({
      name: "Bob Rivera",
      email: "bob-val@test.local",
      username: "bob_val",
    });
    const charlie = await createUserWithToken({
      name: "Charlie Outsider",
      email: "charlie-val@test.local",
      username: "charlie_val",
    });

    const { conversation } = await createGroup(alice.user._id.toString(), {
      name: "Reaction Validation Group",
      participants: [alice.user._id.toString(), bob.user._id.toString()],
    });
    const message = await sendMessage({
      conversationId: conversation._id.toString(),
      userId: alice.user._id.toString(),
      text: "Normal message",
    });
    const deletedMsg = await Message.create({
      conversationId: conversation._id,
      senderId: alice.user._id,
      text: "",
      isDeleted: true,
    });
    const systemMsg = await Message.create({
      conversationId: conversation._id,
      senderId: alice.user._id,
      text: "Bob joined the group",
      isSystem: true,
    });

    // Non-participant -> 403 UNAUTHORIZED
    const outsiderRes = await request(app)
      .post(`/api/messages/${message._id.toString()}/react`)
      .set("Authorization", `Bearer ${charlie.accessToken}`)
      .send({ emoji: "👍" });
    expect(outsiderRes.status).toBe(403);
    expect(outsiderRes.body.code).toBe("UNAUTHORIZED");

    // Deleted & system messages -> 400 BAD_REQUEST
    const deletedRes = await request(app)
      .post(`/api/messages/${deletedMsg._id.toString()}/react`)
      .set("Authorization", `Bearer ${bob.accessToken}`)
      .send({ emoji: "👍" });
    expect(deletedRes.status).toBe(400);
    expect(deletedRes.body.code).toBe("BAD_REQUEST");

    const systemRes = await request(app)
      .post(`/api/messages/${systemMsg._id.toString()}/react`)
      .set("Authorization", `Bearer ${bob.accessToken}`)
      .send({ emoji: "👍" });
    expect(systemRes.status).toBe(400);
    expect(systemRes.body.code).toBe("BAD_REQUEST");

    // Invalid emojis -> 400 VALIDATION_ERROR
    for (const invalid of [
      "",
      "   ",
      "hello",
      "👍👍",
      "👍 ❤️",
      "👍hello",
      "1",
      "*",
      "👍\u200B",
      "👍\u200D",
    ]) {
      const invalidRes = await request(app)
        .post(`/api/messages/${message._id.toString()}/react`)
        .set("Authorization", `Bearer ${bob.accessToken}`)
        .send({ emoji: invalid });
      expect(invalidRes.status, `Expected 400 for ${JSON.stringify(invalid)}`).toBe(400);
      expect(invalidRes.body.code).toBe("VALIDATION_ERROR");
    }

    // Frimousse / Emojibase sample outputs (skin-tone, ZWJ family, flags, keycap, symbol variant) accepted and replace cleanly
    const frimoussePickerSamples = [
      "👋🏽",
      "👍🏽",
      "👨‍👩‍👧‍👦",
      "👩‍💻",
      "❤️‍🔥",
      "🇺🇸",
      "🏳️‍⚧️",
      "🏴󠁧󠁢󠁳󠁣󠁴󠁿",
      "1️⃣",
      "ℹ️",
    ];
    for (const valid of frimoussePickerSamples) {
      expect(isSingleValidEmoji(valid)).toBe(true);
      const okRes = await request(app)
        .post(`/api/messages/${message._id.toString()}/react`)
        .set("Authorization", `Bearer ${bob.accessToken}`)
        .send({ emoji: valid });
      expect(okRes.status, `Expected 200 for ${valid}`).toBe(200);
      expect(okRes.body.data.message.reactions).toHaveLength(1);
      expect(okRes.body.data.message.reactions[0].emoji).toBe(valid);
    }

    for (const badSample of ["\u2139", "ℹ️a", "#", "a", "1", "ab"]) {
      expect(isSingleValidEmoji(badSample)).toBe(false);
    }

    // Direct service call rejects invalid/system/deleted too
    await expect(
      reactToMessage(systemMsg._id.toString(), alice.user._id.toString(), "👍"),
    ).rejects.toThrow();
  });

  it("supports dry-run and idempotent --apply deduplication keeping only the latest reaction per user", async () => {
    const alice = await createUserWithToken({
      name: "Alice Mercer",
      email: "alice-mig@test.local",
      username: "alice_mig",
    });
    const bob = await createUserWithToken({
      name: "Bob Rivera",
      email: "bob-mig@test.local",
      username: "bob_mig",
    });

    const { conversation } = await createOrGetDm(
      alice.user._id.toString(),
      bob.user._id.toString(),
    );

    const dirtyMsg = await Message.create({
      conversationId: conversation!._id,
      senderId: alice.user._id,
      text: "Legacy multi-reactions",
      reactions: [
        { userId: alice.user._id, emoji: "👍" },
        { userId: bob.user._id, emoji: "😮" },
        { userId: alice.user._id, emoji: "❤️" },
        { userId: alice.user._id, emoji: "🔥" },
      ],
    });
    const cleanMsg = await Message.create({
      conversationId: conversation!._id,
      senderId: bob.user._id,
      text: "Already single per user",
      reactions: [
        { userId: alice.user._id, emoji: "😂" },
        { userId: bob.user._id, emoji: "👍" },
      ],
    });

    // Helper unit check
    expect(
      dedupeReactionsKeepingLatest([
        { userId: "u1", emoji: "👍" },
        { userId: "u2", emoji: "😂" },
        { userId: "u1", emoji: "❤️" },
      ]),
    ).toEqual([
      { userId: "u2", emoji: "😂" },
      { userId: "u1", emoji: "❤️" },
    ]);

    // Dry run must NOT modify DB
    const dryRun = await executeDedupeReactionsMigration({ apply: false });
    expect(dryRun).toEqual({
      scannedMultiReactionMessages: 2,
      matchedMessages: 1,
      duplicateEntriesRemoved: 2,
      modifiedMessages: 0,
      applied: false,
    });
    const afterDryRun = await Message.findById(dirtyMsg._id).lean();
    expect(afterDryRun?.reactions).toHaveLength(4);

    // Apply migration -> keeps latest per user (Bob 😮, Alice 🔥)
    const applied = await executeDedupeReactionsMigration({ apply: true });
    expect(applied).toEqual({
      scannedMultiReactionMessages: 2,
      matchedMessages: 1,
      duplicateEntriesRemoved: 2,
      modifiedMessages: 1,
      applied: true,
    });

    const cleaned = await Message.findById(dirtyMsg._id).lean();
    expect(cleaned?.reactions?.map((r) => ({ u: r.userId.toString(), e: r.emoji }))).toEqual([
      { u: bob.user._id.toString(), e: "😮" },
      { u: alice.user._id.toString(), e: "🔥" },
    ]);

    const untouchedClean = await Message.findById(cleanMsg._id).lean();
    expect(untouchedClean?.reactions).toHaveLength(2);

    // Re-running apply is a no-op
    const rerun = await executeDedupeReactionsMigration({ apply: true });
    expect(rerun).toEqual({
      scannedMultiReactionMessages: 2,
      matchedMessages: 0,
      duplicateEntriesRemoved: 0,
      modifiedMessages: 0,
      applied: true,
    });
  });
});
