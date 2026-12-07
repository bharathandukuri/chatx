import { useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { computeInboxUnreadBadge } from "@/lib/nav-utils";
import { getRouteDocumentTitle } from "@/lib/route-titles";
import { useChatStore } from "@/store/chat";

/**
 * Synchronizes `document.title` for every route and keeps unread inbox counts
 * reflected accurately while browsing `/chat` routes.
 */
export function useRouteTitle(): void {
  const { pathname } = useLocation();
  const conversations = useChatStore((s) => s.conversations);
  const currentUserId = useChatStore((s) => s.currentUserId);
  const mutedConversationIds = useChatStore((s) => s.mutedConversationIds);

  const badge = useMemo(
    () =>
      computeInboxUnreadBadge(
        conversations,
        currentUserId ?? "",
        mutedConversationIds
      ),
    [conversations, currentUserId, mutedConversationIds]
  );

  useEffect(() => {
    document.title = getRouteDocumentTitle(pathname, badge);
  }, [pathname, badge]);
}
