# ChatX Design Brief & UI System Specification

## 1. Visual Direction & Identity

ChatX combines the utility and calm spatial clarity of **WhatsApp Web** and **Telegram** with the structured component discipline of **Discord**, anchored by the crimson-rose brand identity already established on the approved Sign In and Create Account screens:

- **Brand personality:** Focused, crisp, warm-neutral surfaces paired with a high-conviction crimson-rose primary accent (`#C20E3D` light / `#A31139` dark) rather than generic SaaS blue/violet.
- **Hierarchy through luminance & subtle borders:** Separation between the navigation rail, conversation list, message canvas, and detail drawer comes from subtle surface steps and 1px hairline dividers (`--border`), while interactive form controls use a distinct higher-contrast `--input-border` (`>= 3:1`).
- **Accessibility first:** Every foreground/surface pair, badge, link, tick, group sender hue, avatar fallback, control border, focus ring, and disabled primary button meets **WCAG 2.1 AA** (`>= 4.5:1` text, `>= 3.0:1` UI controls/icons). Motion respects `prefers-reduced-motion: reduce`.
- **Token purity:** All UI colors derive from CSS custom properties in `client/src/index.css` mapped into Tailwind v4 `@theme inline` tokens—no hardcoded hex colors inside components.

---

## 2. Color Tokens & Computed Contrast Ratios

All ratios below are computed from exact sRGB hex equivalents via WCAG 2.1 relative luminance (`>= 4.5:1` normal text; `>= 3.0:1` UI borders, ticks, focus rings, status dots).

### 2.1 Core Surfaces, Controls & Brand (Light / Dark)

| Token | Light Hex | Dark Hex | Light Contrast Target | Dark Contrast Target | Purpose |
| --- | --- | --- | --- | --- | --- |
| `--background` | `#FFFFFF` | `#121011` | — | — | App shell & modal canvas |
| `--sidebar` | `#FAFAF9` | `#171415` | — | — | Nav rail, conversation list, settings nav |
| `--chat-canvas` | `#F7F5F4` | `#121011` | — | — | Message stream background |
| `--card` / `--popover` | `#FFFFFF` | `#1E1A1B` | — | — | Cards, popovers, dialogs, received bubbles (light) |
| `--muted` | `#F4F2F1` | `#2A2527` | — | — | Composer input well, quote surfaces, chips |
| `--border` | `#E7E3E1` | `oklch(1 0 0 / 12%)` | decorative hairline | decorative hairline | Structural dividers only |
| `--input-border` | `#8A837E` | `#787270` | **3.73:1** (`#FFF`), **3.34:1** (`--muted`) | **3.64:1** (`--card`), **3.19:1** (`--muted`) | Interactive inputs, selects, textareas, checkboxes (`>= 3:1` UI AA) |
| `--foreground` | `#1C1917` | `#F7F5F4` | **17.49:1** (`#FFF`), **16.09:1** (`--chat-canvas`) | **17.44:1** (`#121011`), **15.85:1** (`--card`) | Primary body & heading text |
| `--muted-foreground` | `#635D58` | `#ACA6A4` | **6.49:1** (`#FFF`), **5.81:1** (`--muted`) | **7.17:1** (`--card`), **6.28:1** (`--muted`) | Subtitles, metadata, placeholders |
| `--primary` / `-foreground` | `#C20E3D` / `#FFF5F7` | `#A31139` / `#FFF5F7` | **5.74:1** | **7.29:1** | Brand CTA fill, active tabs, unread badge |
| `--primary-text` | `#C20E3D` | `#FF7596` | **5.74:1** (`#FFF`) | **6.76:1** (`--card`), **7.43:1** (`#121011`) | Accessible brand links & inline text highlights |
| `--primary-disabled` / `-fg` | `#F3E4E8` / `#6E4A53` | `#352429` / `#C9AEB5` | **6.17:1** (border `#E5CCD3`) | **7.11:1** (border `#4D353C`) | Opaque disabled primary state (replaces `opacity-50` wash-out) |
| `--destructive-solid` / `-fg` | `#C23B00` / `#FFFFFF` | `#BD3900` / `#FFFFFF` | **5.36:1** | **5.60:1** | Vermilion / orange-red solid CTA (**confirmation dialogs only**) |
| `--destructive` (ink/border) | `#C23B00` | `#FF7847` | **5.36:1** (`#FFF`), **4.80:1** (`--muted`) | **6.59:1** (`--card`), **5.77:1** (`--muted`) | Validation errors, invalid field borders, destructive labels |
| `--destructive-soft` / `-fg` | `#FFF0E8` / `#9A2E00` | `#331910` / `#FFA07A` | **6.83:1** | **8.20:1** | Default soft destructive buttons, badges & alert banners |
| `--unread-badge` / `-fg` | `#C20E3D` / `#FFF5F7` | `#C20E3D` / `#FFF5F7` | **5.74:1** | **5.74:1** | Unmuted unread counter pills (brand crimson) |
| `--unread-muted-badge` / `-fg` | `#E7E5E4` / `#57534E` | `#353133` / `#C6C0C1` | **6.08:1** | **7.15:1** | Dimmed unread count for muted conversations + `BellOff` icon |
| `--online-dot` | `#16A34A` | `#22C55E` | **3.30:1** (`#FFF` `2px` ring) | **7.56:1** (`#1E1A1B` `2px` ring) | Online presence dot (**green reserved strictly for online presence**) |
| `--ring` | `#C20E3D` | `#E11D48` | **6.13:1** | **4.04:1** | Keyboard focus outlines |

