# ChatX Design Brief & UI System Specification

## 1. Visual Direction & Identity

ChatX combines the utility and calm spatial clarity of **WhatsApp Web** and **Telegram** with the structured component discipline of **Discord**, anchored by the crimson-rose brand identity already established on the approved Sign In and Create Account screens:

- **Brand personality:** Focused, crisp, warm-neutral surfaces paired with a high-conviction crimson-rose primary accent (`#C20E3D` light / `#A31139` dark) rather than generic SaaS blue/violet.
- **Hierarchy through luminance & subtle borders:** Separation between the navigation rail, conversation list, message canvas, and detail drawer comes from subtle surface steps and 1px hairline borders rather than heavy drop shadows.
- **Accessibility first:** Every foreground/surface pair, interactive badge, and disabled primary button meets or exceeds **WCAG 2.1 AA** (`>= 4.5:1` normal text, `>= 3.0:1` UI components/icons). All motion respects `prefers-reduced-motion: reduce`.
- **Token purity:** All UI colors derive from CSS custom properties in `client/src/index.css` mapped into Tailwind v4 `@theme inline` tokens—no ad-hoc hex utilities or un-tokenized colors in components.

---

## 2. Color Tokens & Computed Contrast Ratios

Contrast ratios below are exact WCAG 2.1 luminance calculations for sRGB hex equivalents of the CSS tokens (`>= 4.5:1` normal text; `>= 3.0:1` non-text UI indicators).

### Light Mode Tokens

| Role / Token | Light Hex (`OKLCH` target) | Paired Background | WCAG Contrast | Notes |
| --- | --- | --- | --- | --- |
| `--background` | `#FFFFFF` (`oklch(1 0 0)`) | — | — | Primary page & modal surface |
| `--sidebar` | `#FAFAF9` (`oklch(0.985 0.002 90)`) | — | — | Nav rail, conversation list, settings nav |
| `--chat-canvas` | `#F7F5F4` (`oklch(0.970 0.003 50)`) | — | — | Active chat message stream canvas |
| `--card` / `--popover` | `#FFFFFF` (`oklch(1 0 0)`) | — | — | Auth cards, settings cards, received bubbles |
| `--muted` | `#F4F2F1` (`oklch(0.958 0.003 50)`) | — | — | Composer pill, quote surface, hover wells |
| `--border` / `--input` | `#E7E3E1` (`oklch(0.916 0.006 50)`) | `#FFFFFF` | `1.28:1` hairline | Subtle structural hairlines (`--ring` handles focus >= 3:1) |
| `--foreground` | `#1C1917` (`oklch(0.214 0.006 50)`) | `#FFFFFF` / `#F7F5F4` | **17.49:1** / **16.09:1** | Primary body & heading ink |
| `--muted-foreground` | `#635D58` (`oklch(0.482 0.012 58)`) | `#FFFFFF` / `#F4F2F1` | **6.49:1** / **5.81:1** | Timestamps, secondary metadata, subtitles |
| `--primary` / `--primary-foreground` | `#C20E3D` / `#FFF5F7` (`oklch(0.514 0.215 16)`) | `#FFF5F7` on `#C20E3D` | **5.74:1** | Primary CTA, active tab pill, brand mark |
| `--primary-disabled` / `-foreground` | `#F3E4E8` / `#6E4A53` (border `#E5CCD3`) | `#6E4A53` on `#F3E4E8` | **6.17:1** | Replaces `opacity-50` wash-out with readable tinted state |
| `--ring` | `#C20E3D` | `#FFFFFF` | **6.13:1** | Keyboard `:focus-visible` outlines |
| `--bubble-sent` / `-foreground` | `#C20E3D` / `#FFF5F7` | `#FFF5F7` on `#C20E3D` | **5.74:1** | Own outgoing bubbles |
| `--bubble-sent-muted` | `#FFE1E8` | `#C20E3D` | **5.02:1** | In-bubble timestamps, "(edited)", ticks on sent |
| `--bubble-received` / `-foreground` | `#FFFFFF` / `#1C1917` | `#1C1917` on `#FFFFFF` | **17.49:1** | Peer incoming bubbles (`border: --border`) |
| `--bubble-received-muted` | `#635D58` | `#FFFFFF` | **6.49:1** | In-bubble timestamps & metadata on received |
| `--bubble-quote-bg` / `--bubble-quote-accent` | `#F4F2F1` / `#B00B37` | `#B00B37` on `#F4F2F1` | **6.38:1** | Reply quote surface & sender name highlight |
| `--unread-badge` / `-foreground` | `#047857` / `#FFFFFF` | `#FFFFFF` on `#047857` | **5.48:1** | Unmuted unread counter pills |
| `--unread-muted-badge` / `-foreground` | `#E7E5E4` / `#57534E` | `#57534E` on `#E7E5E4` | **6.08:1** | Dimmed unread count for muted conversations |
| `--online-dot` | `#16A34A` | `#FFFFFF` (`2px` ring) | **3.30:1** | UI presence indicator (meets 3:1 non-text AA) |
| `--destructive` / `-foreground` | `#C81E1E` / `#FFFFFF` | `#FFFFFF` on `#C81E1E` | **5.74:1** | Solid destructive CTA |
| `--destructive-soft` / `-foreground` | `#FEF2F2` / `#991B1B` | `#991B1B` on `#FEF2F2` | **7.60:1** | Danger alerts, destructive list actions |

