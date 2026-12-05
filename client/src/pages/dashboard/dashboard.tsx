import { useEffect, useMemo, useRef, useState } from "react";
import { useGetMe } from "@/api/hooks/user";
import { useChatSocket } from "@/hooks/use-chat-socket";
import { cn } from "@/lib/utils";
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

  function handleSettingsClick() {
    navigate("/settings");
  }

  async function handleLogout() {
    await logout();
    navigate("/auth/login", { replace: true });
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background md:flex-row">
      <AppNav
        variant="sidebar"
        onChatsClick={handleChatsClick}
        currentUser={currentUser}
        onSettingsClick={handleSettingsClick}
        onLogout={handleLogout}
        inert={isDetailOverlayOpen}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col md:flex-row">
        <aside
          aria-label="Conversations"
          inert={isDetailOverlayOpen}
          aria-hidden={isDetailOverlayOpen || undefined}
          className={cn(
            "conv-sidebar-width flex min-h-0 min-w-0 shrink-0 flex-col border-border bg-sidebar md:border-r",
            showChatOnMobile ? "hidden md:flex" : "flex flex-1 md:flex-none"
          )}
        >
          <ChatsPanel
            currentUserId={currentUser?._id}
            filter={filter}
            setFilter={setFilter}
            setNewGroupOpen={setNewGroupOpen}
            setNewDmOpen={setNewDmOpen}
            onSelectConversation={(id) => navigate(getChatPath(id))}
          />
        </aside>

        <main
          className={cn(
            "min-h-0 min-w-0 flex-1 flex-col bg-chat-canvas",
            showChatOnMobile ? "flex" : "hidden md:flex"
          )}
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
      </div>

      {!showChatOnMobile && (
        <AppNav
          variant="bottom"
          onChatsClick={handleChatsClick}
          onSettingsClick={handleSettingsClick}
          currentUser={currentUser}
          onLogout={handleLogout}
          inert={isDetailOverlayOpen}
        />
      )}

      <NewDmDialog open={newDmOpen} onOpenChange={setNewDmOpen} />
      <NewGroupDialog open={newGroupOpen} onOpenChange={setNewGroupOpen} />
    </div>
  );
}