**Note on Destructive vs Brand Primary:** Brand primary stays cool crimson-rose (`#C20E3D` / `#A31139`, OKLCH hue `~14°–17°`), while destructive shifts decisively warm to vermilion orange-red (`#C23B00` / `#BD3900`, text/border `#C23B00` / `#FF7847`, OKLCH hue `~35°`) so destructive actions, invalid form borders, and error helper text never read as brand accents—especially in confirmation dialogs and dark mode. Non-dialog destructive controls use soft or outline destructive styling by default; solid `--destructive-solid` is reserved for final confirmation buttons inside dialogs.

---

### 2.2 Chat Bubbles — Selected: Option B (Soft Rose Tint Sent)

**Decision locked (Stop 5a Step 2):** **Option B (Soft Rose Tint)** selected from `docs/style-tile.html` for high long-form legibility (`15.32:1` light / `13.78:1` dark), crisp separation for inner cards/links/ticks, and clean brand focus on unread pills and CTAs. (Option A remains archived in `docs/style-tile.html` for visual reference.)

| Token | Received Bubble | Sent Bubble (**Option B Selected**) |
| --- | --- | --- |
| **Light bg / fg** | `--bubble-received`: `#FFFFFF` / `#1C1917` (**17.49:1**) + `1px` `#E7E3E1` | `--bubble-sent`: `#FCE7EC` / `#2B0B14` (**15.32:1**) + `1px` `#F3C8D4` |
| **Light muted (time/edit)** | `--bubble-received-muted`: `#635D58` (**6.49:1**) | `--bubble-sent-muted`: `#6E4450` (**6.82:1**) |
| **Light link color** | `--link-received`: `#0369A1` (**5.93:1**, underlined) | `--link-sent`: `#880E33` (**8.24:1**, bold underline) |
| **Light quote box bg** | `--quote-received-bg`: `#F4F2F1` (bar `#B00B37`) | `--quote-sent-bg`: `#FFFFFF` (bar `#C20E3D`) |
| **Dark bg / fg** | `--bubble-received`: `#242021` / `#F5F3F2` (**14.56:1**) | `--bubble-sent`: `#3A1A24` / `#FCEEF2` (**13.78:1**) + `1px` `#592937` |
| **Dark muted (time/edit)** | `--bubble-received-muted`: `#B3ADAB` (**7.27:1**) | `--bubble-sent-muted`: `#D8A6B4` (**7.41:1**) |
| **Dark link color** | `--link-received`: `#60A5FA` (**6.34:1**, underlined) | `--link-sent`: `#7DD3FC` (**9.31:1**, bold underline) |
| **Dark quote box bg** | `--quote-received-bg`: `#2D2729` (bar `#FF7596`) | `--quote-sent-bg`: `#242021` (bar `#FF7596`) |

