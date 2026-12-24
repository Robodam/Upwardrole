# UpwardRole — Complete Product Requirements Document (PRD)

**Version:** 3.0 (As-Built Production Specification)  
**Date:** December 2026  
**Live Deployment:** https://upwardrole.vercel.app  
**Repository:** https://github.com/Robodam/Upwardrole  
**Product Category:** AI-Powered Career Development, CV Engineering & Job Marketplace SaaS  
**Brand Slogan:** *"Build Your Next Move. Make Your Potential Visible."*  
**Product Journey:** `Career Profile → Job Match → Resume Studio → TrustCheck → Interview Coach → Opportunity Hub`

---

## 1. Executive Summary & Product Vision

UpwardRole is a unified, AI-powered career development and job application platform designed to help global job seekers, career changers, graduates, and international applicants turn genuine experience into clear, tailored, ATS-conscious, and credible applications.

Unlike standalone CV template generators, UpwardRole combines:
- A reusable, evidence-backed **Career Profile** (single source of truth).
- **Regional CV conventions** across 9 target countries (UK, US, Canada, Australia, Ireland, Nigeria, Germany, France, Netherlands).
- **Job Intelligence & Evidence Matching** against real job descriptions.
- **Resume Studio** with 5 ATS-conscious AST-driven templates, live preview, version history, and PDF/DOCX exports.
- **ATS Compatibility Estimator** separating formatting, keywords, and semantic requirement coverage (no guaranteed-pass claims).
- **TrustCheck** document credibility auditing (flagging unsupported claims, date conflicts, vague wording, and ungrounded metrics).
- **Interview Coach** with role-specific questions, STAR guidance, structured feedback, and saved reports.
- A persistent, fixed floating **AI Coach** scoped to the current screen.
- An integrated **Public Website & Job Marketplace** featuring UK Skilled Worker sponsor licence indicators, AI compatibility scoring, direct/external applications, and scheduled **Email Job Alerts**.
- **Monetisation & Server-Side Entitlements** powered by Stripe, PayPal, configurable plans (Free / Pro / Premium), pay-per-use AI credit packs, one-time service packs, and featured employer listings.
- **Security & Onboarding**: OAuth (Google, GitHub, LinkedIn), Email/Password auth, optional **Multi-Factor Authentication** (Authenticator App TOTP + Email OTP + hashed backup recovery codes), and an optional **10-step Interactive Guided Tour**.

---

## 2. Brand Identity & Design System

| Token | Value | Usage |
| :--- | :--- | :--- |
| **Ink** | `#17251F` | Primary light-mode typography |
| **Forest Green** | `#174C3C` | Primary brand actions, active nav pill, hero panels |
| **Emerald** | `#2F8F6B` | Focus rings, progress indicators, success accents |
| **Lime** | `#C7E7A5` | Highlights on dark forest surfaces, Recommended badges |
| **Warm Canvas** | `#F7F8F4` | Default light-mode background |
| **White Surface** | `#FFFFFF` | Cards, panels, modals |
| **Slate** | `#66736D` | Secondary copy, metadata, captions |
| **Border** | `#E3E9E4` | Hairlines, dividers, input frames |
| **Amber** | `#D99A35` | Warnings, "Needs review" badges |
| **Rose** | `#C65C5C` | Errors, destructive actions, high-severity TrustCheck flags |

- **Typography:** `Manrope` (display headings), `Inter` (body & UI controls).
- **Theming:** Full Light & Dark mode semantic CSS variables with a zero-flash inline bootstrap script and toggle in top bars & Settings.
- **Motion:** `framer-motion` wrapped in `<MotionConfig reducedMotion="user">` with consistent timing (120–180ms micro-interactions, 200–350ms page transitions, 300–500ms reveals).
- **Accessibility:** WCAG 2.2 AA target — keyboard navigation, visible focus rings, semantic HTML, ARIA labels, status badges paired with text/icons (never colour alone).

---

## 3. Target Personas

