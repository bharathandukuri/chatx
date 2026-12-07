import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import { revokeSliceBlobUrls } from "@/lib/blob-urls";
import { clearAllDrafts } from "@/lib/draft-store";
import { type ChatStore } from "@/types/chat";
import { createConversationsSlice } from "./conversations.slice";
import { clearPendingReactionOps } from "./messages-events.slice";
import { clearPendingUploads, createMessagesSlice } from "./messages.slice";

export const useChatStore = create<ChatStore>()(
  subscribeWithSelector((set, get, store) => ({
    ...createConversationsSlice(set, get, store),
    ...createMessagesSlice(set, get, store),
    revokeAllBlobUrls: () => {
      set((state) => {
        revokeSliceBlobUrls(state.messages);
        const nextMessages: typeof state.messages = {};
        for (const [convId, slice] of Object.entries(state.messages)) {
          nextMessages[convId] = {
            ...slice,
            messages: slice.messages.map((m) =>
              m.attachments?.some((att) => att?.url?.startsWith("blob:"))
                ? {
                    ...m,
                    attachments: m.attachments.map((att) =>
                      att?.url?.startsWith("blob:") ? { ...att, url: "" } : att
                    ),
                  }
                : m
            ),
          };
        }
        return { messages: nextMessages };
      });
    },
    reset: () => {
      clearPendingUploads();
      clearPendingReactionOps();
      clearAllDrafts();
      revokeSliceBlobUrls(get().messages);
      set({
        conversations: [],
        isLoadingConversations: false,
        hasLoadedConversations: false,
        conversationsError: null,
        failedGroupAvatars: {},
        removedMemberGroupIds: [],
        messages: {},
        messageLoadErrors: {},
        activeConversationId: null,
        currentUserId: null,
        liveIncomingAnnouncement: null,
      });
    },
  }))
);

export default useChatStore;
