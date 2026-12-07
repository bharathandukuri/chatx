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

const { REMOVED_MONGO_URI } = vi.hoisted(() => {
  const mongoUri = "mongodb://127.0.0.1:27017/chatx-removed-member-test";
  process.env.MONGO_URI = mongoUri;
  return { REMOVED_MONGO_URI: mongoUri };
});

import app from "@/app";
import { Conversation } from "@/models/conversation.model";
import { Message } from "@/models/message.model";
import { User } from "@/models/user.model";
import { createGroup } from "@/services/conversation";
import {
  deleteMessage,
  editMessage,
  sendMessage,
} from "@/services/message";
import { initSocket, SocketEvent } from "@/socket";
import { generateAccessToken, generateRefreshToken } from "@/utils/jwt";
import { hashToken } from "@/utils/hash";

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
    password: "Password123!",
    dob: new Date("1997-01-01"),
    isEmailVerified: true,
    sessions: [
      {
        _id: sessionId,
        token: hashToken(refresh),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    ],
  });

  const accessToken = generateAccessToken(
    userId.toHexString(),
    sessionId.toHexString(),
  );

  return { user, accessToken };
}

function connectClient(token: string): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const client = createClient(baseUrl, {
      auth: { token },
      transports: ["websocket"],
    });
    openClients.push(client);
    client.once("connect", () => resolve(client));
    client.once("connect_error", reject);
  });
}

function emitWithAck<T = { ok: boolean; error?: string }>(
  client: ClientSocket,
  event: string,
  payload: unknown,
): Promise<T> {
  return new Promise((resolve) => {
    client.emit(event, payload, (response: T) => resolve(response));
  });
}

