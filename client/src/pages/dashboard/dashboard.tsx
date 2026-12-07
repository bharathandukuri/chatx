import { useEffect, useMemo, useRef, useState } from "react";
import { useGetMe } from "@/api/hooks/user";
import { useChatSocket } from "@/hooks/use-chat-socket";
import { useIsMobileViewport } from "@/hooks/use-media-query";
import { toPublicUser } from "@/lib/chat-utils";
import {
  CHAT_BASE_PATH,
  getChatPath,
  resolveChatRouteState,
  resolveTabForConversation,
} from "@/lib/chat-routes";
import { AppNav } from "@/pages/dashboard/app-nav";
import { ChatWindow } from "@/pages/dashboard/chat-window";
import { ChatsPanel } from "@/pages/dashboard/chats-panel";
import { NewDmDialog } from "@/pages/dashboard/new-dm-dialog";
import { NewGroupDialog } from "@/pages/dashboard/new-group-dialog";
import { useChatStore } from "@/store/chat";
import useAuth from "@/context/auth.context";
import type { ConversationFilter, PublicUser } from "@/types/chat";
import { useNavigate, useParams } from "react-router-dom";

export default function DashboardPage() {
  const [filter, setFilter] = useState<ConversationFilter>("all");
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [newDmOpen, setNewDmOpen] = useState(false);
  const [isDetailOverlayOpen, setIsDetailOverlayOpen] = useState(false);
  const { data: meData } = useGetMe();
  const { logout } = useAuth();
  const { conversationId: routeConversationId } = useParams<{
    conversationId?: string;
  }>();
  const syncedRouteIdRef = useRef<string | null>(null);
  const isMobile = useIsMobileViewport();

  useChatSocket();

  const fetchConversations = useChatStore((s) => s.fetchConversations);
  const conversations = useChatStore((state) => state.conversations);
  const isLoadingConversations = useChatStore(
    (state) => state.isLoadingConversations
  );
  const hasLoadedConversations = useChatStore(
    (state) => state.hasLoadedConversations
  );
  const activeConversationId = useChatStore(
    (state) => state.activeConversationId
  );
  const setActiveConversation = useChatStore(
    (state) => state.setActiveConversation
  );

  const currentUser: PublicUser | null = meData?.data?.user
    ? toPublicUser(meData.data.user)
    : null;

  const routeState = useMemo(
    () =>
      resolveChatRouteState({
        routeConversationId,
        conversations,
        hasLoadedConversations,
        isLoadingConversations,
      }),
    [
      routeConversationId,
      conversations,
      hasLoadedConversations,
      isLoadingConversations,
    ]
  );

  const activeConversation =
    routeState.status === "ready" ? routeState.conversation : null;

  const showChatOnMobile = Boolean(routeConversationId);

  const navigate = useNavigate();
  const setCurrentUserId = useChatStore((s) => s.setCurrentUserId);

  useEffect(() => {
    if (currentUser?._id) {
      setCurrentUserId(currentUser._id);
    }
  }, [currentUser?._id, setCurrentUserId]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    if (routeState.status === "ready") {
      if (activeConversationId !== routeState.conversation._id) {
        setActiveConversation(routeState.conversation._id);
      }
      if (syncedRouteIdRef.current !== routeState.conversation._id) {
        syncedRouteIdRef.current = routeState.conversation._id;
        setFilter((current) =>
          resolveTabForConversation(current, routeState.conversation, "all")
        );
      }
      return;
    }

    if (routeState.status === "idle" || routeState.status === "not_found") {
      syncedRouteIdRef.current = null;
      if (activeConversationId !== null) {
        setActiveConversation(null);
      }
    }
  }, [routeState, activeConversationId, setActiveConversation]);

  useEffect(() => {
    return () => {
      useChatStore.getState().revokeAllBlobUrls();
    };
  }, []);

  function handleChatsClick() {
    setFilter("all");
  }

  async function handleLogout() {
    await logout();
    navigate("/auth/login", { replace: true });
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-background md:flex-row">
      {activeConversation && (
        <a
          href="#message-log"
          onClick={(event) => {
            event.preventDefault();
            document.getElementById("message-log")?.focus();
          }}
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-(--z-toast) focus:rounded-lg focus:border focus:border-border focus:bg-popover focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-lg focus:ring-2 focus:ring-ring focus:outline-none"
        >
          Skip to messages
        </a>
      )}

      <AppNav
        onChatsClick={handleChatsClick}
        currentUser={currentUser}
        onLogout={handleLogout}
        inert={isDetailOverlayOpen}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col md:flex-row">
        {isMobile ? (
          showChatOnMobile ? (
            <main
              id="main-content"
              tabIndex={-1}
              aria-label="Conversation messages"
              className="flex min-h-0 min-w-0 flex-1 flex-col bg-chat-canvas outline-none"
            >
              <ChatWindow
                conversation={activeConversation}
                currentUser={currentUser}
                routeStatus={routeState.status}
                hasConversations={conversations.length > 0}
                onBack={() => navigate(CHAT_BASE_PATH)}
                onStartDm={() => setNewDmOpen(true)}
                onCreateGroup={() => setNewGroupOpen(true)}
                onDetailOverlayChange={setIsDetailOverlayOpen}
                useH1Heading
              />
            </main>
          ) : (
            <main
              id="main-content"
              tabIndex={-1}
              aria-label="Conversations"
              className="flex min-h-0 min-w-0 flex-1 flex-col bg-sidebar outline-none"
            >
              <ChatsPanel
                currentUserId={currentUser?._id}
                currentUser={currentUser}
                onLogout={handleLogout}
                filter={filter}
                setFilter={setFilter}
                setNewGroupOpen={setNewGroupOpen}
                setNewDmOpen={setNewDmOpen}
                onSelectConversation={(id) => navigate(getChatPath(id))}
              />
            </main>
          )
        ) : (
          <>
            <aside
              aria-label="Conversations"
              inert={isDetailOverlayOpen}
              aria-hidden={isDetailOverlayOpen || undefined}
              className="conv-sidebar-width flex min-h-0 min-w-0 shrink-0 flex-col border-r border-border bg-sidebar"
            >
              <ChatsPanel
                currentUserId={currentUser?._id}
                currentUser={currentUser}
                onLogout={handleLogout}
                filter={filter}
                setFilter={setFilter}
                setNewGroupOpen={setNewGroupOpen}
                setNewDmOpen={setNewDmOpen}
                onSelectConversation={(id) => navigate(getChatPath(id))}
              />
            </aside>

            <main
              id="main-content"
              tabIndex={-1}
              aria-label="Conversation messages"
              className="flex min-h-0 min-w-0 flex-1 flex-col bg-chat-canvas outline-none"
            >
              <ChatWindow
                conversation={activeConversation}
                currentUser={currentUser}
                routeStatus={routeState.status}
                hasConversations={conversations.length > 0}
                onBack={() => navigate(CHAT_BASE_PATH)}
                onStartDm={() => setNewDmOpen(true)}
                onCreateGroup={() => setNewGroupOpen(true)}
                onDetailOverlayChange={setIsDetailOverlayOpen}
              />
            </main>
          </>
        )}
      </div>

      <NewDmDialog open={newDmOpen} onOpenChange={setNewDmOpen} />
      <NewGroupDialog open={newGroupOpen} onOpenChange={setNewGroupOpen} />
    </div>
  );
}
