import { useEffect, useRef } from "react";
import { useChatStore } from "@/store/chat";
import type { PopulatedMessage } from "@/types/chat";

type UseReadCursorOptions = {
  conversationId: string | null;
  currentUserId?: string;
  messages: PopulatedMessage[];
  enabled?: boolean;
};

export function useReadCursor({
  conversationId,
  currentUserId,
  messages,
  enabled = true,
}: UseReadCursorOptions) {
  const markConversationRead = useChatStore((s) => s.markConversationRead);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const lastMarkedRef = useRef<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled || !conversationId || !currentUserId) return;

    observerRef.current?.disconnect();

    observerRef.current = new IntersectionObserver(
      (entries) => {
        let newestIncoming: PopulatedMessage | null = null;

        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = entry.target.getAttribute("data-message-id");
          const senderId = entry.target.getAttribute("data-sender-id");
          if (!id || senderId === currentUserId) continue;

          const msg = messages.find((m) => m._id === id);
          if (!msg) continue;
          if (
            !newestIncoming ||
            new Date(msg.createdAt).getTime() >
              new Date(newestIncoming.createdAt).getTime()
          ) {
            newestIncoming = msg;
          }
        }

        if (!newestIncoming) return;
        if (lastMarkedRef.current === newestIncoming._id) return;

        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
          lastMarkedRef.current = newestIncoming!._id;
          markConversationRead(conversationId);
        }, 400);
      },
      { root: null, threshold: 0.6 }
    );

    return () => {
      observerRef.current?.disconnect();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [conversationId, currentUserId, enabled, markConversationRead, messages]);

  const observe = (element: HTMLElement | null) => {
    if (element && observerRef.current) {
      observerRef.current.observe(element);
    }
  };

  const unobserve = (element: HTMLElement | null) => {
    if (element && observerRef.current) {
      observerRef.current.unobserve(element);
    }
  };

  return { observe, unobserve };
}