### Dark Mode Tokens

| Role / Token | Dark Hex (`OKLCH` target) | Paired Background | WCAG Contrast | Notes |
| --- | --- | --- | --- | --- |
| `--background` | `#121011` (`oklch(0.174 0.005 15)`) | — | — | App shell & chat stream base |
| `--sidebar` | `#171415` (`oklch(0.194 0.006 15)`) | — | — | Nav rail, conversation list, settings nav |
| `--chat-canvas` | `#121011` (`oklch(0.174 0.005 15)`) | — | — | Message stream background |
| `--card` / `--popover` | `#1E1A1B` (`oklch(0.222 0.008 15)`) | — | — | Elevated cards, popovers, dialogs |
| `--muted` | `#2A2527` (`oklch(0.268 0.009 15)`) | — | — | Composer pill, secondary chips, hover wells |
| `--border` / `--input` | `oklch(1 0 0 / 12%)` | `#1E1A1B` | subtle hairline | Crisp low-glare dividers |
| `--foreground` | `#F7F5F4` (`oklch(0.970 0.003 50)`) | `#121011` / `#1E1A1B` | **17.44:1** / **15.85:1** | Primary ink on dark |
| `--muted-foreground` | `#ACA6A4` (`oklch(0.728 0.009 40)`) | `#1E1A1B` / `#2A2527` | **7.17:1** / **6.28:1** | Timestamps, secondary metadata (`7.89:1` on `--background`) |
| `--primary` / `--primary-foreground` | `#A31139` / `#FFF5F7` (`oklch(0.455 0.188 14)`) | `#FFF5F7` on `#A31139` | **7.29:1** | Primary CTA, active brand accent |
| `--primary-disabled` / `-foreground` | `#352429` / `#C9AEB5` (border `#4D353C`) | `#C9AEB5` on `#352429` | **7.11:1** | Clear inactive look while keeping label > 7:1 |
| `--ring` | `#E11D48` | `#121011` | **4.04:1** | Focus ring visibility on dark surfaces (>= 3:1 UI AA) |
| `--bubble-sent` / `-foreground` | `#A31139` / `#FFF5F7` | `#FFF5F7` on `#A31139` | **7.29:1** | Outgoing bubbles |
| `--bubble-sent-muted` | `#FFD4DF` | `#A31139` | **5.84:1** | In-bubble timestamps, "(edited)", ticks on sent |
| `--bubble-received` / `-foreground` | `#242021` / `#F5F3F2` | `#F5F3F2` on `#242021` | **14.56:1** | Incoming bubbles |
| `--bubble-received-muted` | `#B3ADAB` | `#242021` | **7.27:1** | In-bubble timestamps & metadata on received |
| `--bubble-quote-bg` / `--bubble-quote-accent` | `#2D2729` / `#FF7596` | `#FF7596` on `#2D2729` | **5.74:1** | Fixes unreadable dark-crimson-on-charcoal quote sender |
| `--unread-badge` / `-foreground` | `#34D399` / `#042419` | `#042419` on `#34D399` | **8.59:1** | High-clarity dark-mode unread pill |
| `--unread-muted-badge` / `-foreground` | `#353133` / `#C6C0C1` | `#C6C0C1` on `#353133` | **7.15:1** | Dimmed unread count for muted conversations |
| `--online-dot` | `#22C55E` | `#1E1A1B` (`2px` ring) | **7.56:1** | Live presence dot |
| `--destructive` / `-foreground` | `#B91C1C` / `#FFF5F5` | `#FFF5F5` on `#B91C1C` | **6.05:1** | Solid destructive action |
| `--destructive-soft` / `-foreground` | `#2B181A` / `#FCA5A5` | `#FCA5A5` on `#2B181A` | **8.86:1** | Dark-mode danger alerts, leave/delete buttons |