---

### 2.3 Message Status Ticks, Group Sender Palette & Avatar Fallbacks

- **Message status ticks (distinct from both sent muted ink and green online dot):**
  - `--tick-sending`: `--bubble-sent-muted` at clock/pending icon
  - `--tick-sent` / `--tick-delivered`: `--bubble-sent-muted` (sent bubble) / `--bubble-received-muted` (received bubble)
  - `--tick-read` (bright azure/cyan):
    - Light: `#0369A1` (**5.02:1** on Option B `#FCE7EC` & **5.93:1** on received `#FFFFFF`)
    - Dark: `#38BDF8` (**7.24:1** on Option B `#3A1A24` & **7.52:1** on received `#242021`)

- **8 Deterministic Group Sender-Name Colors** (`senderIndex = hash(userId) % 8`; every hue tested `>= 5.0:1` AA on received bubble, quote card surfaces, Option A quote card, and Option B bubble):

| Slot | Hue | Light Color (Min CR vs `#FFF` / `#F4F2F1` / Quote / Opt B) | Dark Color (Min CR vs `#242021` / `#2D2729` / Quote / Opt B) |
| --- | --- | --- | --- |
| `0` | Berry | `#B01040` (`>= 5.94:1`) | `#FF7A9E` (`>= 5.95:1`) |
| `1` | Rust | `#B03F00` (`>= 5.00:1`) | `#FF9E6B` (`>= 7.22:1`) |
| `2` | Amber | `#875500` (`>= 5.34:1`) | `#F5C451` (`>= 9.00:1`) |
| `3` | Forest | `#0E6B43` (`>= 5.55:1`) | `#56DBA0` (`>= 8.39:1`) |
| `4` | Teal | `#086972` (`>= 5.43:1`) | `#4DD9E5` (`>= 8.63:1`) |
| `5` | Cobalt | `#1D54B8` (`>= 5.90:1`) | `#82B8FF` (`>= 7.15:1`) |
| `6` | Indigo | `#5B35B5` (`>= 6.78:1`) | `#BC9EFF` (`>= 6.61:1`) |
| `7` | Plum | `#8E2285` (`>= 6.54:1`) | `#EC8CE6` (`>= 6.60:1`) |

- **8 Avatar Initials Fallback Pairs** (`hash(userId) % 8`, `>= 6.15:1` light & `>= 9.57:1` dark; `Deleted user` uses neutral `#E7E5E4` / `#57534E` **6.08:1** light and `#353133` / `#C6C0C1` **7.15:1** dark):
  - Light (`fg` on `bg`): `#8E0D34/#FFE4EC` (**7.78:1**), `#9A3412/#FFEDD5` (**6.38:1**), `#854D0E/#FEF3C7` (**6.15:1**), `#065F46/#D1FAE5` (**6.78:1**), `#155E75/#CFFAFE` (**6.49:1**), `#1E40AF/#DBEAFE` (**7.15:1**), `#4C1D95/#EDE9FE` (**9.23:1**), `#701A75/#FAE8FF` (**8.62:1**).
  - Dark (`fg` on `bg`): `#FFC2D2/#4A1828` (**9.57:1**), `#FFD0B0/#45210F` (**10.09:1**), `#FDE68A/#3F2E0A` (**10.50:1**), `#A7F3D0/#0B3B2A` (**9.79:1**), `#A5F3FC/#0D3844` (**10.10:1**), `#BFDBFE/#172D54` (**9.60:1**), `#DDD6FE/#2B1B54` (**10.90:1**), `#F5D0FE/#3D1747` (**10.86:1**).

---

### 2.4 Semantic States, Overlays & Scrollbar Tokens