describe("Removed group member server authorization & socket isolation", () => {
  beforeAll(async () => {
    assertTestDatabaseUri(REMOVED_MONGO_URI);
    await mongoose.connect(REMOVED_MONGO_URI);

    httpServer = http.createServer(app);
    initSocket(httpServer);
    await new Promise<void>((resolve) => {
      httpServer.listen(0, "127.0.0.1", () => resolve());
    });
    const { port } = httpServer.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
    ]);
  });

  afterEach(async () => {
    while (openClients.length > 0) {
      const sock = openClients.pop();
      if (sock) sock.disconnect();
    }
    await new Promise((r) => setTimeout(r, 30));
  });

  afterAll(async () => {
    await Promise.all([
      User.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
    ]);
    await mongoose.disconnect();
    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
    });
  });

  it("blocks removed member REST operations with 403, evicts all sockets from the room, and never delivers post-removal messages", async () => {
    const alice = await createUserWithToken({
      name: "Alice Admin",
      email: "alice-rem@example.com",
      username: "alicerem",
    });
    const bob = await createUserWithToken({
      name: "Bob Removed",
      email: "bob-rem@example.com",
      username: "bobrem",
    });
    const carol = await createUserWithToken({
      name: "Carol Stay",
      email: "carol-rem@example.com",
      username: "carolrem",
    });

    const aliceId = alice.user._id.toString();
    const bobId = bob.user._id.toString();
    const carolId = carol.user._id.toString();

    const { conversation: group } = await createGroup(aliceId, {
      name: "Private Security Group",
      participants: [bobId, carolId],
    });
    const groupId = group!._id.toString();

    // Seed pre-removal messages (including one owned by Bob and one by Alice)
    const aliceInitialMsg = await sendMessage({
      conversationId: groupId,
      userId: aliceId,
      text: "Welcome Bob before removal",
    });
    const bobOwnMsg = await sendMessage({
      conversationId: groupId,
      userId: bobId,
      text: "Bob initial note",
    });

    // Connect two tabs for Bob and one for Carol
    const [bobTab1, bobTab2, carolTab] = await Promise.all([
      connectClient(bob.accessToken),
      connectClient(bob.accessToken),
      connectClient(carol.accessToken),
    ]);

    const bob1NewMessages: Array<{ text?: string }> = [];
    const bob2NewMessages: Array<{ text?: string }> = [];
    const bob1RoomEvents: Array<{ type: string; payload: unknown }> = [];
    const bob2RoomEvents: Array<{ type: string; payload: unknown }> = [];
    const carolNewMessages: Array<{ text?: string }> = [];

    for (const sock of [bobTab1, bobTab2]) {
      expect((await emitWithAck(sock, SocketEvent.CHAT_JOIN_CONVERSATION, { conversationId: groupId })).ok).toBe(true);
    }
    expect((await emitWithAck(carolTab, SocketEvent.CHAT_JOIN_CONVERSATION, { conversationId: groupId })).ok).toBe(true);

    bobTab1.on(SocketEvent.CHAT_NEW_MESSAGE, (m) => bob1NewMessages.push(m));
    bobTab2.on(SocketEvent.CHAT_NEW_MESSAGE, (m) => bob2NewMessages.push(m));
    carolTab.on(SocketEvent.CHAT_NEW_MESSAGE, (m) => carolNewMessages.push(m));

    for (const ev of [
      SocketEvent.CHAT_TYPING,
      SocketEvent.CHAT_MESSAGE_REACTED,
      SocketEvent.CHAT_MESSAGE_EDITED,
      SocketEvent.CHAT_MESSAGE_DELETED,
      SocketEvent.CHAT_MESSAGES_READ,
    ]) {
      bobTab1.on(ev, (payload) => bob1RoomEvents.push({ type: ev, payload }));
      bobTab2.on(ev, (payload) => bob2RoomEvents.push({ type: ev, payload }));
    }

    // Admin Alice removes Bob over HTTP API
    const removeRes = await request(app)
      .delete(`/api/conversation/${groupId}/participants/${bobId}`)
      .set("Authorization", `Bearer ${alice.accessToken}`);
    expect(removeRes.status).toBe(200);

    await new Promise((r) => setTimeout(r, 80));

    // (a) Removed member HTTP endpoints all return 403 Forbidden
    const [
      fetchRes,
      sendRes,
      reactRes,
      mediaImgRes,
      mediaFilesRes,
      markReadRes,
      editRes,
      deleteRes,
    ] = await Promise.all([
      request(app)
        .get(`/api/messages/${groupId}`)
        .set("Authorization", `Bearer ${bob.accessToken}`),
      request(app)
        .post(`/api/messages/${groupId}`)
        .set("Authorization", `Bearer ${bob.accessToken}`)
        .send({ text: "Sneaking message back in" }),
      request(app)
        .post(`/api/messages/${aliceInitialMsg._id.toString()}/react`)
        .set("Authorization", `Bearer ${bob.accessToken}`)
        .send({ emoji: "👍" }),
      request(app)
        .get(`/api/messages/${groupId}/media?kind=media`)
        .set("Authorization", `Bearer ${bob.accessToken}`),
      request(app)
        .get(`/api/messages/${groupId}/media?kind=files`)
        .set("Authorization", `Bearer ${bob.accessToken}`),
      request(app)
        .post(`/api/messages/${groupId}/read`)
        .set("Authorization", `Bearer ${bob.accessToken}`),
      request(app)
        .patch(`/api/messages/${bobOwnMsg._id.toString()}`)
        .set("Authorization", `Bearer ${bob.accessToken}`)
        .send({ text: "Edited after kick" }),
      request(app)
        .delete(`/api/messages/${bobOwnMsg._id.toString()}`)
        .set("Authorization", `Bearer ${bob.accessToken}`),
    ]);

    for (const res of [
      fetchRes,
      sendRes,
      reactRes,
      mediaImgRes,
      mediaFilesRes,
      markReadRes,
      editRes,
      deleteRes,
    ]) {
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("UNAUTHORIZED");
    }

    // (b) Both of Bob's sockets are evicted and cannot rejoin or emit typing
    for (const sock of [bobTab1, bobTab2]) {
      const rejoinAck = await emitWithAck(sock, SocketEvent.CHAT_JOIN_CONVERSATION, {
        conversationId: groupId,
      });
      expect(rejoinAck.ok).toBe(false);

      const typingAck = await emitWithAck(sock, SocketEvent.CHAT_TYPING_START, {
        conversationId: groupId,
      });
      expect(typingAck.ok).toBe(false);

      const readAck = await emitWithAck(sock, SocketEvent.CHAT_MARK_READ, {
        conversationId: groupId,
      });
      expect(readAck.ok).toBe(false);
    }

    // Clear anything observed up to the moment of removal (CONVERSATION_REMOVED was not added to bobRoomEvents)
    bob1RoomEvents.length = 0;
    bob2RoomEvents.length = 0;

    // Remaining members exchange new sensitive message, react, edit, delete, and type
    const postRemovalSecret = "Confidential Q4 budget after Bob left 99182";
    const postRemovalMsg = await sendMessage({
      conversationId: groupId,
      userId: aliceId,
      text: postRemovalSecret,
    });
    await request(app)
      .post(`/api/messages/${postRemovalMsg._id.toString()}/react`)
      .set("Authorization", `Bearer ${carol.accessToken}`)
      .send({ emoji: "🔒" });
    await editMessage(
      postRemovalMsg._id.toString(),
      aliceId,
      `${postRemovalSecret} (edited)`,
    );
    await deleteMessage(aliceInitialMsg._id.toString(), aliceId);
    await emitWithAck(carolTab, SocketEvent.CHAT_TYPING_START, {
      conversationId: groupId,
    });

    await new Promise((r) => setTimeout(r, 120));

    // Remaining member Carol received the new message; Bob's tabs received zero live events or new messages
    expect(carolNewMessages.some((m) => m.text === postRemovalSecret)).toBe(true);
    expect(bob1NewMessages).toHaveLength(0);
    expect(bob2NewMessages).toHaveLength(0);
    expect(bob1RoomEvents).toHaveLength(0);
    expect(bob2RoomEvents).toHaveLength(0);

    // (c) Conversation listing & message history never return the group or post-removal secret to Bob
    const bobListRes = await request(app)
      .get("/api/conversation")
      .set("Authorization", `Bearer ${bob.accessToken}`);
    expect(bobListRes.status).toBe(200);
    expect(bobListRes.body.data.conversations).toEqual([]);
    expect(JSON.stringify(bobListRes.body)).not.toContain(postRemovalSecret);

    const bobPostFetch = await request(app)
      .get(`/api/messages/${groupId}`)
      .set("Authorization", `Bearer ${bob.accessToken}`);
    expect(bobPostFetch.status).toBe(403);
    expect(JSON.stringify(bobPostFetch.body)).not.toContain(postRemovalSecret);
  });
});
