import { useState } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import {
  User,
  Mail,
  Palette,
  ShieldCheck,
  Monitor,
  ArrowLeft,
  MessageSquare,
  Menu,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

type SettingsNav = {
  to: string;
  label: string;
  icon: LucideIcon;
};

const settingsNav: SettingsNav[] = [
  { to: "/settings/profile", label: "Profile", icon: User },
  { to: "/settings/account", label: "Account", icon: Mail },
  { to: "/settings/appearance", label: "Appearance", icon: Palette },
  { to: "/settings/security", label: "Privacy & Security", icon: ShieldCheck },
  { to: "/settings/sessions", label: "Sessions", icon: Monitor },
];

const NavItems = ({ onClick }: { onClick?: () => void }) => (
  <nav className="flex-1 space-y-1 p-2">
    {settingsNav.map(({ to, label, icon: Icon }) => (
      <NavLink key={to} to={to} onClick={onClick}>
        {({ isActive }) => (
          <div
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition-all",
              isActive
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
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

export default function SettingsLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  const activeLabel =
    settingsNav.find((item) => item.to === pathname)?.label || "Settings";

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border/50 bg-card/50 md:flex">
        <div className="flex h-14 items-center gap-2 border-b border-border/50 px-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/")}
            className="h-8 w-8 text-muted-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-primary">
              <MessageSquare className="h-3.5 w-3.5 text-primary-foreground" />
            </div>
            <span className="text-sm font-semibold text-foreground">
              Settings
            </span>
          </div>
        </div>
        <NavItems />
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-14 items-center justify-between border-b border-border/50 px-4 md:hidden">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate(-1)}
              className="h-9 w-9"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-sm font-semibold">{activeLabel}</h1>
          </div>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-9 w-9">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0">
              <SheetHeader className="border-b border-border/50 p-4 text-left">
                <SheetTitle className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-primary" />
                  Settings
                </SheetTitle>
              </SheetHeader>
              <div className="mt-2">
                <NavItems onClick={() => setOpen(false)} />
              </div>
            </SheetContent>
          </Sheet>
        </header>

        <main className="scrollbar-thin flex-1 overflow-y-auto p-4 md:p-8">
          <div className="mx-auto max-w-2xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