- **Conversation rows:** `--row-hover` (`#F2EFEE` light / `#231F20` dark); `--row-selected` (`#FCE9EE` light with `2px` `--primary` accent / `#321A22` dark with subtle `#5A2A39` border).
- **Messenger-style reaction chips (`10px` bottom-edge overlap):**
  - Default chip: `--reaction-chip-bg` (`#FFFFFF` light / `#272224` dark), `--reaction-chip-border` (`#E7E3E1` light / `oklch(1 0 0 / 16%)` dark), `--reaction-chip-foreground` (`#1C1917` **17.49:1** light / `#F7F5F4` **14.41:1** dark).
  - Own-reacted highlight: `--reaction-chip-own-bg` (`#FCE9EE` light / `#441D29` dark), `--reaction-chip-own-border` (`#C20E3D` light **6.13:1** vs `#FFF` & **5.19:1** vs `--bubble-sent` / `#E11D48` dark **4.04:1** vs `#121011`), `--reaction-chip-own-foreground` (`#9E0B32` **7.08:1** light / `#FFB3C6` **8.61:1** dark).
- **Emoji picker (Frimousse, self-hosted Emojibase `en` data):**
  - Surface `--popover` / `--popover-foreground`, `--input-border` on search & skin-tone selector (`>= 3:1`), sticky category headers `bg-popover/95` with `--muted-foreground`, active grid cell (`data-active`) `--emoji-active` (`#EDE9E7` light / `#352E31` dark) + subtle `--ring` outline, and `--destructive-soft` / `--destructive-soft-foreground` for load error retry banner.
  - Chip pop-in (`160ms`) and pop-out (`130ms`) micro-animations disable cleanly under `prefers-reduced-motion: reduce`.
- **Date separator chip:** Centered floating pill (`Today`, `Yesterday`, `Nov 29, 2026`), `--card` background with `1px solid var(--border)`, `11px`–`12px` `font-medium`, `--muted-foreground` (`shadow-2xs`).
- **Unread divider:** Horizontal `1px` hairline (`--primary/35`) splitting around a centered pill `"N new messages"` with `color: var(--quote-accent)` (`#B00B37` light / `#FF7596` dark) on tinted pill bg (`#FCE7EC` light / `#351923` dark).
- **System message:** Centered borderless capsule (`"Bob was added to the group"`), `--muted` background, `12px` `--muted-foreground`, `px-3 py-1 rounded-full`.
- **Reply-jump highlight flash:** `1.4s` background/ring pulse using `--highlight-flash` (`rgba(194, 14, 61, 0.16)` light / `rgba(255, 117, 150, 0.22)` dark) fading smoothly; under `prefers-reduced-motion`, swaps animation for a steady `1.2s` `2px` ring without pulsing.
- **Skeleton shimmer:** `--skeleton-base` (`#EAE6E4` light / `#272224` dark) sweeping to `--skeleton-highlight` (`#F7F5F4` light / `#352E31` dark) over `1.4s`; static solid `--skeleton-base` when `prefers-reduced-motion: reduce`.
- **Overlays & Scrims:**
  - Modal / drawer scrim (`--scrim`): `oklch(0.10 0.005 15 / 50%)` light, `oklch(0.05 0.005 15 / 72%)` dark + `backdrop-blur-[2px]`.
  - Lightbox backdrop (`--lightbox-scrim`): `oklch(0.08 0.005 15 / 92%)` with high-contrast `--media-overlay-foreground` (`#F7F5F4`) controls.
  - Media / Video overlays: `--media-stage` (`#000000`), `--media-overlay-bg`, `--media-overlay-hover-bg`, `--media-overlay-subtle-bg`, `--media-overlay-pill-hover`, `--media-overlay-track`, `--media-overlay-border`, `--media-overlay-muted`, `--media-tick-read` (`#7DD3FC`), and `--media-focus-outline` (`#121011`).
  - Status feedback banners & password meters: `--warning` / `--warning-soft` / `--warning-border` / `--warning-foreground` / `--warning-bar`, `--info` / `--info-soft` / `--info-border` / `--info-foreground` / `--info-bar`, `--success-border`, `--qr-surface` (`#FFFFFF`), and `--card-elevated-shadow`.
  - Drag-and-drop overlay: `2px dashed var(--primary)` border over frosted `var(--background)/88` backdrop + centered drop target card.
