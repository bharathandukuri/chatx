import { Server as SocketIOServer, Socket } from "socket.io";
import { User } from "@/models/user.model";
import {
  scheduleUserOffline,
  setUserOnline,
} from "@/services/presence.service";
import { getSharedConversationUserIds } from "@/utils/shared-conversation";
import { SocketEvent } from "../socket.events";

async function getPresenceVisibilityContext(userId: string): Promise<{
  privacyOnlineStatus: "everyone" | "conversations" | "nobody";
  privacyLastSeen: "everyone" | "conversations" | "nobody";
  eligibleSharedIds: string[];
  onlineRecipients: string[];
}> {
  const [user, usersWhoBlockedMe, sharedUserIds] = await Promise.all([
    User.findById(userId)
      .select("privacyOnlineStatus privacyLastSeen blockedUsers")
      .lean(),
    User.find({ blockedUsers: userId }).select("_id").lean(),
    getSharedConversationUserIds(userId),
  ]);

  if (!user) {
    return {
      privacyOnlineStatus: "everyone",
      privacyLastSeen: "everyone",
      eligibleSharedIds: [],
      onlineRecipients: [],
    };
  }

  const blockedSet = new Set<string>([
    ...(user.blockedUsers ?? []).map((id) => id.toString()),
    ...usersWhoBlockedMe.map((u) => u._id.toString()),
  ]);

  const eligibleSharedIds = sharedUserIds.filter((id) => !blockedSet.has(id));
  const privacyOnlineStatus = user.privacyOnlineStatus || "everyone";
  const privacyLastSeen = user.privacyLastSeen || "everyone";
  const onlineRecipients =
    privacyOnlineStatus === "nobody" ? [] : eligibleSharedIds;

  return {
    privacyOnlineStatus,
    privacyLastSeen,
    eligibleSharedIds,
    onlineRecipients,
  };
}

/**
 * Registers connection presence, targeted privacy/block-aware broadcasts to shared-conversation
 * peers, initial PRESENCE_SYNC state, and debounced multi-tab offline handling.
 */
export async function handlePresence(io: SocketIOServer, socket: Socket) {
  const userId = socket.data.userId as string;

  await socket.join(`user:${userId}`);

  socket.on("disconnect", () => {
    void scheduleUserOffline(userId, async (lastSeenAt) => {
      const ctx = await getPresenceVisibilityContext(userId);
      const offlineLastSeen =
        ctx.privacyLastSeen === "nobody" ? null : lastSeenAt.toISOString();

      for (const recipientId of ctx.onlineRecipients) {
        io.to(`user:${recipientId}`).emit(SocketEvent.PRESENCE_OFFLINE, {
          userId,
          lastSeenAt: offlineLastSeen,
        });
      }

      io.to(`user:${userId}`).emit(SocketEvent.PRESENCE_OFFLINE, {
        userId,
        lastSeenAt: lastSeenAt.toISOString(),
      });
    }).catch((err) => {
      console.error("Failed to handle socket disconnect presence:", err);
    });
  });

  const { becameOnline } = await setUserOnline(userId);
  if (socket.disconnected) return;

  const ctx = await getPresenceVisibilityContext(userId);
  if (socket.disconnected) return;

  if (becameOnline) {
    for (const recipientId of ctx.onlineRecipients) {
      io.to(`user:${recipientId}`).emit(SocketEvent.PRESENCE_ONLINE, {
        userId,
      });
    }
    io.to(`user:${userId}`).emit(SocketEvent.PRESENCE_ONLINE, { userId });
  }

  const peers =
    ctx.eligibleSharedIds.length > 0
      ? await User.find(
          { _id: { $in: ctx.eligibleSharedIds } },
          {
            isOnline: 1,
            privacyOnlineStatus: 1,
            privacyLastSeen: 1,
            lastSeenAt: 1,
          },
        ).lean()
      : [];

  if (socket.disconnected) return;

  const visibleOnlineIds: string[] = [userId];
  const visibleLastSeenMap: Record<string, string> = {};

  for (const peer of peers) {
    const peerId = peer._id.toString();
    const peerOnlineSetting = peer.privacyOnlineStatus || "everyone";
    if (peer.isOnline && peerOnlineSetting !== "nobody") {
      visibleOnlineIds.push(peerId);
    }

    const peerLastSeenSetting = peer.privacyLastSeen || "everyone";
    if (peerLastSeenSetting !== "nobody" && peer.lastSeenAt) {
      visibleLastSeenMap[peerId] = new Date(peer.lastSeenAt).toISOString();
    }
  }

  socket.emit(SocketEvent.PRESENCE_SYNC, {
    onlineUserIds: visibleOnlineIds,
    lastSeenByUser: visibleLastSeenMap,
  });
}