---

## 3. Typography, Spacing, Radii, Shadows & Motion

### Typography
- **Font families (already self-hosted via `@fontsource-variable`):**
  - Body / UI (`--font-sans`): `'Figtree Variable', sans-serif`
  - Headings / Brand (`--font-heading`): `'Nunito Sans Variable', sans-serif`
  - Technical / Code / OTP (`--font-mono`): `'Geist Mono Variable', monospace`
- **Numeric discipline:** `tabular-nums` applied to timestamps, unread badges, cooldown timers, file sizes, and character counters.
- **Scale:**
  - `xs` (`12px` / `16px`): message metadata, badges, helper hints
  - `sm` (`14px` / `20px`): message body text, conversation preview, form inputs & buttons
  - `base` (`15px`–`16px` / `22px`–`24px`): mobile composer readability (prevents iOS auto-zoom `>= 16px`), dialog titles
  - `lg`–`2xl` (`18px`–`24px` / `24px`–`32px`, `font-heading font-bold tracking-tight`): page headers (`Sign in`, `Settings`, conversation hero titles)

### Spacing, Radii & Elevation
- **Spacing scale:** Base `4px` Tailwind grid (`1` = `4px`, `2` = `8px`, `3` = `12px`, `4` = `16px`, `5` = `20px`, `6` = `24px`, `8` = `32px`).
- **Radii (`--radius: 0.5rem` = `8px`):**
  - Micro chips / quote bars: `rounded-md` (`6px`) – `rounded-lg` (`8px`)
  - Inputs, nav items, secondary buttons: `rounded-xl` (`12px`)
  - Message bubbles & settings cards: `rounded-2xl` (`16px`), with subtle `4px` corner tightening (`rounded-br-sm` / `rounded-bl-sm`) on grouped tail bubbles
  - Auth shell card & modals: `rounded-3xl` (`24px`)
  - Primary pill buttons / badges / avatars: `rounded-full`
- **Shadows:**
  - Light cards & floating controls: `0 1px 2px rgba(0,0,0,0.04)` (`shadow-xs`), Auth card `0 18px 48px -16px rgba(0,0,0,0.12)`
  - Dark cards: Rely on `1px` border luminance step (`border-border`) with deeper ambient card shadow (`0 24px 60px -18px rgba(0,0,0,0.65)`)

### Motion
- Micro-interactions (hover, active pill, switch): `150ms cubic-bezier(0.2, 0, 0, 1)`
- Drawers, panels, lightbox, modals: `200ms cubic-bezier(0.16, 1, 0.3, 1)`
- Every transition and keyframe uses `motion-reduce:transition-none` / `motion-reduce:animate-none` (`@media (prefers-reduced-motion: reduce)`).

---

## 4. Main Screen Layout Grid & Breakpoints