- **Inline code / mono:** `font-mono text-[0.875em] rounded-md px-1.5 py-0.5 bg-[var(--code-bg)] border border-[var(--code-border)]` (`#F2EFED` / `#E2DCDA` light; `#2C2628` / `#423A3D` dark; inside Option B sent bubbles `#FFFFFF` / `#F3C8D4` light and `#242021` / `#592937` dark).
- **Toasts:** `--popover` background with `1px solid var(--border)` (info/default), teal accent border (`#0D9488` / `#2DD4BF`) for success, vermilion `--destructive-soft` for errors.
- **Scrollbar:** `6px` slim thumb `--scrollbar-thumb` (`#CEC8C5` light / `#433D3F` dark) hovering to `--scrollbar-thumb-hover` (`#9E9692` light / `#686063` dark), transparent track.
- **Focus rings:**
  - Controls & links: `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]`.
  - Inside sent/received bubbles (links, reaction chips, inline actions): `focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bubble-sent)]` (light rose / plum Option B surfaces maintain strong contrast against `--ring`).
  - Image & media thumbnails: high-visibility dual outline `focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-2 focus-visible:outline-[#121011]` (`box-shadow: 0 0 0 2px var(--ring), 0 0 0 4px #FFFFFF` or outer/inner ring so focus stays crisp over both bright white photos and pure black frames).

---

## 3. Typography, Spacing, Radii, Motion & Z-Index Scale

### Typography & Scale
- **Fonts (`@fontsource-variable`):** `--font-sans: 'Figtree Variable', sans-serif`; `--font-heading: 'Nunito Sans Variable', sans-serif`; `--font-mono: 'Geist Mono Variable', monospace`.
- **Numeric rule:** `font-variant-numeric: tabular-nums` on timestamps, unread pills, countdowns, file sizes, and character counters.
- **Type scale:** `11px/16px` (micro chips), `12px/16px` (metadata/errors), `14px/20px` (messages, inputs, buttons), `15px/22px` (chat body), `16px/24px` (mobile composer to prevent iOS zoom), `20px–24px` (`font-heading font-bold tracking-tight` page & dialog headers).

### Spacing, Radii & Motion
- **Spacing:** `4px` base unit (`4, 8, 12, 16, 20, 24, 32`).
- **Radii (`--radius: 0.45rem` = `7.2px`, preserving existing auth card/control corners):** `rounded-md`, `rounded-xl`, `rounded-2xl` (bubbles & settings cards; tightened `4px` inner corner on grouped tails), `rounded-3xl` (auth & modal cards), `rounded-full` avatars & primary pills.
- **Motion:** `150ms cubic-bezier(0.2, 0, 0, 1)` micro states; `200ms cubic-bezier(0.16, 1, 0.3, 1)` drawers/dialogs/lightbox; `motion-reduce:transition-none motion-reduce:animate-none` everywhere.

### Z-Index Scale
| Layer | Token | Value | Components |
| --- | --- | --- | --- |
| Base stream & docked panes | `--z-base` | `0` | Conversation list, message stream, docked details |
| Sticky stream chrome | `--z-sticky` | `10` | Chat header, date separator chips, settings header |
| Floating chat overlays | `--z-floating` | `20` | Scroll-to-latest pill, drag-and-drop overlay |
| Primary navigation | `--z-nav` | `30` | Desktop nav rail, mobile bottom nav bar |
| Slide-over drawers | `--z-drawer` | `40` | Details slide-over (`768px`–`1279px` & mobile), settings mobile sheet |
| Menus & pickers | `--z-dropdown` | `50` | Context menus, popovers, calendar, emoji picker |
| Modal dialogs | `--z-dialog` | `60` | Confirmation & credential dialogs |
| Full-screen media viewer | `--z-lightbox` | `70` | Image / video lightbox overlay |
| Notifications | `--z-toast` | `80` | Sonner toast stack |

---

## 4. Layout Grid, Breakpoints & Width Arithmetic

