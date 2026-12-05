import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui";
import { useTheme } from "@/components/theme-provider";
import {
  Bell,
  LogOut,
  Monitor,
  Moon,
  ShieldCheck,
  Sun,
  SunMoon,
  User,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { UserAvatar } from "@/components/UserAvatar";
import {
  ACCOUNT_MENU_ITEMS,
  THEME_SEGMENT_OPTIONS,
  getAccountMenuDisplay,
  normalizeThemeMode,
  type AccountMenuNavItem,
  type ThemeMode,
} from "@/lib/nav-utils";
import { cn } from "@/lib/utils";
import type { PublicUser } from "@/types/chat";

type AccountMenuProps = {
  variant: "desktop" | "mobile";
  currentUser: PublicUser | null;
  onLogout?: () => void;
  trigger: ReactNode;
};

const MENU_ICONS: Record<AccountMenuNavItem["id"], typeof User> = {
  profile: User,
  account: ShieldCheck,
  notifications: Bell,
};

const THEME_ICONS: Record<ThemeMode, typeof Sun> = {
  light: Sun,
  dark: Moon,
  system: Monitor,
};

function AccountIdentityHeader({
  currentUser,
  compact = false,
}: {
  currentUser: PublicUser | null;
  compact?: boolean;
}) {
  const { displayName, handle } = getAccountMenuDisplay(currentUser);
  return (
    <div
      className={cn(
        "flex items-center gap-3",
        compact ? "px-2 py-2" : "px-1 py-1"
      )}
    >
      <UserAvatar
        user={currentUser}
        size="lg"
        isOnline
        className="ring-1 ring-border"
      />
      <div className="min-w-0 flex-1">
        <p className="font-heading truncate text-sm font-bold text-foreground">
          {displayName}
        </p>
        <p className="truncate text-xs text-muted-foreground">{handle}</p>
      </div>
    </div>
  );
}

function DesktopAppearanceSegment({
  activeTheme,
  onSelectTheme,
}: {
  activeTheme: ThemeMode;
  onSelectTheme: (mode: ThemeMode) => void;
}) {
  return (
    <div className="space-y-1.5 px-2.5 py-2">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <SunMoon className="h-3.5 w-3.5" aria-hidden="true" />
        <span id="account-menu-appearance-label">Appearance</span>
      </div>
      <DropdownMenuPrimitive.RadioGroup
        value={activeTheme}
        onValueChange={(value) => onSelectTheme(normalizeThemeMode(value))}
        aria-labelledby="account-menu-appearance-label"
        className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-muted/60 p-1"
      >
        {THEME_SEGMENT_OPTIONS.map(({ id, label }) => {
          const Icon = THEME_ICONS[id];
          const selected = activeTheme === id;
          return (
            <DropdownMenuPrimitive.RadioItem
              key={id}
              value={id}
              onSelect={(event) => {
                event.preventDefault();
                onSelectTheme(id);
              }}
              onKeyDown={(event) => {
                if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
                  return;
                }
                event.preventDefault();
                event.stopPropagation();
                const currentIndex = THEME_SEGMENT_OPTIONS.findIndex(
                  (option) => option.id === id
                );
                const delta = event.key === "ArrowRight" ? 1 : -1;
                const nextIndex =
                  (currentIndex + delta + THEME_SEGMENT_OPTIONS.length) %
                  THEME_SEGMENT_OPTIONS.length;
                onSelectTheme(THEME_SEGMENT_OPTIONS[nextIndex].id);
                const siblingRadios =
                  event.currentTarget.parentElement?.querySelectorAll<HTMLElement>(
                    '[role="menuitemradio"]'
                  );
                siblingRadios?.[nextIndex]?.focus();
              }}
              className={cn(
                "flex min-h-8 cursor-pointer items-center justify-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors outline-none select-none data-[highlighted]:ring-2 data-[highlighted]:ring-ring/60 motion-reduce:transition-none",
                selected
                  ? "bg-card text-foreground shadow-2xs ring-1 ring-border"
                  : "text-muted-foreground hover:bg-row-hover hover:text-foreground"
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </DropdownMenuPrimitive.RadioItem>
          );
        })}
      </DropdownMenuPrimitive.RadioGroup>
    </div>
  );
}

function MobileAppearanceSegment({
  activeTheme,
  onSelectTheme,
}: {
  activeTheme: ThemeMode;
  onSelectTheme: (mode: ThemeMode) => void;
}) {
  return (
    <div className="space-y-1.5 px-2.5 py-2">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <SunMoon className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Appearance</span>
      </div>
      <div
        role="radiogroup"
        aria-label="Appearance theme"
        className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-muted/60 p-1"
      >
        {THEME_SEGMENT_OPTIONS.map(({ id, label }) => {
          const Icon = THEME_ICONS[id];
          const selected = activeTheme === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={(event) => {
                event.stopPropagation();
                onSelectTheme(id);
              }}
              onKeyDown={(event) => {
                if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
                  return;
                }
                event.preventDefault();
                event.stopPropagation();
                const currentIndex = THEME_SEGMENT_OPTIONS.findIndex(
                  (option) => option.id === id
                );
                const delta = event.key === "ArrowRight" ? 1 : -1;
                const nextOption =
                  THEME_SEGMENT_OPTIONS[
                    (currentIndex + delta + THEME_SEGMENT_OPTIONS.length) %
                      THEME_SEGMENT_OPTIONS.length
                  ];
                onSelectTheme(nextOption.id);
                const siblingButtons =
                  event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                    '[role="radio"]'
                  );
                siblingButtons?.[
                  (currentIndex + delta + THEME_SEGMENT_OPTIONS.length) %
                    THEME_SEGMENT_OPTIONS.length
                ]?.focus();
              }}
              className={cn(
                "flex min-h-8 items-center justify-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                selected
                  ? "bg-card text-foreground shadow-2xs ring-1 ring-border"
                  : "text-muted-foreground hover:bg-row-hover hover:text-foreground"
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Account menu rendered as a side DropdownMenu beside the desktop rail or a
 * bottom Sheet on mobile, with theme switching and soft-destructive sign-out.
 */
export function AccountMenu({
  variant,
  currentUser,
  onLogout,
  trigger,
}: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const activeTheme = normalizeThemeMode(theme);
  const { displayName, handle } = getAccountMenuDisplay(currentUser);

  const handleNavigate = (to: string) => {
    setOpen(false);
    navigate(to);
  };

  const handleSignOut = () => {
    setOpen(false);
    onLogout?.();
  };

  if (variant === "mobile") {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        <SheetContent
          side="bottom"
          aria-label="Account menu"
          className="rounded-t-3xl border-t border-border bg-popover px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        >
          <SheetHeader className="border-b border-border p-0 pb-3 text-left">
            <SheetTitle className="sr-only">
              Account options for {displayName}
            </SheetTitle>
            <SheetDescription className="sr-only">
              Signed in as {handle}. Access profile, security, notifications, theme, or sign out.
            </SheetDescription>
            <AccountIdentityHeader currentUser={currentUser} />
          </SheetHeader>

          <nav aria-label="Account sections" className="mt-3 space-y-1">
            {ACCOUNT_MENU_ITEMS.map((item) => {
              const Icon = MENU_ICONS[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.to)}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-foreground transition-colors outline-none hover:bg-row-hover focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                >
                  <Icon
                    className="h-4.5 w-4.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-2 border-t border-border pt-2">
            <MobileAppearanceSegment
              activeTheme={activeTheme}
              onSelectTheme={setTheme}
            />
          </div>

          <div className="mt-2 border-t border-border pt-3">
            <button
              type="button"
              onClick={handleSignOut}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-destructive/25 bg-destructive-soft px-3 py-2 text-left text-sm font-medium text-destructive-soft-foreground transition-colors outline-none hover:bg-destructive-soft/80 focus-visible:ring-2 focus-visible:ring-destructive/40 motion-reduce:transition-none"
            >
              <LogOut className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <Tooltip open={open ? false : undefined}>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="right">Account</TooltipContent>
      </Tooltip>

      <DropdownMenuContent
        align="end"
        side="right"
        sideOffset={10}
        className="w-64 rounded-2xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl"
      >
        <DropdownMenuLabel className="p-0 font-normal">
          <AccountIdentityHeader currentUser={currentUser} compact />
        </DropdownMenuLabel>

        <DropdownMenuSeparator className="my-1.5" />

        {ACCOUNT_MENU_ITEMS.map((item) => {
          const Icon = MENU_ICONS[item.id];
          return (
            <DropdownMenuItem
              key={item.id}
              onSelect={() => handleNavigate(item.to)}
              className="min-h-9 cursor-pointer rounded-xl px-2.5 py-2 hover:bg-row-hover focus:bg-row-hover"
            >
              <Icon
                className="h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </DropdownMenuItem>
          );
        })}

        <DropdownMenuSeparator className="my-1.5" />

        <DesktopAppearanceSegment
          activeTheme={activeTheme}
          onSelectTheme={setTheme}
        />

        <DropdownMenuSeparator className="my-1.5" />

        <DropdownMenuItem
          onSelect={handleSignOut}
          className="min-h-9 cursor-pointer rounded-xl border border-destructive/25 bg-destructive-soft px-2.5 py-2 text-destructive-soft-foreground hover:bg-destructive-soft/80 focus:bg-destructive-soft/80! focus:text-destructive-soft-foreground! data-[highlighted]:bg-destructive-soft/80! data-[highlighted]:text-destructive-soft-foreground!"
        >
          <LogOut className="h-4 w-4 text-current" aria-hidden="true" />
          <span>Sign out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
