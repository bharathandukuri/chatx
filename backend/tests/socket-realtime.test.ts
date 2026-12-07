import http from "node:http";
import type { AddressInfo } from "node:net";
import mongoose from "mongoose";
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

const { REALTIME_MONGO_URI } = vi.hoisted(() => {
  const mongoUri = "mongodb://127.0.0.1:27017/chatx-realtime-test";
  process.env.MONGO_URI = mongoUri;
  return { REALTIME_MONGO_URI: mongoUri };
});

import app from "@/app";
import { Conversation } from "@/models/conversation.model";
import { Message } from "@/models/message.model";
import { User } from "@/models/user.model";
import {
  addParticipant,
  createGroup,
  createOrGetDm,
  deleteConversation,
  removeParticipant,
} from "@/services/conversation";
import { deleteMessage, editMessage, sendMessage } from "@/services/message";
import {
  clearAllPresenceTimers,
  clearUserPresence,
  DEFAULT_OFFLINE_GRACE_MS,
  resetAllPresence,
  setPresenceOfflineGraceMs,
} from "@/services/presence.service";
import { initSocket, SocketEvent } from "@/socket";
import { generateAccessToken, generateRefreshToken } from "@/utils/jwt";
import { hashToken } from "@/utils/hash";

let httpServer: http.Server;
let ioServer: ReturnType<typeof initSocket>;
let baseUrl: string;
const openClients: ClientSocket[] = [];