| Zone | Mobile (`< 768px`, tested at `320px` & `390px`) | Tablet / Small Desktop (`768px` – `1023px`, `md:`) | Desktop (`>= 1024px`, `lg:`) |
| --- | --- | --- | --- |
| **Nav Rail** | Bottom bar (`h-16`) visible **only** on conversation list view (hidden inside open chat thread) | Left vertical rail (`w-[68px]`, `shrink-0`) | Left vertical rail (`w-[72px]`, `shrink-0`) |
| **Conversation List** | Full viewport (`w-full`) when no chat open | Fixed column (`w-[320px]`, `shrink-0`) | Fixed column (`w-[356px]`, `shrink-0`) |
| **Chat Area** | Full viewport (`w-full`) when chat is active, back arrow in compact header | Flexible center (`flex-1 min-w-0`) | Flexible center (`flex-1 min-w-0`) |
| **Details Panel** | Full-screen overlay/sheet (`inset-0 z-50`) | Slide-over drawer (`w-[320px]`) so chat area stays >= `380px` | Docked right column (`w-[348px]`, `shrink-0`) |

- **Zero horizontal overflow rule:** Every horizontal container applies `min-w-0` and `overflow-x-hidden` (checked at `320px`, `390px`, `768px`, `1024px`, and `1440px`).

---

## 5. Planned Fixes for Baseline Visual Issues (Stops 5a–5f)

The baseline Stop 5.0 screenshots surfaced five concrete visual issues; each maps directly to tokens or stops below:

1. **Washed-out disabled primary buttons (`Auth`, `Settings`, `Dialogs`)** — **Fixed in Stop 5a**:
   - *Cause:* `Button` in `client/src/components/ui/button.tsx` uses generic `disabled:opacity-50`, diluting crimson `--primary` against white or dark backgrounds and dropping contrast below `2.5:1`.
   - *Fix:* Replace opacity fading on `variant="default"` disabled state with dedicated opaque `--primary-disabled`, `--primary-disabled-foreground`, and `--primary-disabled-border` tokens (`6.17:1` light, `7.11:1` dark), keeping disabled states clearly inactive yet legible.
2. **Low-contrast text on dark-mode chat (deleted reply quote sender labels)** — **Fixed in Stop 5d (via Stop 5a token)**:
   - *Cause:* In dark mode, quoted sender names on received bubbles use `text-primary` (`#A31139`) over dark charcoal (`~2.2:1`).
   - *Fix:* Introduce `--bubble-quote-accent` (`#B00B37` light, `#FF7596` dark) paired with `--bubble-quote-bg`, raising dark quote label contrast to **5.74:1**.
3. **Mobile bottom nav staying visible inside an open chat thread** — **Fixed in Stop 5b**:
   - *Cause:* `AppNav` mobile bar remains mounted below `ChatWindow` when `activeConversationId` is open at `< 768px`, stealing ~64px vertical height above/below the composer.
   - *Fix:* Hide the mobile bottom bar whenever a conversation route/selection is active below `md:` (`768px`), relying on the chat header Back action to return to Chats/Groups + nav bar.
4. **Missing mute indicator and un-dimmed unread pill on muted conversations** — **Fixed in Stop 5c**:
   - *Cause:* `ConversationItem` renders unread counts identically in bright emerald whether muted or unmuted, with no bell-off icon.
   - *Fix:* Show a subtle `BellOff` icon beside muted conversation names/timestamps and render muted unread counts with `--unread-muted-badge` / `--unread-muted-badge-foreground` instead of `--unread-badge`.
5. **Timestamps and status ticks sitting outside message bubbles** — **Fixed in Stop 5d**:
   - *Cause:* Timestamps, `(edited)` labels, and read-receipt double-ticks currently render in a separate row beneath bubbles, inflating vertical rhythm and detaching status from the message.
   - *Fix:* Tuck timestamps, `(edited)`, and delivery/read ticks inside the bottom-right corner of bubbles using `--bubble-sent-muted` (`5.02:1` / `5.84:1`) and `--bubble-received-muted` (`6.49:1` / `7.27:1`), grouping consecutive same-sender messages cleanly.
