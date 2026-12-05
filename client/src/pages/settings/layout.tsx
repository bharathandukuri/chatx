import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useGetMe } from "@/api/hooks/user";
import useAuth from "@/context/auth.context";
import { getChatPath } from "@/lib/chat-routes";
import { toPublicUser } from "@/lib/chat-utils";
import { AppNav } from "@/pages/dashboard/app-nav";
import { useChatStore } from "@/store/chat";
import {
  ArrowLeft,
  Bell,
  Mail,
  Menu,
  MessageSquare,
  Monitor,
  Palette,
  ShieldCheck,
  User,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type SettingsNav = {
  to: string;
  label: string;
  icon: LucideIcon;
};

const settingsNav: SettingsNav[] = [
  { to: "/settings/profile", label: "Profile", icon: User },
  { to: "/settings/account", label: "Account", icon: Mail },
  { to: "/settings/notifications", label: "Notifications", icon: Bell },
  { to: "/settings/appearance", label: "Appearance", icon: Palette },
  { to: "/settings/security", label: "Privacy & Security", icon: ShieldCheck },
  { to: "/settings/sessions", label: "Sessions", icon: Monitor },
];

const NavItems = ({ onClick }: { onClick?: () => void }) => (
  <nav aria-label="Settings sections" className="flex-1 space-y-1 p-2">
    {settingsNav.map(({ to, label, icon: Icon }) => (
      <NavLink key={to} to={to} onClick={onClick}>
        {({ isActive }) => (
          <div
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 transition-colors motion-reduce:transition-none",
              isActive
                ? "bg-row-selected text-primary-text ring-1 ring-row-selected-border"
                : "text-muted-foreground hover:bg-row-hover hover:text-foreground"
            )}
          >
            <div
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                isActive ? "bg-primary text-primary-foreground" : "bg-muted"
              )}
            >
              <Icon className="h-4 w-4" />
            </div>
            <span className="text-sm font-medium">{label}</span>
          </div>
        )}
      </NavLink>
    ))}
  </nav>
);

const SettingsLegalFooter = ({ onClick }: { onClick?: () => void }) => (
  <div className="flex items-center gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground">
    <Link
      to="/terms"
      onClick={onClick}
      className="rounded-sm underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      Terms of Service
    </Link>
    <span aria-hidden="true">·</span>
    <Link
      to="/privacy"
      onClick={onClick}
      className="rounded-sm underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      Privacy Policy
    </Link>
  </div>
);

export default function SettingsLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const { data: meData } = useGetMe();
  const { logout } = useAuth();
  const activeConversationId = useChatStore((s) => s.activeConversationId);
  const backToChatPath = getChatPath(activeConversationId);
  const currentUser = meData?.data?.user ? toPublicUser(meData.data.user) : null;

  async function handleLogout() {
    await logout();
    navigate("/auth/login", { replace: true });
  }

  const activeLabel =
    settingsNav.find((item) => item.to === pathname)?.label || "Settings";

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <AppNav
        currentUser={currentUser}
        onChatsClick={() => navigate(backToChatPath)}
        onLogout={handleLogout}
      />
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-sidebar md:flex">
        <div className="flex h-14 items-center gap-2.5 border-b border-border px-4">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => navigate(backToChatPath)}
            aria-label="Back to chat"
            className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-row-hover hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <MessageSquare className="h-3.5 w-3.5" />
            </div>
            <span className="font-heading text-sm font-bold text-foreground">
              Settings
            </span>
          </div>
        </div>
        <NavItems />
        <SettingsLegalFooter />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-(--z-sticky) flex h-14 shrink-0 items-center justify-between border-b border-border bg-sidebar px-4 md:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => navigate(backToChatPath)}
              aria-label="Back to chat"
              className="h-9 w-9 shrink-0 rounded-lg"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="font-heading truncate text-sm font-bold">{activeLabel}</h1>
          </div>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Open settings menu"
                className="h-9 w-9 shrink-0 rounded-lg"
              >
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex w-72 flex-col bg-sidebar p-0">
              <SheetHeader className="border-b border-border p-4 text-left">
                <SheetTitle className="flex items-center gap-2 font-heading">
                  <MessageSquare className="h-5 w-5 text-primary-text" />
                  Settings
                </SheetTitle>
                <SheetDescription className="sr-only">
                  Navigation menu for settings sections
                </SheetDescription>
              </SheetHeader>
              <div className="mt-2 flex-1 overflow-y-auto">
                <NavItems onClick={() => setOpen(false)} />
              </div>
              <SettingsLegalFooter onClick={() => setOpen(false)} />
            </SheetContent>
          </Sheet>
        </header>

        <main className="scrollbar-thin flex-1 overflow-y-auto bg-background p-4 md:p-8">
          <div className="mx-auto max-w-2xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