Details panel docks **only at `>= 1280px` (`xl`)**. Between `768px` and `1279px` (`md` and `lg`), opening Group/Contact Info renders as a **`320px` slide-over drawer (`--z-drawer`)** over the chat area so the message thread never narrows below **`420px`**, and stays **>= `528px`** in every docked configuration.

| Viewport Width | Tier | Nav Rail | Conversation List | Details Panel Behavior | Remaining Chat Area Arithmetic |
| --- | --- | --- | --- | --- | --- |
| `320px` / `390px` | Mobile (`< 768px`) | Bottom bar `h-16` on list view only (**hidden in open chat**) | Full width (`320px` / `390px`) when active | Full-screen sheet (`inset-0`) | `320px` / `390px` (`100%`) |
| `768px` | Tablet (`md:`) | `68px` left rail | `280px` (`280px` at `768–899px`) | `320px` slide-over drawer | `768 - 68 - 280 =` **`420px`** |
| `900px` | Wide Tablet (`min-[900px]:`) | `68px` left rail | `300px` | `320px` slide-over drawer | `900 - 68 - 300 =` **`532px`** |
| `1024px` | Small Desktop (`lg:`) | `72px` left rail | `320px` | `320px` slide-over drawer | `1024 - 72 - 320 =` **`632px`** |
| `1280px` | Desktop (`xl:`) | `72px` left rail | `340px` | **`340px` docked** (or closed) | Closed: `1280 - 72 - 340 =` **`868px`** / Docked: `1280 - 72 - 340 - 340 =` **`528px`** (**>= 480px**) |
| `1440px` | Standard Desktop (`xl:`) | `72px` left rail | `340px` | **`340px` docked** (or closed) | Closed: `1440 - 72 - 340 =` **`1028px`** / Docked: `1440 - 72 - 340 - 340 =` **`688px`** (**>= 480px**) |
| `1920px` | Wide Desktop (`xl:`) | `72px` left rail | `340px` | **`340px` docked** (or closed) | Closed: `1920 - 72 - 340 =` **`1508px`** / Docked: `1920 - 72 - 340 - 340 =` **`1168px`** (**>= 480px**; stream readable column max-width `820px`) |

- **Zero horizontal overflow:** All pane wrappers enforce `min-w-0` and `overflow-x-hidden` across `320px`–`1920px`.

---

## 5. Planned Fixes for Baseline Visual Issues (Stops 5a–5f)

1. **Washed-out disabled primary buttons** — **Stop 5a:** Replace `disabled:opacity-50` fade on `variant="default"` buttons with opaque `--primary-disabled` / `--primary-disabled-foreground` (`6.17:1` light, `7.11:1` dark).
2. **Low-contrast dark-mode deleted quote text** — **Stop 5d (tokens in 5a):** Replace dark-crimson text on charcoal quotes with `--bubble-quote-accent` (`#FF7596` on `#2D2729`, **5.74:1**), ensuring AA legibility across all 8 group sender hues inside quotes too.
3. **Mobile bottom nav staying visible inside an open chat** — **Stop 5b:** Hide the `< 768px` bottom nav bar when `activeConversationId` is open, using the chat header back button to return to lists and reclaiming ~64px vertical height for messages and the composer.
4. **Missing mute icon & un-dimmed unread pill on muted chats** — **Stop 5c:** Render `BellOff` beside muted conversation names and swap bright brand-crimson `--unread-badge` pills to dimmed neutral `--unread-muted-badge` (`6.08:1` light / `7.15:1` dark). Also reserve emerald/green strictly for `--online-dot`.
5. **Timestamps and status ticks sitting outside bubbles** — **Stop 5d:** Tuck timestamp, `(edited)`, `--tick-sent`, and distinct `--tick-read` double-ticks inside the bottom-right corner of message bubbles, grouping consecutive messages from the same sender cleanly.
6. **Low-contrast control borders & overlapping destructive hue (new in brief review)** — **Stop 5a:** Introduce `--input-border` (`>= 3:1` in light & dark) on inputs/selects/textareas/checkboxes (with before/after screenshots for Login & Register approval), and shift destructive palette to warm orange-red (`#C23B00` / `#BD3900`).
