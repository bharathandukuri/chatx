import { useEffect, useMemo, useState } from "react";
import { useGetMe } from "@/api/hooks/user";
import { useChatSocket } from "@/hooks/use-chat-socket";
import { cn } from "@/lib/utils";
import { toPublicUser } from "@/lib/chat-utils";
import { AppNav } from "@/pages/dashboard/app-nav";
import { ChatWindow } from "@/pages/dashboard/chat-window";
import { ChatsPanel } from "@/pages/dashboard/chats-panel";
import { NewDmDialog } from "@/pages/dashboard/new-dm-dialog";
import { NewGroupDialog } from "@/pages/dashboard/new-group-dialog";
import { useChatStore } from "@/store/chat";
import useAuth from "@/context/auth.context";
import type { PublicUser } from "@/types/chat";
import { useNavigate } from "react-router-dom";

export default function DashboardPage() {
  const [filter, setFilter] = useState<"dm" | "groups">("dm");
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [newDmOpen, setNewDmOpen] = useState(false);
  const { data: meData } = useGetMe();
  const { logout } = useAuth();

  useChatSocket();

  const fetchConversations = useChatStore((s) => s.fetchConversations);
  const conversations = useChatStore((state) => state.conversations);
  const activeConversationId = useChatStore(
    (state) => state.activeConversationId
  );
  const setActiveConversation = useChatStore(
    (state) => state.setActiveConversation
  );

  const currentUser: PublicUser | null = meData?.data?.user
    ? toPublicUser(meData.data.user)
    : null;

  const activeConversation = useMemo(
    () =>
      conversations.find((item) => item._id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const showChatOnMobile = !!activeConversation;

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
    return () => {
      useChatStore.getState().revokeAllBlobUrls();
    };
  }, []);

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
        filter={filter}
        setFilter={setFilter}
        currentUser={currentUser}
        onSettingsClick={handleSettingsClick}
        onLogout={handleLogout}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col md:flex-row">
        <aside
          aria-label="Conversations"
          className={cn(
            "flex min-h-0 min-w-0 w-full shrink-0 flex-col border-border bg-sidebar md:w-[300px] md:border-r lg:w-80 xl:w-[340px]",
            showChatOnMobile ? "hidden md:flex" : "flex flex-1 md:flex-none"
          )}
        >
          <ChatsPanel
            currentUserId={currentUser?._id}
            filter={filter}
            setNewGroupOpen={setNewGroupOpen}
            setNewDmOpen={setNewDmOpen}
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
            onBack={() => setActiveConversation(null)}
          />
        </main>
      </div>

      {!showChatOnMobile && (
        <AppNav
          variant="bottom"
          filter={filter}
          setFilter={setFilter}
          onSettingsClick={handleSettingsClick}
          currentUser={currentUser}
          onLogout={handleLogout}
        />
      )}

      <NewDmDialog open={newDmOpen} onOpenChange={setNewDmOpen} />
      <NewGroupDialog open={newGroupOpen} onOpenChange={setNewGroupOpen} />
    </div>
  );
}