1. **Active Job Seeker** — Applying to multiple roles; needs fast, honest tailoring without losing previous CV versions.
2. **Career Changer** — Moving industries (e.g., hospitality to IT); needs help surfacing genuine transferable skills.
3. **Graduate / Entry-Level Applicant** — Limited work history; highlights projects, education, certifications, and STAR interview prep.
4. **International Applicant** — Based in one country, applying in another; keeps one Career Profile while generating region-specific CVs/Resumes and filtering UK Skilled Worker sponsor-licensed vacancies.
5. **Employer / Recruiter** — Publishes job vacancies (standard or sponsored/featured) with sponsorship disclosure.

---

## 4. Core Integrity & Anti-Fabrication Principles

1. **Never fabricate** employers, titles, dates, degrees, certifications, skills, achievements, or numerical metrics.
2. **Provenance separation** between `user_entered`, `uploaded_parsed`, `ai_suggested`, and `ai_rewritten` items, paired with `confirmed`, `pending_review`, or `rejected` review status.
3. **Human-in-the-loop approval** before any AI-proposed edit updates saved Career Profile or CV content.
4. **Application isolation:** Each application retains its own job description, `jd_hash`, target region snapshot, CV versions, ATS reports, TrustCheck reports, and interview sessions.
5. **Honest estimates:** ATS scores are estimates split by category; job match scores never guarantee employment; UK sponsor licence status distinguishes verified vs employer-reported vs unverified.
6. **Server-side security:** AI, payment, webhook, and email keys remain strictly server-side; entitlements and quotas are enforced on backend API routes, never only in the UI.

---

## 5. Architecture & Tech Stack

- **Framework:** Next.js `15.5.31` (App Router, Turbopack), React `19.1`, TypeScript strict (`noUncheckedIndexedAccess`).
- **Styling & UI:** Tailwind CSS v4, Radix UI primitives (`dialog`, `tabs`, `dropdown-menu`, `avatar`, `tooltip`, `label`, `separator`, `slot`), `lucide-react`, `framer-motion`.
- **State & Validation:** Zustand (UI state), TanStack Query v5, React Hook Form + Zod.
- **Database, Auth & Storage:** Supabase (PostgreSQL with strict Row Level Security, Supabase Auth including Email + Google/GitHub/LinkedIn OIDC + native TOTP MFA, private Storage buckets `cv-uploads` and `resume-exports`).
- **AI Engine:** Server-side `openai` SDK configured against Gemini's OpenAI-compatible endpoint (`gemini-3.5-flash-lite` fast tier, `gemini-3.5-flash` quality tier), with optional OpenAI fallback (`OPENAI_API_KEY`).
- **Document Parsing & Generation:** `unpdf` (PDF text extraction), `mammoth` (DOCX text extraction), `@react-pdf/renderer` (selectable vector PDF export), `docx` (semantic Word export), `qrcode` (TOTP QR generation).
- **Payments:** Stripe SDK v23 (`checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`, `charge.refunded`), PayPal REST Orders v2 (`create-order`, server-side `capture`).
- **Email & Scheduling:** Resend transactional API (Email MFA OTP, security notifications, branded job-alert digests) triggered by Vercel Cron (`vercel.json`: `0 8 * * *` → `/api/v1/job-alerts/dispatch`, authenticated via `CRON_SECRET`).
- **Testing:** Vitest (unit tests: `8/8` files, `28/28` tests), Playwright (E2E scaffold), live two-user Supabase RLS verifier (`tests/integration/rls-check.mjs`: `12/12` checks passing).

---

## 6. Functional Requirements & Implemented Routes

