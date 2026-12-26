# UpwardRole — Platform Expansion & Implementation Master Prompt

**Version:** 2.3 (Includes Sections 0–31)  
**Purpose:** Authoritative specification covering the full UpwardRole website and authenticated platform.

See also: [UpwardRole_Master_Prompt_v2_2.md](./UpwardRole_Master_Prompt_v2_2.md) for Sections 0–30.

---

## Section 31 — Expanded Community Media, Help Centre, Presence, Availability, Calls & Post-Auth Transition

### 31.1 Integrated Christmas Hat Logo & Favicon
- Standalone SVG favicon `public/favicon-christmas.svg` with the Santa hat integrated directly into the browser-tab icon artwork.
- Automatically swapped into `<link rel="icon">` only when the admin-scheduled `christmas_campaign` is active (original `favicon.svg` and PNG icons remain untouched).

### 31.2 Inline Search Bar & Full Emoji Picker Visibility
- **Emoji/Sticker/GIF Picker** anchored cleanly to the left (`left-0 bottom-11` on desktop, responsive fixed bottom sheet on mobile) so all columns are fully visible inside both normal and expanded chat boxes on laptop and mobile screens.
- **Static Top-Left Search Bar** inside the authenticated header: results drop down directly underneath the input when active/focused — never a full-screen dimmed modal popup. `Ctrl+K` focuses the inline input directly.
- Emoji/GIF/meme controls extended across **Direct Messages, Group Chats, Community Posts, and Comments**.

### 31.3 Feature & Page Help Guide
- Searchable Help Centre (`/settings/help`) covering every real shipped feature, route, step-by-step instructions, plan requirements, privacy implications, and troubleshooting.
- Contextual `?` Help icon in the top-right header opening the guide topic matching the current route.
- Separate **"Was this guide helpful?"** votes (`help_article_votes`) kept independent from 1–5 star feature-visit ratings.

### 31.4 Feature/Page Visit Rating Prompt
- Compact, non-blocking 1–5 star prompt triggered once per genuine route visit inside the authenticated workspace (never repeats on rerender/refresh of the same visit; Skip/Dismiss clears it for that visit; re-offered on the next genuine visit).
- Submitted ratings flow straight to the private Admin Feedback Centre (`/admin/feedback`).

### 31.5 Online/Offline Presence in Chat & Messages
- Accessible presence labels (`Online`, `Offline`, `Hidden`) beside conversations in `/messages` and `FloatingMessagesDock`, derived from heartbeat `last_seen_at` (5-minute window) and respecting each member's `show_presence` and `availability_status` privacy choices.

### 31.6 User-Selectable Availability Status Beside Bottom-Left Profile
- Manual availability selector right beside/beneath the user's name and uploaded photo in the left sidebar footer:
  - **Active**
  - **Busy**
  - **Working out of office** (user-selected label, never inferred location)
  - **Appear offline**
- Persisted via `/api/v1/presence` across sessions and devices, independent from automatic connection presence.

### 31.7 Audio & Video Calls Directly From Every Chat Box Header
- Audio Call & Video Call buttons added to `FloatingMessagesDock` header (matching `/messages`), invoking `/api/v1/messages/calls` and rendering `InChatCallPanel` with off-by-default per-participant recording consent.

### 31.8 Branded Post-Registration & Post-Sign-In Loading Experience
- `src/app/(app)/loading.tsx` and brand-consistent forest/emerald/lime animated transition (`role="status"`, reduced-motion aware, zero artificial delay) while session, profile, and entitlements load.
