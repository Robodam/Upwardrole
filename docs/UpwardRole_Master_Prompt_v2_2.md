# UpwardRole — Platform Expansion & Implementation Master Prompt

**Version:** 2.2 (Includes Sections 0–30)  
**Purpose:** Extend the existing UpwardRole website and authenticated application into a connected career, recruitment, networking, governance, and professional community platform.

---

## Core Architecture & Brand Rules
- Preserve the existing Next.js, TypeScript, Tailwind CSS, Supabase PostgreSQL/Auth/Storage, server-side AI, Zod, Stripe/PayPal, Resend, and Vercel architecture.
- Visual identity: Forest Green `#174C3C`, Emerald `#2F8F6B`, Lime `#C7E7A5`, Warm Canvas `#F7F8F4`, Ink `#17251F`.
- Brand naming: **UR Coach** everywhere (never "AI Coach" or "OpenAI Coach" in user-facing UI).
- Navigation:
  - Left sidebar focused on core career workspace destinations (with live uploaded profile picture beside the user's name and icon-only collapse toggle).
  - Top-right navigation houses **Network**, **Community**, **Messages**, and **Notifications** with live unread counts.
  - Profile-image dropdown provides Settings categories, **Authenticated App Language Selector**, Admin/User mode switch (admins only), and Sign Out.
  - Public website language selector lives **only** in the **bottom-right of the website footer**.
- Security: Strict Supabase RLS, server-side RBAC, append-only `admin_audit_logs`, Super Admin veto/approval gate (`admin_pending_actions`), MFA enforcement, 10-minute HttpOnly `ur_session` cookie, sanitised copy/paste, formula-injection-safe exports, zero exposed secrets.

---

## Feature Specifications (Sections 0–26 Summary)
- **Authentication & Accounts:** Unique normalised emails, Google/LinkedIn/GitHub OAuth (Supabase callback `https://hthvovodjbxscohuwqya.supabase.co/auth/v1/callback`), TOTP & Email OTP MFA, 10-minute inactivity timeout.
- **Career Profile & Resume Studio:** Profile photo/avatar, GitHub/LinkedIn project imports with user review, AST-based CV templates, ATS Checker, TrustCheck, PDF/DOCX export.
- **Interview Centre & In-Chat Calls:** AI mock interviews, 1:1 & group video interviews (10-min free cap, server-enforced allowances), direct chat audio/video calls with off-by-default per-participant recording consent.
- **Jobs, Alerts & Marketplace:** Decimal hourly/annual salary validation, owner-only job editing/deletion, UK sponsor status indicators, application-triggered job alerts, Resend digests.
- **Messaging & Community:** 1:1 & group chats, 15-minute edit window, safe sanitised copy/paste, emoji picker with recents, curated sticker library, reactions, photo/video/PDF/DOCX uploads, author-enforced content controls (likes/comments/reshares/messages/calls).
- **Regional Preferences:** Country/CV region, language, currency, timezone, date format, 12h/24h time format, measurement units, job locations, remote preference.
- **Governance & Admin:** 6-role RBAC hierarchy (`super_admin`, `admin`, `moderator`, `support`, `content_manager`, `marketing_manager`), user suspend/block/ban/reactivate, content hide/restore/soft-delete, feature flags, Super Admin veto queue, append-only audit logs.

---

## Section 27 — Career Profile Replacement & Deletion Workflow
- Clearly labelled **Delete career profile and start again** action inside Career Profile.
- Explicit explanation of what will be deleted (headline, summary/bio, employment history, education, skills, certifications, projects, links, imported GitHub/LinkedIn project data, profile-specific CV drafts) vs what stays intact (account login, email, billing/subscriptions, messages, applications, interview history).
- Requires explicit typed confirmation phrase (`DELETE MY PROFILE`) before executing transactional/resumable server-side cleanup.
- Immediately unlocks a clean state so the user can create a new profile or upload a replacement CV right away.
- Logs the operation in `admin_audit_logs` without storing deleted personal profile contents.

---

## Section 28 — Feature-Level User Feedback & Admin Feedback Intelligence
- Contextual, non-blocking **1–5 star** rating prompt (`"How was your experience?"`) with optional written reason, Skip/Dismiss, privacy link, and cooldown frequency caps (`feedback_prompt_events`).
- Private **Admin Feedback Centre** (`view_feedback` / `export_feedback` permission-checked server-side, never accessible to ordinary users):
  - Filters by feature, star rating, date range, and review status.
  - Displays average rating, median rating, total count, rating distribution, and individual submissions.
  - Mark items as `reviewed` or `actioned` without altering the user's star rating or original text.
  - **Export Dropdown**: Immediate/custom range, current week, previous week, current month, previous month — **CSV & XLSX** with spreadsheet formula-injection protection and audit logging (`feedback_exports`).
  - **Weekly & Monthly Critical Analysis & Growth Recommendations**: Real evidence-based aggregation separating measured facts from AI/heuristic theme analysis, small-sample warnings, historical report storage (`feedback_reports`), and on-demand **Analyse feedback now**.

---

## Section 29 — Seasonal Christmas Branding & Subtle Snowfall
- Non-destructive seasonal **Christmas hat** overlay variant on the existing UpwardRole logo mark (original logo and favicon assets remain untouched).
- Subtle, lightweight, `pointer-events-none` falling snowflakes across the public website and authenticated app.
- Bounded particle count, pauses in hidden/background tabs, disabled automatically for `prefers-reduced-motion`, suppressed during active audio/video calls, and user-toggleable.
- Admin-configurable schedule (`christmas_campaign` in `platform_settings`) with `enabled`, `showHat`, `showSnowfall`, `startDate`, and `endDate` — auto-reverts outside campaign dates.
- **Global Search Focus Integrity:** Typing in the app search field retains focus and cursor/caret position across debounced requests and result updates without remounting the input.

---

## Section 30 — GIFs, Memes, Expandable Chat Windows & Unread Message Indicators
- **GIF & Meme Support in All Chat Boxes:** Server-side proxy (`GET /api/v1/media/gifs`) supporting official GIF provider APIs (`GIPHY_API_KEY` or `TENOR_API_KEY`) with safe content-rating filters, search, trending, categories, preview before deliberate Send, reduced-motion static pause option, and honest configuration notice if keys are missing (while ordinary meme image upload remains available).
- **Expand / Maximise Chat Box Control:** Top-right icon on every chat panel (`FloatingMessagesDock` and `/messages`) toggling between normal and expanded/near-fullscreen view (`Expand chat` / `Restore chat`) while preserving active conversation, draft text, scroll position, unsent attachment, and call controls.
- **Unread Message Indicators:** Exact per-user **unread counts** in conversation list and header badge, stronger typography for unread conversations, **"New messages" divider** inside open conversations, independent per-participant read cursors in group chats, and **Mark as unread** action that never affects other members' read state.
