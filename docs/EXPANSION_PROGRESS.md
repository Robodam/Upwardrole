# UpwardRole Full Platform Expansion — Development Progress Tracker

**Updated:** December 2026  
**Repository:** `https://github.com/Robodam/Upwardrole`  
**Live Deployment:** `https://upwardrole.vercel.app/`

---

## Completed & Operational Modules

### Existing Core (Preserved 100%)
- Public marketing website (`/`, `/about`, `/pricing`, `/jobs`, `/jobs/post`, `/jobs/[id]/edit`, `/sponsorship`, `/resources`, `/contact`, `/privacy`, `/terms`)
- Authentication (Email/Password + Google, GitHub, LinkedIn OIDC), mandatory MFA enforcement (TOTP + Email OTP + SHA-256 recovery codes), 10-min HttpOnly inactivity sessions (`user_sessions`) & 9-min warning modal with cross-tab sync
- Branded UpwardRole favicon & PWA icons in `public/`
- Career Profile + PDF/DOCX extraction + 9-country Regional Resume Engine
- Job Match + Evidence Matcher + Resume Studio (5 AST templates, PDF & DOCX export, ATS Checker, TrustCheck)
- Interview Coach (AI mock interviews with STAR feedback)
- Opportunity Hub + Job Marketplace (decimal hourly & annual salaries, owner-only edit/delete, UK sponsor indicators)
- Stripe & PayPal billing + webhooks + server-side entitlements (`0004_mfa_onboarding_entitlements.sql`)
- Optional Welcome & 10-step Guided Tour + fixed collapsible sidebar + floating AI Coach

### Expansion Modules Added (`0006_platform_expansion.sql`)
- **Expanded Entitlements:** `interview_max_duration_min` (Free 10m / Pro 60m / Premium 120m), `interview_monthly_minutes` (30m / 300m / 900m), `group_interview_max_participants` (2 / 6 / 15), `profile_viewers_limit` (4 / 25 / Unlimited), `sponsored_ads_limit` (2 / 10 / 50)
- **30-Day Free Trial API:** `/api/v1/billing/trial` with duplicate-trial prevention (`has_used_trial`) and explicit consent
- **Membership Star Badges:** `MembershipBadge` (Free 1 star, Pro 2 emerald stars, Premium 3 lime stars)
- **Notification Centre (`/notifications`):** real DB notifications across 6 categories with unread count & mark-read
- **Universal Search (`GET /api/v1/search` + top-bar launcher):** searches Jobs, People, Companies, Community Posts, Messages, and Help Articles
- **Post-Apply Job Alert Prompt:** integrated directly after applying in Job Marketplace
- **Interview Centre (`/interview-centre` & `/interview-centre/room/[id]`):** AI/1:1/Group room scheduler, server-enforced duration & monthly minute allowances, CSV/vCard partner uploader with consent, Resend email invites, optional save/recording consent, pre-interview messaging thread
- **GitHub Integration (`/api/v1/integrations/github/*`):** OAuth connect/disconnect, public repo fetch, AI CV description transformer (zero fabrication)
- **LinkedIn Import (`/api/v1/integrations/linkedin/import`):** Official OAuth pathway note + working PDF/JSON/text profile importer
- **Messages (`/messages`):** 1:1 & group chats, 15-minute server-enforced edit window with `(edited)` indicator, search, filters, reactions, delete, block/report, and `START MOCK INTERVIEW` toggle
- **Network (`/network`):** Discover professionals, connection requests (send/accept/ignore/withdraw), followers/following, profile viewers (4-viewer Free cap)
- **Community (`/community`):** Text/article/achievement/job/tip posts, likes, comments, reshares, privacy selector, moderation reporting
- **Advertising Manager (`/advertising`):** Campaign creation (Free cap: 2 active ads enforced server-side), impressions/clicks/CTR analytics, Sponsored labels
- **My Career Growth (`/career-growth`):** Live monthly metrics computed from real DB rows + on-demand AI monthly feedback report saved to `career_reports`
- **GDPR Cookie Consent Banner & Privacy Centre (`/settings/privacy`):** Accept all / Reject optional / Manage preferences, DSR workflow, connected accounts, export & erasure
- **Transparency Centre (`/transparency`), Legal Information Centre (`/legal`), Expanded Help Centre & Support Tickets (`/settings/help`), Feedback submissions**
- **Admin Centre (`/admin`):** Strict RBAC (`admin_roles`), Admin/User Mode switch (visible ONLY to verified admins), secure bootstrap route gated by `ADMIN_BOOTSTRAP_SECRET` + verified email, moderation queue, announcements, feedback triage, seasonal campaigns, immutable audit logs with reversible actions

---

## Required External Credentials & Cost Notes

| Variable | Purpose | Cost / Note |
| :--- | :--- | :--- |
| `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET` | GitHub repo import OAuth | Free (GitHub Developer Settings) |
| `LINKEDIN_OAUTH_CLIENT_ID`, `LINKEDIN_OAUTH_CLIENT_SECRET` | LinkedIn OIDC sign-in / permitted import | Free (LinkedIn Developer Portal); full profile export uses PDF/JSON import |
| `DAILY_API_KEY` | Managed WebRTC group video rooms | Free starter tier available on Daily.co; pay-per-participant-minute at scale |
| `ADMIN_BOOTSTRAP_SECRET` | One-time verified admin provisioning | Internal secret (`crypto.randomBytes(32)`) |
| `NEXT_PUBLIC_GA4_MEASUREMENT_ID` | Optional GDPR-gated analytics | Free (Google Analytics 4) |

---

## Outstanding External Items (Require Credentials / Approval)
1. Apply `supabase/migrations/0006_platform_expansion.sql` in Supabase SQL Editor.
2. Add GitHub OAuth credentials to enable one-click GitHub repo import.
3. Add `DAILY_API_KEY` to turn video room URLs into hosted Daily.co WebRTC rooms (until configured, scheduling, pre-interview chat, invitations, and room waiting UI all operate cleanly with an honest configuration notice).
4. Set `ADMIN_BOOTSTRAP_SECRET` in Vercel & call `POST /api/v1/admin/bootstrap` once while signed in with a verified eligible admin email (`dammyadeniye@gmail.com` or `damiadeniy@gmail.com`).
5. Verify a custom domain in Resend so transactional Email OTPs, interview invites, and job alerts deliver to arbitrary external email addresses.
6. Switch Stripe & PayPal from test/sandbox to live mode when ready to charge real customers.