### 6.1 Public Website
- `/` — Animated hero, floating dashboard preview, interactive product showcase, features, 4-step How It Works, pricing preview, FAQ accordion, privacy reassurance, final CTA, footer.
- `/about` — Mission, product philosophy, anti-fabrication commitment.
- `/pricing` — Free / Pro / Premium cards, Monthly/Annual toggle (20% annual savings), multi-currency selector (`GBP`, `USD`, `EUR`, `CAD`), side-by-side comparison table, pay-per-use AI credit packs, one-time service packs, featured employer listings.
- `/jobs` — Public Job Marketplace with search, multi-filter panel (location, salary, work mode, employment type, sponsorship), UK Skilled Worker sponsor licence badges, save/apply controls, AI compatibility scoring.
- `/jobs/post` — Employer vacancy upload form with sponsorship licence status disclosure and moderation fields.
- `/sponsorship` — Dedicated UK Skilled Worker sponsor-licence guidance page (clearly stating no immigration guarantees).
- `/resources` — Career development guides and templates overview.
- `/contact` — Contact & support page.
- `/privacy` — Privacy policy and AI processing transparency.
- `/terms` — Terms and conditions.

### 6.2 Authentication, Security & Onboarding
- `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/auth/callback` — Email/password + OAuth (Google, GitHub, LinkedIn OIDC).
- `/mfa-verify` — Two-step verification gate (Authenticator TOTP, Email OTP, Backup Recovery Code) triggered ONLY when a user voluntarily enables MFA.
- `/onboarding` — 3-step initial preference wizard (current country, target employment region, industry, experience level, AI processing consent, optional CV import).
- **Optional Welcome & 10-Step Guided Tour** (`WelcomeAndTour`) — *Take a Guided Tour* / *Explore on My Own*; spotlights real UI elements across Dashboard, Career Profile, Resume Studio, Job Match, TrustCheck/ATS, Interview Coach, Job Marketplace/Hub, AI Coach, Settings/Security, and Billing; supports Next/Back/Pause/Skip/Finish, persisted in DB, replayable from Settings & Help Centre.
- **Optional MFA Invitation Modal** — *Set Up MFA* / *Maybe Later* / *Learn More*, persisted in DB so it never nags repeatedly.