async function createUserWithToken(params: {
  name: string;
  email: string;
  username: string;
  privacyOnlineStatus?: "everyone" | "conversations" | "nobody";
  privacyLastSeen?: "everyone" | "conversations" | "nobody";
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
    privacyOnlineStatus: params.privacyOnlineStatus ?? "everyone",
    privacyLastSeen: params.privacyLastSeen ?? "everyone",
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

async function connectClient(token: string): Promise<ClientSocket> {
  const client = createClient(baseUrl, {
    auth: { token },
    transports: ["websocket"],
    forceNew: true,
    reconnection: false,
  });
  openClients.push(client);
  await new Promise<void>((resolve, reject) => {
    client.once("connect", () => resolve());
    client.once("connect_error", (err) => reject(err));
  });
  return client;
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

describe("Socket realtime authorization and validation", () => {
  beforeAll(async () => {
    assertTestDatabaseUri(REALTIME_MONGO_URI);
    await mongoose.connect(REALTIME_MONGO_URI);
    httpServer = http.createServer(app);
    ioServer = initSocket(httpServer);
    await new Promise<void>((resolve) => {
      httpServer.listen(0, "127.0.0.1", () => resolve());
    });
    const addr = httpServer.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
    ]);
  });

  afterEach(async () => {
    clearAllPresenceTimers();
    setPresenceOfflineGraceMs(DEFAULT_OFFLINE_GRACE_MS);
    while (openClients.length > 0) {
      const client = openClients.pop();
      if (client && client.connected) {
        client.disconnect();
      }
    }
    await new Promise((r) => setTimeout(r, 80));
    clearAllPresenceTimers();
    const users = await User.find({}).select("_id");
    for (const u of users) {
      clearUserPresence(u._id.toString());
    }
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      ioServer.close(() => resolve());
    });
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
  });

  it("rejects non-participants and malformed payloads on join and typing, while allowing valid room typing", async () => {
    const alice = await createUserWithToken({
      name: "Alice",
      email: "alice-sock@example.com",
      username: "alicesock",
    });
    const bob = await createUserWithToken({
      name: "Bob",
      email: "bob-sock@example.com",
      username: "bobsock",
    });
    const mallory = await createUserWithToken({
      name: "Mallory",
      email: "mallory-sock@example.com",
      username: "mallorysock",
    });

    const dm = await Conversation.create({
      participants: [alice.user._id, bob.user._id],
      isGroup: false,
    });
    const dmId = dm._id.toString();

    const [aliceTab1, aliceTab2, bobClient, malloryClient] = await Promise.all([
      connectClient(alice.accessToken),
      connectClient(alice.accessToken),
      connectClient(bob.accessToken),
      connectClient(mallory.accessToken),
    ]);

    // Wait briefly so initial server registration finishes joining existing rooms
    await new Promise((r) => setTimeout(r, 80));

    // Malformed conversationId rejected
    const invalidJoin = await emitWithAck(
      malloryClient,
      SocketEvent.CHAT_JOIN_CONVERSATION,
      { conversationId: "not-an-object-id" },
    );
    expect(invalidJoin.ok).toBe(false);

    // Non-participant rejected from joining DM room
    const unauthorizedJoin = await emitWithAck(
      malloryClient,
      SocketEvent.CHAT_JOIN_CONVERSATION,
      { conversationId: dmId },
    );
    expect(unauthorizedJoin.ok).toBe(false);

    // Non-participant typing rejected (not in room)
    const unauthorizedTyping = await emitWithAck(
      malloryClient,
      SocketEvent.CHAT_TYPING_START,
      { conversationId: dmId },
    );
    expect(unauthorizedTyping.ok).toBe(false);

    // Track typing events received by Bob and Mallory
    const bobTypingEvents: Array<{
      conversationId: string;
      userId: string;
      isTyping: boolean;
    }> = [];
    const malloryTypingEvents: unknown[] = [];

    bobClient.on(SocketEvent.CHAT_TYPING, (payload) => {
      bobTypingEvents.push(payload);
    });
    malloryClient.on(SocketEvent.CHAT_TYPING, (payload) => {
      malloryTypingEvents.push(payload);
    });

    // Participant Alice starts typing on Tab 1
    const joinAck = await emitWithAck(
      aliceTab1,
      SocketEvent.CHAT_JOIN_CONVERSATION,
      { conversationId: dmId },
    );
    expect(joinAck.ok).toBe(true);

    const startAck = await emitWithAck(aliceTab1, SocketEvent.CHAT_TYPING_START, {
      conversationId: dmId,
    });
    expect(startAck.ok).toBe(true);

    await new Promise((r) => setTimeout(r, 80));
    expect(malloryTypingEvents).toHaveLength(0);
    expect(bobTypingEvents).toEqual([
      {
        conversationId: dmId,
        userId: alice.user._id.toString(),
        isTyping: true,
      },
    ]);

    // Closing Alice's idle second tab must not cancel Tab 1's active typing state
    aliceTab2.disconnect();
    await new Promise((r) => setTimeout(r, 80));
    expect(bobTypingEvents).toHaveLength(1);

    // Explicitly stopping typing emits isTyping: false cleanly
    const stopAck = await emitWithAck(aliceTab1, SocketEvent.CHAT_TYPING_STOP, {
      conversationId: dmId,
    });
    expect(stopAck.ok).toBe(true);

    await new Promise((r) => setTimeout(r, 80));
    expect(bobTypingEvents).toHaveLength(2);
    expect(bobTypingEvents[1]).toEqual({
      conversationId: dmId,
      userId: alice.user._id.toString(),
      isTyping: false,
    });
  });

  it("syncs socket rooms and emits lifecycle events on DM create, group create, add/remove member, and delete", async () => {
    const alice = await createUserWithToken({
      name: "Alice",
      email: "alice-room@example.com",
      username: "aliceroom",
    });
    const bob = await createUserWithToken({
      name: "Bob",
      email: "bob-room@example.com",
      username: "bobroom",
    });
    const carol = await createUserWithToken({
      name: "Carol",
      email: "carol-room@example.com",
      username: "carolroom",
    });

    const [aliceClient, bobClient, carolClient] = await Promise.all([
      connectClient(alice.accessToken),
      connectClient(bob.accessToken),
      connectClient(carol.accessToken),
    ]);

    const bobCreated: Array<{ _id: string; isGroup: boolean }> = [];
    const carolCreated: Array<{ _id: string; isGroup: boolean }> = [];
    const aliceUpdated: Array<{ _id: string; participants: unknown[] }> = [];
    const carolRemoved: Array<{ conversationId: string }> = [];
    const aliceRemoved: Array<{ conversationId: string }> = [];
    const bobRemoved: Array<{ conversationId: string }> = [];
    const carolTypingReceived: unknown[] = [];

    bobClient.on(SocketEvent.CONVERSATION_CREATED, (conv) => {
      bobCreated.push(conv);
    });
    carolClient.on(SocketEvent.CONVERSATION_CREATED, (conv) => {
      carolCreated.push(conv);
    });
    aliceClient.on(SocketEvent.CONVERSATION_UPDATED, (conv) => {
      aliceUpdated.push(conv);
    });
    carolClient.on(SocketEvent.CONVERSATION_REMOVED, (payload) => {
      carolRemoved.push(payload);
    });
    aliceClient.on(SocketEvent.CONVERSATION_REMOVED, (payload) => {
      aliceRemoved.push(payload);
    });
    bobClient.on(SocketEvent.CONVERSATION_REMOVED, (payload) => {
      bobRemoved.push(payload);
    });
    carolClient.on(SocketEvent.CHAT_TYPING, (payload) => {
      carolTypingReceived.push(payload);
    });

    // 1. New DM joins both sockets and emits CONVERSATION_CREATED
    const { conversation: dm } = await createOrGetDm(
      alice.user._id.toString(),
      bob.user._id.toString(),
    );
    await new Promise((r) => setTimeout(r, 80));
    expect(bobCreated.some((c) => c._id === dm!._id.toString())).toBe(true);

    // 2. Group creation joins Alice + Bob immediately (Alice can type right away)
    const { conversation: group } = await createGroup(alice.user._id.toString(), {
      name: "Project Sync",
      participants: [bob.user._id.toString()],
    });
    const groupId = group!._id.toString();
    await new Promise((r) => setTimeout(r, 80));
    expect(bobCreated.some((c) => c._id === groupId)).toBe(true);

    // 3. Adding Carol while online joins her room immediately and delivers conversation:created
    await addParticipant(
      groupId,
      alice.user._id.toString(),
      carol.user._id.toString(),
    );
    await new Promise((r) => setTimeout(r, 80));
    expect(carolCreated.some((c) => c._id === groupId)).toBe(true);
    expect(aliceUpdated.some((c) => c._id === groupId)).toBe(true);

    // Carol immediately receives typing inside the new group without reconnecting
    const carolTypingAck = await emitWithAck(
      aliceClient,
      SocketEvent.CHAT_TYPING_START,
      { conversationId: groupId },
    );
    expect(carolTypingAck.ok).toBe(true);
    await new Promise((r) => setTimeout(r, 80));
    expect(carolTypingReceived).toHaveLength(1);

    // 4. Removing Carol kicks her out of the room and stops typing delivery immediately
    await removeParticipant(
      groupId,
      alice.user._id.toString(),
      carol.user._id.toString(),
    );
    await new Promise((r) => setTimeout(r, 80));
    expect(carolRemoved).toEqual([{ conversationId: groupId }]);

    // Carol's subsequent typing attempt in the removed group fails cleanly
    const removedCarolTypingAck = await emitWithAck(
      carolClient,
      SocketEvent.CHAT_TYPING_START,
      { conversationId: groupId },
    );
    expect(removedCarolTypingAck.ok).toBe(false);

    // Further typing from Alice never reaches removed Carol
    await emitWithAck(aliceClient, SocketEvent.CHAT_TYPING_START, {
      conversationId: groupId,
    });
    await new Promise((r) => setTimeout(r, 80));
    expect(carolTypingReceived).toHaveLength(1);

    // 5. Deleting the group notifies remaining members and vacates the room
    await deleteConversation(alice.user._id.toString(), groupId);
    await new Promise((r) => setTimeout(r, 80));
    expect(aliceRemoved).toEqual([{ conversationId: groupId }]);
    expect(bobRemoved).toEqual([{ conversationId: groupId }]);

    const deletedTypingAck = await emitWithAck(
      aliceClient,
      SocketEvent.CHAT_TYPING_START,
      { conversationId: groupId },
    );
    expect(deletedTypingAck.ok).toBe(false);
  });

  it("delivers chat:new_message, chat:message_edited, and chat:message_deleted across all sender and peer tabs", async () => {
    const alice = await createUserWithToken({
      name: "Alice",
      email: "alice-multi@example.com",
      username: "alicemulti",
    });
    const bob = await createUserWithToken({
      name: "Bob",
      email: "bob-multi@example.com",
      username: "bobmulti",
    });

    const dm = await Conversation.create({
      participants: [alice.user._id, bob.user._id],
      isGroup: false,
    });
    const dmId = dm._id.toString();

    const [aliceTab1, aliceTab2, bobTab] = await Promise.all([
      connectClient(alice.accessToken),
      connectClient(alice.accessToken),
      connectClient(bob.accessToken),
    ]);

    await new Promise((r) => setTimeout(r, 80));

    const tab1Messages: Array<{ _id: string; localId?: string; text?: string }> = [];
    const tab2Messages: Array<{ _id: string; localId?: string; text?: string }> = [];
    const bobMessages: Array<{ _id: string; localId?: string; text?: string }> = [];
    const tab2Edits: Array<{ _id: string; text?: string; isEdited?: boolean }> = [];
    const bobDeletes: Array<{ _id: string; isDeleted?: boolean; text?: string }> = [];

    aliceTab1.on(SocketEvent.CHAT_NEW_MESSAGE, (msg) => tab1Messages.push(msg));
    aliceTab2.on(SocketEvent.CHAT_NEW_MESSAGE, (msg) => tab2Messages.push(msg));
    bobTab.on(SocketEvent.CHAT_NEW_MESSAGE, (msg) => bobMessages.push(msg));
    aliceTab2.on(SocketEvent.CHAT_MESSAGE_EDITED, (msg) => tab2Edits.push(msg));
    bobTab.on(SocketEvent.CHAT_MESSAGE_DELETED, (msg) => bobDeletes.push(msg));

    const sent = await sendMessage({
      conversationId: dmId,
      userId: alice.user._id.toString(),
      text: "Hello multi-tab",
      localId: "loc-multi-1",
    });

    await new Promise((r) => setTimeout(r, 80));
    expect(tab1Messages).toHaveLength(1);
    expect(tab2Messages).toHaveLength(1);
    expect(bobMessages).toHaveLength(1);
    expect(tab2Messages[0]._id).toBe(sent._id.toString());
    expect(tab2Messages[0].localId).toBe("loc-multi-1");

    await editMessage(sent._id.toString(), alice.user._id.toString(), "Edited multi-tab");
    await new Promise((r) => setTimeout(r, 80));
    expect(tab2Edits).toHaveLength(1);
    expect(tab2Edits[0].text).toBe("Edited multi-tab");
    expect(tab2Edits[0].isEdited).toBe(true);

    await deleteMessage(sent._id.toString(), alice.user._id.toString());
    await new Promise((r) => setTimeout(r, 80));
    expect(bobDeletes).toHaveLength(1);
    expect(bobDeletes[0].isDeleted).toBe(true);
    expect(bobDeletes[0].text).toBe("");
  });

  it("resets stale presence, debounces multi-tab offline without flicker, and filters blocked/non-shared/privacy peers", async () => {
    setPresenceOfflineGraceMs(150);

    const alice = await createUserWithToken({
      name: "Alice",
      email: "alice-pres@example.com",
      username: "alicepres",
    });
    const bob = await createUserWithToken({
      name: "Bob",
      email: "bob-pres@example.com",
      username: "bobpres",
    });
    const blockedPeer = await createUserWithToken({
      name: "Blocked",
      email: "blocked-pres@example.com",
      username: "blockedpres",
    });
    const stranger = await createUserWithToken({
      name: "Stranger",
      email: "stranger-pres@example.com",
      username: "strangerpres",
    });
    const hiddenLastSeen = await createUserWithToken({
      name: "HiddenLastSeen",
      email: "hidden-ls@example.com",
      username: "hiddenls",
      privacyOnlineStatus: "everyone",
      privacyLastSeen: "nobody",
    });

    // Simulate stale phantom online status after server crash
    await User.updateOne({ _id: alice.user._id }, { isOnline: true });
    await resetAllPresence();
    expect((await User.findById(alice.user._id))?.isOnline).toBe(false);

    // Block in both directions across shared conversations:
    // Alice shares a DM with Bob, a DM with blockedPeer (Alice blocked them),
    // and a DM with hiddenLastSeen. Stranger shares nothing with Alice.
    await User.updateOne(
      { _id: alice.user._id },
      { $addToSet: { blockedUsers: blockedPeer.user._id } },
    );
    await Conversation.create([
      { participants: [alice.user._id, bob.user._id], isGroup: false },
      { participants: [alice.user._id, blockedPeer.user._id], isGroup: false },
      {
        participants: [alice.user._id, hiddenLastSeen.user._id],
        isGroup: false,
      },
    ]);

    const bobClient = await connectClient(bob.accessToken);
    const blockedClient = await connectClient(blockedPeer.accessToken);
    const strangerClient = await connectClient(stranger.accessToken);

    const bobOnline: string[] = [];
    const bobOffline: Array<{ userId: string; lastSeenAt?: string | null }> = [];
    const blockedEvents: unknown[] = [];
    const strangerEvents: unknown[] = [];

    bobClient.on(SocketEvent.PRESENCE_ONLINE, ({ userId }) => {
      if (userId !== bob.user._id.toString()) bobOnline.push(userId);
    });
    bobClient.on(SocketEvent.PRESENCE_OFFLINE, (p) => {
      if (p.userId !== bob.user._id.toString()) bobOffline.push(p);
    });
    blockedClient.on(SocketEvent.PRESENCE_ONLINE, (p) => {
      if (p.userId === alice.user._id.toString()) blockedEvents.push(p);
    });
    blockedClient.on(SocketEvent.PRESENCE_OFFLINE, (p) => {
      if (p.userId === alice.user._id.toString()) blockedEvents.push(p);
    });
    strangerClient.on(SocketEvent.PRESENCE_ONLINE, (p) => {
      if (p.userId !== stranger.user._id.toString()) strangerEvents.push(p);
    });
    strangerClient.on(SocketEvent.PRESENCE_OFFLINE, (p) => {
      if (p.userId !== stranger.user._id.toString()) strangerEvents.push(p);
    });

    // Alice connects Tab 1 -> Bob receives 1 online event; blockedPeer & stranger receive 0
    const aliceTab1 = await connectClient(alice.accessToken);
    await new Promise((r) => setTimeout(r, 60));
    expect(bobOnline).toEqual([alice.user._id.toString()]);
    expect(blockedEvents).toHaveLength(0);
    expect(strangerEvents).toHaveLength(0);

    // Check blockedClient reconnect PRESENCE_SYNC never leaks Alice
    const syncPayload = await new Promise<{
      onlineUserIds: string[];
      lastSeenByUser: Record<string, string>;
    }>((resolve) => {
      const blockedTab2 = createClient(baseUrl, {
        auth: { token: blockedPeer.accessToken },
        transports: ["websocket"],
        forceNew: true,
        reconnection: false,
      });
      openClients.push(blockedTab2);
      blockedTab2.once(SocketEvent.PRESENCE_SYNC, (payload) => resolve(payload));
    });
    expect(syncPayload.onlineUserIds).not.toContain(alice.user._id.toString());

    // Alice connects Tab 2 -> Bob does not receive duplicate presence:online
    const aliceTab2 = await connectClient(alice.accessToken);
    await new Promise((r) => setTimeout(r, 60));
    expect(bobOnline).toEqual([alice.user._id.toString()]);

    // Disconnecting Tab 2 while Tab 1 stays up keeps Alice online even past grace period
    aliceTab2.disconnect();
    await new Promise((r) => setTimeout(r, 200));
    expect(bobOffline).toHaveLength(0);
    expect((await User.findById(alice.user._id))?.isOnline).toBe(true);

    // Disconnecting Tab 1 and reconnecting within grace window avoids offline flicker
    aliceTab1.disconnect();
    await new Promise((r) => setTimeout(r, 50));
    const aliceTab3 = await connectClient(alice.accessToken);
    await new Promise((r) => setTimeout(r, 180));
    expect(bobOffline).toHaveLength(0);
    expect(bobOnline).toEqual([alice.user._id.toString()]);
    expect((await User.findById(alice.user._id))?.isOnline).toBe(true);

    // Staying disconnected past grace window transitions Alice offline & notifies Bob only
    aliceTab3.disconnect();
    await new Promise((r) => setTimeout(r, 220));
    expect(bobOffline).toHaveLength(1);
    expect(bobOffline[0].userId).toBe(alice.user._id.toString());
    expect(typeof bobOffline[0].lastSeenAt).toBe("string");
    expect((await User.findById(alice.user._id))?.isOnline).toBe(false);
    expect(blockedEvents).toHaveLength(0);
    expect(strangerEvents).toHaveLength(0);

    // User with privacyOnlineStatus: everyone & privacyLastSeen: nobody still emits offline with null lastSeenAt
    const aliceWatchClient = await connectClient(alice.accessToken);
    const aliceWatchOffline: Array<{ userId: string; lastSeenAt?: string | null }> =
      [];
    aliceWatchClient.on(SocketEvent.PRESENCE_OFFLINE, (p) => {
      if (p.userId === hiddenLastSeen.user._id.toString()) {
        aliceWatchOffline.push(p);
      }
    });

    const hiddenClient = await connectClient(hiddenLastSeen.accessToken);
    await new Promise((r) => setTimeout(r, 60));
    hiddenClient.disconnect();
    await new Promise((r) => setTimeout(r, 220));
    expect(aliceWatchOffline).toEqual([
      { userId: hiddenLastSeen.user._id.toString(), lastSeenAt: null },
    ]);
  });
});
