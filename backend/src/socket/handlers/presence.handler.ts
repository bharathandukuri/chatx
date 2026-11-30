import { Server as SocketIOServer, Socket } from "socket.io";
import { SocketEvent } from "../socket.events";
import {
  getOnlineUserIds,
  isUserOnline,
  setUserOffline,
  setUserOnline,
} from "@/services/presence.service";
import { getSharedConversationUserIds } from "@/utils/shared-conversation";

async function getVisibleRecipients(
  userId: string,
  privacyField: "privacyOnlineStatus" | "privacyLastSeen",
): Promise<string[] | "all"> {
  const { User } = await import("@/models/user.model");
  const user = await User.findById(userId).select(privacyField);
  if (!user) return [];
  const setting = user[privacyField] || "everyone";

  if (setting === "nobody") {
    return [];
  }
  if (setting === "conversations") {
    return getSharedConversationUserIds(userId);
  }
  return "all";
}

export async function handlePresence(io: SocketIOServer, socket: Socket) {
  const userId = socket.data.userId as string;

  socket.join(`user:${userId}`);
  await setUserOnline(userId);

  const onlineRecipients = await getVisibleRecipients(
    userId,
    "privacyOnlineStatus",
  );
  if (onlineRecipients === "all") {
    io.emit(SocketEvent.PRESENCE_ONLINE, { userId });
  } else {
    onlineRecipients.forEach((rId) => {
      io.to(`user:${rId}`).emit(SocketEvent.PRESENCE_ONLINE, { userId });
    });
    io.to(`user:${userId}`).emit(SocketEvent.PRESENCE_ONLINE, { userId });
  }

  const onlineIds = await getOnlineUserIds();
  const { User } = await import("@/models/user.model");
  const allUsers = await User.find(
    { _id: { $in: onlineIds } },
    { privacyOnlineStatus: 1, privacyLastSeen: 1, lastSeenAt: 1 },
  );

  const AknownUserIds = new Set(await getSharedConversationUserIds(userId));

  const visibleOnlineIds: string[] = [];
  const visibleLastSeenMap: Record<string, string> = {};

  for (const u of allUsers) {
    const bId = u._id.toString();
    if (bId === userId) {
      visibleOnlineIds.push(bId);
      continue;
    }

    const onlineStatusSetting = u.privacyOnlineStatus || "everyone";
    let canSeeOnline = false;
    if (onlineStatusSetting === "everyone") {
      canSeeOnline = true;
    } else if (onlineStatusSetting === "conversations") {
      canSeeOnline = AknownUserIds.has(bId);
    }

    if (canSeeOnline) {
      visibleOnlineIds.push(bId);
    }

    const lastSeenSetting = u.privacyLastSeen || "everyone";
    let canSeeLastSeen = false;
    if (lastSeenSetting === "everyone") {
      canSeeLastSeen = true;
    } else if (lastSeenSetting === "conversations") {
      canSeeLastSeen = AknownUserIds.has(bId);
    }

    if (canSeeLastSeen && u.lastSeenAt) {
      visibleLastSeenMap[bId] = u.lastSeenAt.toISOString();
    }
  }

  socket.emit(SocketEvent.PRESENCE_SYNC, {
    onlineUserIds: visibleOnlineIds,
    lastSeenByUser: visibleLastSeenMap,
  });

  socket.on("disconnect", async () => {
    await setUserOffline(userId);
    if (!isUserOnline(userId)) {
      const u = await User.findById(userId).select("lastSeenAt");
      const lastSeenAt = u?.lastSeenAt
        ? (u.lastSeenAt as Date).toISOString()
        : new Date().toISOString();

      const lastSeenRecipients = await getVisibleRecipients(
        userId,
        "privacyLastSeen",
      );
      if (lastSeenRecipients === "all") {
        io.emit(SocketEvent.PRESENCE_OFFLINE, { userId, lastSeenAt });
      } else {
        lastSeenRecipients.forEach((rId) => {
          io.to(`user:${rId}`).emit(SocketEvent.PRESENCE_OFFLINE, {
            userId,
            lastSeenAt,
          });
        });
        io.to(`user:${userId}`).emit(SocketEvent.PRESENCE_OFFLINE, {
          userId,
          lastSeenAt,
        });
      }
    }
  });
}