### 6.3 Authenticated Application Workspaces
- **Shell:** Fixed, static collapsible left sidebar (`248px` ↔ `74px`, persisted in `localStorage`) with adaptive **Upgrade Plan** card/button (Free → *Upgrade Plan*, Pro → *Explore Premium*, Premium → *You're on Premium · Manage*); mobile navigation drawer; light/dark toggle; fixed floating collapsible **AI Coach** bottom-right launcher + panel.
- `/overview` — Forest welcome banner, animated counters (active applications, CVs created, interview sessions), Career Profile completeness meter, recommended next step, recent applications.
- `/career-profile` — Full CRUD for summary, experiences, achievements, skills, education, certifications, projects, volunteering; private PDF/DOCX upload & Gemini structured extraction staged as `pending_review`.
- `/job-match` & `/applications/[id]/job-match` — Job description analysis, editable essential/desirable requirements, evidence matcher distinguishing demonstrated / transferable / additional evidence needed / no evidence found.
- `/resume-studio` — 3-column desktop / Edit-Preview-Coach mobile workspace; optimistic-lock autosave (`HTTP 409` conflict protection); template switching; regional spelling & page-size overrides; inline AI rewriting (`professional`, `concise`, `clarity`, `transferable`, `deduplicate`, `tailor`) with ungrounded metric detection; live deterministic + semantic ATS checks; TrustCheck audit & issue resolution; immutable version snapshots; selectable PDF & semantic DOCX export.
- `/templates` — Gallery of all **5 active ATS-conscious templates** (`corporate_ats`, `professional_classic`, `modern_minimal`, `technical_professional`, `graduate_entry`) sharing a single canonical document AST, with live previews and modal inspection.
- `/interview-coach` — Role-specific question generation (`general`, `behavioural`, `technical`, `situational`, `competency`, `experience_specific`), one-question-at-a-time mock interviews, STAR hints, structured feedback, saved session history & completion report.
- `/applications` & `/applications/new` — Opportunity Hub with status filters, search, regional labels, CV version tracking, and application duplication.
- `/settings` — Email change (Supabase verification), password change with strength meter, light/dark appearance, JSON data export, permanent account erasure (`DELETE` confirmation), quick navigation cards (Security & MFA, Billing & Plans, Job Alerts, Replay Guided Tour).
- `/settings/security` — Optional MFA management (Authenticator App TOTP with QR + manual secret, Email OTP via Resend), backup recovery code generation/regeneration (SHA-256 hashed, shown once, invalidation warning), sign out other devices, security email alerts toggle, recent audit log.
- `/settings/billing` — Live usage allowances (`used / limit` progress bars), plan status, Monthly/Annual & currency toggles, Stripe/PayPal checkout, direct Stripe subscription switching with proration, safe period-end downgrades, saved payment method token metadata, payment history, Stripe customer portal.
- `/settings/alerts` — Enable/disable job alerts master toggle, multi-profile alert builder (titles, industry, location, work modes, min salary, sponsorship-only, freshness, frequency: instant/daily/weekly).
- `/settings/regional` — Default current country & target employment region management (9 supported countries).
- `/settings/help` — Replay Guided Tour button, honest ATS/AI FAQs, MFA recovery guidance, downgrade data-safety note.

---

## 7. Subscription Plans, Pricing & Server-Side Entitlements

| Feature / Allowance | Free (£0) | Pro (£9.99/mo · £95.88/yr) | Premium (£19.99/mo · £191.88/yr) |
| :--- | :---: | :---: | :---: |
| Reusable Career Profile | Included | Included | Included |
| Active job applications | 1 | 100 | Unlimited |
| CV versions per application | 1 | Unlimited | Unlimited |
| AI CV generations / month | 2 | 25 | 75 |
| AI Coach messages / day | 15 | 150 | 500 |
| AI CV section rewrites / day | 10 | 100 | 300 |
| Semantic ATS deep checks / day | 5 | 50 | 150 |
| TrustCheck audits / day | 3 | 30 | 100 |
| Mock interview sessions / month | 1 (max 5 Qs) | 15 (max 12 Qs) | 50 (max 15 Qs) |
| Saved marketplace jobs | 5 | 100 | Unlimited |
| Job alert profiles | 1 (Daily/Weekly) | 10 (Daily/Weekly) | Unlimited (+ Instant) |
| ATS-conscious PDF export | Included | Included | Included |
| Semantic DOCX export | — | Included | Included |
| All 5 ATS-conscious templates | Core set | All 5 | All 5 |
| Instant email job alerts | — | — | Included |

**Enforcement rules:**
- Checked server-side on every protected API endpoint via `assertFeatureAccess()` before executing the operation.
- Supports pay-as-you-go **AI credits** as overage fallback for eligible AI workflows.
- `past_due` subscriptions retain a **3-day grace window** before gracefully reverting effective access to Free — **user data (CVs, profiles, applications, saved jobs) is never deleted**.
- Additional monetisation streams: `credits_50` (£4.99), `credits_200` (£14.99), `cv_audit_pack` (£12.99), `interview_intensive` (£9.99), `employer_featured_listing` (£49.00).

---

## 8. Database Schema & Migrations

All four migrations are applied and live-verified on Supabase:

1. **`0001_initial_schema.sql`** — Core user/career/application/resume/ATS/TrustCheck/interview/assistant/subscription/audit tables, enums, `updated_at` & `handle_new_user` triggers, flat `auth.uid() = user_id` RLS, private Storage buckets (`cv-uploads`, `resume-exports`).
2. **`0002_grant_roles.sql`** — Explicit least-privilege `GRANT`/`REVOKE` rules for `authenticated` and `service_role`.
3. **`0003_marketplace_billing_alerts.sql`** — 13 tables: `employers`, `employer_members`, `job_vacancies`, `job_sponsorship_verifications`, `saved_jobs`, `job_recommendations`, `job_applications`, `notification_preferences`, `job_alerts`, `job_alert_delivery_logs`, `payment_records`, `billing_events`, `saved_payment_methods_meta`, plus 5 `subscriptions` columns.
4. **`0004_mfa_onboarding_entitlements.sql`** — 8 tables: `user_security_settings`, `mfa_otp_challenges` (service-role only), `mfa_recovery_codes` (service-role only), `security_audit_events`, `subscription_plans`, `plan_entitlements`, `usage_counters`, `subscription_change_logs`, plus 5 `profiles` tour columns (`welcome_seen_at`, `tour_completed_at`, `tour_dismissed_at`, `tour_current_step`, `tour_paused`).

---

## 9. API Surface Summary

Total production Next.js App Router build output: **67 routes** (including **51+ REST API route handlers** under `/api/v1/`):
- **Auth & Account:** `/account`, `/account/email`, `/profile`, `/profile/export`, `/regions`, `/health`
- **Security & MFA:** `/security/status`, `/security/totp/enroll`, `/security/totp/verify`, `/security/otp/send`, `/security/otp/verify`, `/security/recovery-codes/verify`, `/security/recovery-codes/regenerate`, `/security/preferences`, `/security/sessions/signout-others`
- **Career Profile:** `/career-profile`, `/career-profile/[entity]`, `/career-profile/[entity]/[id]`, `/career-profile/upload`, `/career-profile/extract`
- **Applications & Job Match:** `/applications`, `/applications/[id]`, `/applications/[id]/duplicate`, `/applications/[id]/analyze-job`, `/applications/[id]/requirements`, `/applications/[id]/requirements/[reqId]`, `/applications/[id]/match-evidence`, `/applications/[id]/evidence-matches/[matchId]`
- **Resumes, ATS, TrustCheck & Export:** `/applications/[id]/resumes`, `/applications/[id]/resumes/generate`, `/resumes/[id]`, `/resumes/[id]/sections`, `/resumes/[id]/sections/[secId]`, `/resumes/[id]/sections/[secId]/ai-action`, `/resumes/[id]/versions`, `/resumes/[id]/ats-check`, `/resumes/[id]/trustcheck`, `/trustcheck/issues/[issueId]`, `/resumes/[id]/export`
- **Interview Coach & AI Assistant:** `/interviews`, `/interviews/[id]`, `/interviews/[id]/questions/[qId]/answer`, `/interviews/[id]/complete`, `/assistant/conversations`, `/assistant/conversations/[id]`, `/assistant/conversations/[id]/messages`
- **Job Marketplace & Alerts:** `/jobs`, `/jobs/[id]/match`, `/jobs/[id]/save`, `/jobs/[id]/apply`, `/job-alerts`, `/job-alerts/[id]`, `/job-alerts/dispatch`, `/notifications/preferences`
- **Billing & Entitlements:** `/billing/overview`, `/billing/entitlements`, `/billing/change-plan`, `/billing/cancel`, `/billing/portal`, `/billing/stripe/checkout`, `/billing/stripe/webhook`, `/billing/paypal/create-order`, `/billing/paypal/capture`

---

## 10. Security, Privacy & Compliance

- Flat row-level ownership (`auth.uid() = user_id`) verified with **12/12 passing two-user RLS checks**.
- Webhook signature verification (`stripe-signature`), event deduplication (`billing_events.external_event_id` unique), server-side PayPal capture verification.
- Zero raw card numbers, CVVs, passwords, plaintext OTP codes, or plaintext recovery codes stored in Supabase.
- HMAC-SHA256 signed `HttpOnly` MFA session cookies (`ur_mfa_ok`), timing-safe hash comparisons, single-use OTP codes with expiry & attempt limits.
- Untrusted job descriptions fenced inside delimiters prior to LLM processing to resist prompt injection.
- HTML escaping in all outbound transactional emails.

---

## 11. Operational Notes & Future Enhancements

- **Current URL:** Hosted on `https://upwardrole.vercel.app/`.
- **Resend sender domain:** Uses `onboarding@resend.dev` until a custom domain is purchased and DNS-verified in Resend.
- **Twilio / SMS MFA:** Intentionally removed for the current release; Authenticator App (TOTP) and Email OTP are active.
- **Payment mode:** Currently configured with Stripe Test & PayPal Sandbox credentials; switch to Live keys and verify live webhook endpoint (`https://upwardrole.vercel.app/api/v1/billing/stripe/webhook`) prior to charging real customers.
- **Environment variables:** Managed via `.env.local` and Vercel Project Settings (documented in `.env.example`).
