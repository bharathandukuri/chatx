import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import { type ChatStore } from "@/types/chat";
import { createConversationsSlice } from "./conversations.slice";
import { createMessagesSlice } from "./messages.slice";

export const useChatStore = create<ChatStore>()(
  subscribeWithSelector((set, get, store) => ({
    ...createConversationsSlice(set, get, store),
    ...createMessagesSlice(set, get, store),
    reset: () => {
      set({
        conversations: [],
        isLoadingConversations: false,
        messages: {},
        activeConversationId: null,
        currentUserId: null,
      });
    },
  }))
);

export default useChatStore;
