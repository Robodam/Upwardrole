# UpwardRole — Technical Product Requirements Document (Technical PRD)

| Field | Value |
|---|---|
| **Product** | UpwardRole (stylized wordmark: `upwardrole`) |
| **Document Type** | Technical PRD / Engineering Specification |
| **Version** | 1.0 |
| **Status** | Draft — Ready for Engineering Review |
| **Date** | 2026-12-22 |
| **Source Documents** | [UpwardRole_PRD_v2.md](./UpwardRole_PRD_v2.md) (internal v1.0), [UpwardRole_Master_Build_Prompt.md](./UpwardRole_Master_Build_Prompt.md) |
| **Delivery Target** | MVP (modular monolith, responsive web app) |
| **Target Launch Market** | UK-first (GBP pricing) with global multi-region support (9 initial regions) |

---

## 1. Purpose, Scope & Reconciliation of Source Documents

This Technical PRD translates the functional vision, UX rules, and AI integrity principles in `UpwardRole_PRD_v2.md` and `UpwardRole_Master_Build_Prompt.md` into an implementable engineering specification covering architecture, data modeling, API contracts, AI workflows, deterministic engines, security, testing, and phased delivery.

### 1.1 Source Document Discrepancies & Resolutions

| Topic | Discrepancy in Source Docs | Resolution Adopted in This Spec |
|---|---|---|
| **Document versioning** | File is named `UpwardRole_PRD_v2.md`, internal header states `Version: 1.0`. | Treat `UpwardRole_PRD_v2.md` as product baseline v1.0; this document is Technical PRD v1.0. |
| **UI term: "CV" vs "Resume"** | §6.3 names route/feature "Resume Studio"; §18 mandates "CV" for UK-facing UI and "Resume" where standard. | Keep internal routes/code/DB canonical (`resume`, `/resume-studio`). Use a regional `docTerm` helper (`"CV"` for UK/IE/DE/FR/NL/AU/NG defaults, `"Resume"` for US/CA) for user-facing labels. |
| **DOCX export timing** | §3.6 lists PDF and DOCX export; §11 marks PDF as MVP Must-Have and DOCX as "can follow if time is constrained" / Phase 2. | Architect the shared document AST and exporter interface for both from Day 1. Ship **PDF export in MVP Sprint 1**; ship **DOCX export as MVP fast-follow** (behind exporter capability flag). |
| **Templates count** | §3.6 defines 5 templates; §11 allows "one or more clean templates" in MVP. | Implement the pluggable template registry with **3 templates in MVP** (`Corporate ATS`, `Professional Classic`, `Modern Minimal`) and add `Technical Professional` & `Graduate / Entry-Level` immediately after (all 5 before full v1 launch). |
| **Missing schema entities** | §8 lists 19 tables, omitting `projects`, `volunteering`, `trustcheck_reports`, `trustcheck_issues`, `uploaded_files`, `resume_exports`, `ai_usage_logs`, and `subscriptions`/entitlements. | Explicitly define all supporting tables in Section 4 so every PRD feature has complete persistence and RLS coverage. |
| **Billing / Pricing** | §14 proposes Free (£0), Pro (£9.99/mo), Premium (£19.99/mo) as hypotheses. | Build **entitlement/quota enforcement hooks** in MVP (`plan_tier` defaulting to `free` or beta override) without blocking MVP launch on Stripe checkout integration. Payment gateway is Phase 2. |

### 1.2 In-Scope (MVP) vs. Out-of-Scope (Phase 2+)

- **In Scope (MVP):** Email auth & onboarding, reusable Career Profile (with provenance & AI extraction), 9-region configurable engine, Job Intelligence, Evidence Matcher, Resume Studio (editable + live preview + autosave + versioning + PDF export, DOCX fast-follow), Hybrid Live ATS Checker, TrustCheck, Contextual AI Coach (desktop right rail + mobile sheet), Interview Coach (question gen + text mock interview + STAR feedback + report), Opportunity Hub, Account/Privacy settings (export + deletion), Marketing Landing Page, usage metering.
- **Out of Scope (Phase 2+):** Voice-based mock interviews, external job-board / LinkedIn scraping or OAuth import, third-party recruiter ATS API integrations, multi-language UI translation (beyond regional spelling/terminology guidance for generated CVs), Stripe/Paddle live billing (unless requested during build), collaborative sharing/coach portals, mobile native apps.

### 1.3 Core Engineering Principles

1. **Modular monolith, deliberately small stack:** No microservices, message brokers, or separate Python backend for MVP. All core product logic lives in typed TypeScript modules inside Next.js.
2. **Deterministic first, LLM second:** Regional rules, schema validation, provenance checking, formatting ATS checks, keyword normalization, basic TrustCheck date/duplicate rules, and PDF/DOCX rendering are pure deterministic TypeScript. OpenAI supplies inference only.
3. **Zero fabrication by construction:** AI outputs never directly mutate confirmed user data or saved resume documents. Every factual claim or match carries source-record provenance validated server-side.
4. **Application isolation:** Each application owns an immutable-friendly snapshot of its target region config, job description, extracted requirements, evidence matches, resume versions, ATS/TrustCheck reports, and interview sessions. Editing a Career Profile does not silently overwrite existing exported resumes.

---

## 2. System Architecture Overview

### 2.1 High-Level Architecture

```mermaid
flowchart TB
    subgraph Client["Browser / Responsive Web App"]
        UI["Next.js App Router UI (React + Tailwind + shadcn/ui)"]
        State["Client State (Zustand) + Server Cache (TanStack Query)"]
        DetATS["Deterministic ATS & TrustCheck Pre-checks (Pure TS)"]
        Preview["Live Document Preview (Shared Resume AST)"]
    end

    subgraph Edge["Vercel / Next.js Server"]
        MW["Middleware (Auth Session Refresh + Route Guards)"]
        RSC["Server Components (SSR Data & Auth Bootstrap)"]
        API["Route Handlers (/api/v1/**) & Server Actions"]
        AIOrch["AI Orchestration Layer (9 Logical Workflows + Zod)"]
        Val["Provenance & Integrity Validator"]
        RegEng["Regional Rules Engine (9 Regions)"]
        Parser["Document Parser (PDF / DOCX)"]
        Exporter["Export Engine (PDF / DOCX)"]
    end

    subgraph Data["Supabase Platform"]
        Auth["Supabase Auth (Email, Verify, Reset, SSR Cookies)"]
        PG["PostgreSQL + Row Level Security (RLS)"]
        Storage["Supabase Storage (Private Buckets + Signed URLs)"]
    end

    subgraph External["External Services"]
        OpenAI["OpenAI API (Structured Outputs + Streaming)"]
        Email["Transactional Email / Auth SMTP (Resend)"]
    end

    UI <--> State
    UI --> DetATS
    UI --> Preview
    Client <--> MW
    MW --> RSC
    MW --> API
    RSC --> PG
    API --> RegEng
    API --> Parser
    API --> Exporter
    API --> AIOrch
    AIOrch --> Val
    AIOrch <--> OpenAI
    Val --> PG
    API <--> PG
    API <--> Storage
    MW <--> Auth
    Auth --> Email
```

### 2.2 Technology Stack

| Layer | Selection | Notes / Version Guidance |
|---|---|---|
| **Runtime & Framework** | Next.js (App Router, TypeScript strict mode) | Target latest stable LTS-compatible Next.js (15.x) + React 19. |
| **Styling & Tokens** | Tailwind CSS + CSS custom properties | Brand tokens mapped in `:root` and Tailwind theme config. |
| **UI Components** | shadcn/ui (Radix UI primitives) | Accessible dialogs, sheets, tabs, dropdowns, tooltips, focus management. |
| **Typography** | `next/font/google` (`Manrope`, `Inter`) | Self-hosted at build time; zero CLS fallback metrics. Document templates use safe PDF/web stacks. |
| **Icons** | `lucide-react` | Consistent stroke icons paired with text labels (never color-only status). |
| **Forms & Validation** | React Hook Form + Zod | Shared Zod schemas across client forms, API handlers, and AI outputs. |
| **Client State** | Zustand | UI-only state: AI Coach open/collapsed, mobile Edit/Preview tab, unsaved dirty flags, toast queue. |
| **Server State** | TanStack Query v5 | Caching, optimistic updates, autosave mutation serialization, retry/offline queue. |
| **Database & Auth** | Supabase (PostgreSQL 15+ + `@supabase/ssr`) | RLS enforced on every user-owned table. Server client for RSC/API, browser client restricted to auth flows. |
| **Storage** | Supabase Storage (private buckets) | `cv-uploads` and `resume-exports`, accessed only via short-lived signed URLs (60–300s). |
| **AI Provider** | OpenAI SDK (`openai`) | Structured Outputs (`response_format` with Zod) + streaming SSE for AI Coach. Keys strictly server-side. |
| **File Parsing** | `unpdf` (or `pdfjs-dist` with server-safe config) + `mammoth` | Extract plain text from uploaded PDF/DOCX without native binary dependencies. |
| **PDF Export** | `@react-pdf/renderer` (server route) | Deterministic vector PDF, selectable text (ATS-parseable), Vercel-serverless safe (no headless Chromium). |
| **DOCX Export** | `docx` | Programmatic semantic OOXML generation (real headings, bullet lists, zero nested layout tables). |
| **Hosting & VCS** | Vercel + GitHub | Preview deploys per PR; Supabase migration workflow via Supabase CLI. |
| **Testing** | Vitest + React Testing Library + Playwright | Unit (deterministic engines), API/RLS integration, E2E responsive flows. |
| **Observability** | Structured JSON logs + Sentry (optional MVP) + `ai_usage_logs` table | Never log raw CV text, full JDs, or API keys in telemetry. |

### 2.3 Proposed Repository Structure

```text
upwardrole/
├── supabase/
│   ├── migrations/              # Ordered SQL migrations + RLS policies
│   ├── seed.sql                 # Regional reference seed & local dev fixtures
│   └── config.toml
├── src/
│   ├── app/
│   │   ├── (marketing)/         # Landing page, pricing, privacy, terms
│   │   ├── (auth)/              # login, signup, verify, forgot-password, reset-password
│   │   ├── (onboarding)/        # onboarding wizard (country, target region, level, optional CV)
│   │   ├── (app)/               # Authenticated app shell (Sidebar + Workspace + AI Coach)
│   │   │   ├── overview/
│   │   │   ├── career-profile/
│   │   │   ├── applications/
│   │   │   │   ├── page.tsx     # Opportunity Hub
│   │   │   │   ├── new/
│   │   │   │   └── [applicationId]/
│   │   │   │       ├── page.tsx         # Application workspace overview
│   │   │   │       ├── job-match/       # Job Intelligence + Evidence Matcher
│   │   │   │       ├── resume-studio/   # Editor + Live Preview + ATS + TrustCheck
│   │   │   │       └── interview-coach/ # Prep + Mock Interview + Final Report
│   │   │   ├── job-match/       # Quick launcher / selector into active application
│   │   │   ├── resume-studio/   # Quick launcher / latest active resume
│   │   │   ├── interview-coach/ # Session list + standalone/app-linked creator
│   │   │   ├── templates/       # Template gallery preview
│   │   │   └── settings/        # regional, account-privacy, help
│   │   └── api/
│   │       └── v1/              # Versioned Route Handlers (see Section 6)
│   ├── components/
│   │   ├── ui/                  # shadcn/ui primitives
│   │   ├── brand/               # Logo mark, upward-path motif, empty-state SVGs
│   │   ├── layout/              # AppShell, Sidebar, MobileNav, StickyActionBar
│   │   ├── assistant/           # AI Coach rail (desktop) + Sheet/FAB (mobile)
│   │   ├── career-profile/
│   │   ├── job-match/
│   │   ├── resume-studio/
│   │   │   ├── editor/
│   │   │   ├── preview/         # HTML live preview templates (matched to PDF AST)
│   │   │   ├── ats/
│   │   │   └── trustcheck/
│   │   └── interview-coach/
│   ├── lib/
│   │   ├── supabase/            # client.ts, server.ts, admin.ts, middleware.ts
│   │   ├── ai/
│   │   │   ├── client.ts        # OpenAI wrapper: timeout, retry, token logging, rate limits
│   │   │   ├── prompts/         # Versioned prompt builders (1 file per workflow)
│   │   │   ├── schemas/         # Zod schemas for all 9 AI workflows
│   │   │   ├── workflows/       # Orchestrators combining prompt + schema + validator
│   │   │   └── validator.ts     # Provenance & anti-fabrication verifier
│   │   ├── regional/            # Region configs (9 countries), glossary, date formatters
│   │   ├── ats/                 # Deterministic scoring engine (keywords, format, structure)
│   │   ├── trustcheck/          # Deterministic date/duplicate/vague-claim analyzers
│   │   ├── documents/
│   │   │   ├── schema.ts        # Canonical ResumeDocument AST (shared across HTML/PDF/DOCX)
│   │   │   ├── parser.ts        # PDF & DOCX upload extraction + sanitization
│   │   │   ├── pdf/             # @react-pdf/renderer templates + font registration
│   │   │   └── docx/            # docx library template builders
│   │   ├── quotas/              # Plan entitlements & rate limiter
│   │   └── utils/               # Copy localization (CV/Resume), error classes, logger
│   └── types/                   # Generated Supabase DB types + shared domain types
└── tests/
    ├── unit/
    ├── integration/
    └── e2e/
```

---

## 3. Design System & Frontend Architecture

### 3.1 Design Tokens

All tokens are defined as CSS custom properties in `globals.css` and exposed via Tailwind config so no component uses raw hex values.

| Token Name | Hex | Role & Contrast Guidance |
|---|---|---|
| `--ur-ink` | `#17251F` | Primary text & headings (contrast vs `#F7F8F4` > 14:1, vs `#FFFFFF` > 15:1) |
| `--ur-forest` | `#174C3C` | Primary brand color, active nav, primary buttons (white text > 9.5:1) |
| `--ur-emerald` | `#2F8F6B` | Progress, positive highlights, interactive accents (use darker tint `#216B4F` for small text on white to guarantee ≥ 4.5:1) |
| `--ur-lime` | `#C7E7A5` | Small decorative/progress accents only; never body text or large backgrounds |
| `--ur-canvas` | `#F7F8F4` | Main application warm background |
| `--ur-surface` | `#FFFFFF` | Cards, editor panel, document preview sheet |
| `--ur-slate` | `#66736D` | Secondary copy (verify contrast vs `#FFFFFF` ≈ 4.9:1, vs `#F7F8F4` ≈ 4.6:1; avoid on tinted backgrounds without darkening) |
| `--ur-border` | `#E3E9E4` | Dividers, outlines, subtle hairlines |
| `--ur-amber` | `#D99A35` | Caution / "Needs evidence" / TrustCheck warning (pair with dark ink `#17251F` text & warning icon) |
| `--ur-rose` | `#C65C5C` | Errors / critical warnings / destructive confirmation |

> **Accessibility rule:** Every status badge (application status, Evidence Match category, ATS severity, TrustCheck issue) must render **icon + text label + semantic token**, never color alone.

### 3.2 Layout Breakpoints & Shell Geometry

| Breakpoint | Width | Navigation | Main Workspace | AI Coach | Resume Studio |
|---|---|---|---|---|---|
| **Mobile** | `< 768px` | Compact top bar + slide-out drawer (or bottom nav for top 4 routes) | Single column, max 100vw, zero horizontal overflow | Floating action button → full-screen sheet / bottom drawer | Segmented toggle: `Edit` / `Preview` / `Checks` (ATS + TrustCheck) |
| **Tablet** | `768–1199px` | Collapsible rail or drawer | Flexible single/split pane | Overlay right drawer (`320–360px`) | Toggleable split or `Edit` / `Preview` tabs |
| **Desktop** | `≥ 1200px` | Fixed left sidebar (`248px`) | Flexible (`minmax(0, 1fr)`), readable max-width on reading screens | Persistent collapsible right panel (`320px`) | 3-panel layout (`≥ 1360px`): Editor + Live Preview (min readable width `520px`, scaled smoothly) + Collapsible AI Coach (`320px`). Between `1200–1359px`, AI Coach overlays on open to protect preview readability. |

### 3.3 Client State vs. Server State Boundaries

- **Server State (TanStack Query):** Profiles, career items, applications, job requirements, evidence matches, resume versions/sections, ATS/TrustCheck reports, interview sessions, assistant conversations/messages.
- **Form State (React Hook Form + Zod):** Career Profile item forms, Job Description intake, Settings forms, Resume section editing buffers.
- **UI State (Zustand):** `assistantOpen`, `assistantActiveContext`, `resumeStudioMobileTab`, `resumePreviewZoom`, `dirtySectionIds`, `autosaveState` (`idle | saving | saved | offline | error`), `lastSavedAt`, `pendingProposals[]`.
- **URL State:** Active `applicationId`, `resumeId` (version selector), `tab` (`ats` / `trustcheck` / `sections`), Opportunity Hub filters (`status`, `region`, `sort`, `q`).

### 3.4 Autosave & Concurrency State Machine

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Dirty: User edits section / reorders
    Dirty --> Saving: 800ms debounce OR blur OR explicit Save
    Saving --> Saved: HTTP 200 (updates updated_at & revision)
    Saving --> Conflict: HTTP 409 (stale base_revision)
    Saving --> Offline: Network unavailable
    Saving --> Error: HTTP 5xx / timeout
    Offline --> Saving: window online event OR Retry click
    Error --> Saving: Exponential retry (max 3) OR manual Retry
    Conflict --> Idle: Reload latest or Save as New Version
    Saved --> Dirty: Subsequent edit
    Saved --> Idle: 3s calm indicator
```

- **Optimistic locking:** `resumes` stores an integer `revision`. Every `PATCH` sends `expectedRevision`. If mismatched, the server returns `409 Conflict` so two open tabs never silently overwrite each other.
- **Version snapshots:** Autosave mutates the active **draft** resume version (`is_locked = false`). Exporting a resume, switching target region for a new branch, clicking "Save Version", or accepting a major AI rewrite allows snapshotting an immutable version (`parent_resume_id` chain).

### 3.5 Motion & Accessibility Rules

- Transitions: `150–220ms` ease-out for tabs, sheets, drawers; wrapped with `motion-reduce:transition-none`.
- Progress indicators appear **only** for real async work (AI calls, file parsing, PDF generation).
- Full keyboard navigation: `Tab` order matches visual reading order, `Escape` closes drawers/sheets/dialogs, visible `2px` focus rings (`outline-offset-2`), skip-to-content link, semantic `<nav>`, `<main>`, `<aside>`, `<h1>–<h3>` hierarchy.
- `aria-live="polite"` announcements for autosave status transitions, AI Coach response completion, and validation errors.

---

## 4. Domain Data Model & PostgreSQL Schema

### 4.1 Entity-Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : owns
    PROFILES ||--o| SUBSCRIPTIONS : has
    PROFILES ||--|| CAREER_PROFILES : owns
    CAREER_PROFILES ||--o{ EXPERIENCES : contains
    CAREER_PROFILES ||--o{ ACHIEVEMENTS : contains
    CAREER_PROFILES ||--o{ SKILLS : contains
    CAREER_PROFILES ||--o{ EDUCATION : contains
    CAREER_PROFILES ||--o{ CERTIFICATIONS : contains
    CAREER_PROFILES ||--o{ PROJECTS : contains
    CAREER_PROFILES ||--o{ VOLUNTEERING : contains
    EXPERIENCES ||--o{ ACHIEVEMENTS : supports

    PROFILES ||--o{ UPLOADED_FILES : uploads
    PROFILES ||--o{ APPLICATIONS : creates
    APPLICATIONS ||--o{ JOB_REQUIREMENTS : extracts
    JOB_REQUIREMENTS ||--o{ EVIDENCE_MATCHES : maps
    APPLICATIONS ||--o{ RESUMES : versions
    RESUMES ||--o{ RESUME_SECTIONS : contains
    RESUMES ||--o{ RESUME_EXPORTS : exports
    RESUMES ||--o{ ATS_REPORTS : evaluates
    RESUMES ||--o{ TRUSTCHECK_REPORTS : audits
    TRUSTCHECK_REPORTS ||--o{ TRUSTCHECK_ISSUES : lists

    APPLICATIONS ||--o{ INTERVIEW_SESSIONS : links
    RESUMES ||--o{ INTERVIEW_SESSIONS : grounds
    INTERVIEW_SESSIONS ||--o{ INTERVIEW_QUESTIONS : has
    INTERVIEW_QUESTIONS ||--o| INTERVIEW_ANSWERS : receives
    INTERVIEW_ANSWERS ||--o| INTERVIEW_FEEDBACK : evaluates

    PROFILES ||--o{ ASSISTANT_CONVERSATIONS : owns
    APPLICATIONS ||--o{ ASSISTANT_CONVERSATIONS : scopes
    ASSISTANT_CONVERSATIONS ||--o{ ASSISTANT_MESSAGES : contains
    PROFILES ||--o{ AI_USAGE_LOGS : logs
```

### 4.2 Core Enum Types

```sql
create type experience_level as enum (
  'student_graduate', 'entry', 'mid', 'senior', 'lead_manager', 'executive', 'career_changer'
);
create type provenance_origin as enum (
  'user_entered', 'uploaded_parsed', 'ai_suggested', 'ai_rewritten'
);
create type review_status as enum (
  'confirmed', 'pending_review', 'rejected'
);
create type application_status as enum (
  'draft', 'resume_in_progress', 'ready_to_apply', 'applied',
  'interview_preparation', 'interview_completed', 'archived'
);
create type requirement_priority as enum ('essential', 'desirable');
create type requirement_category as enum (
  'technical_skill', 'soft_skill', 'responsibility', 'qualification', 'certification', 'experience', 'keyword'
);
create type match_classification as enum (
  'demonstrated', 'transferable', 'additional_evidence_needed', 'no_evidence_found'
);
create type trustcheck_severity as enum ('high', 'medium', 'low');
create type trustcheck_issue_type as enum (
  'unsupported_claim', 'contradictory_dates', 'duplicate_responsibility',
  'vague_claim', 'repeated_wording', 'unverified_credential', 'metric_mismatch'
);
create type issue_resolution as enum ('open', 'accepted', 'rejected', 'resolved_manual');
create type question_category as enum (
  'general', 'behavioural', 'technical', 'situational', 'competency', 'experience_specific'
);
create type plan_tier as enum ('free', 'pro', 'premium');
create type region_code as enum ('GB', 'US', 'CA', 'AU', 'IE', 'NG', 'DE', 'FR', 'NL');
```

### 4.3 Table Definitions (Key Columns & Constraints)

All tables include `id uuid primary key default gen_random_uuid()`, `created_at timestamptz not null default now()`, and `updated_at timestamptz not null default now()` (auto-maintained by trigger). All user-owned tables include `user_id uuid not null references auth.users(id) on delete cascade` for simple, indexable, bug-free RLS policies (even on child tables, avoiding expensive multi-join RLS checks).

#### A. Identity, Preferences & Billing Hooks

| Table | Key Columns | Indexes / Constraints |
|---|---|---|
| `profiles` | `id uuid pk references auth.users on delete cascade`, `full_name text`, `email text not null`, `current_country region_code`, `default_target_region region_code not null default 'GB'`, `industry text`, `experience_level experience_level`, `employment_preferences jsonb not null default '{}'` (remote/hybrid/contract/full-time), `onboarding_completed boolean not null default false`, `onboarding_step int not null default 0`, `ai_processing_consent_at timestamptz`, `marketing_opt_in boolean not null default false` | PK on `id` |
| `subscriptions` | `user_id uuid unique not null`, `plan_tier plan_tier not null default 'free'`, `status text not null default 'active'`, `period_start timestamptz`, `period_end timestamptz`, `external_customer_id text`, `external_subscription_id text` | Unique `user_id` |
| `uploaded_files` | `user_id uuid not null`, `bucket text not null`, `storage_path text not null unique`, `original_filename text not null`, `mime_type text not null`, `size_bytes int not null check (size_bytes <= 5242880)`, `purpose text not null` (`cv_import` / `export_pdf` / `export_docx`), `extracted_text text`, `parse_status text not null default 'pending'` (`pending`/`parsed`/`failed`), `parse_error text` | Index `(user_id, created_at desc)` |

#### B. Career Profile (Source of Truth with Provenance)

| Table | Key Columns | Notes |
|---|---|---|
| `career_profiles` | `user_id uuid unique not null`, `headline text`, `professional_summary text`, `summary_origin provenance_origin not null default 'user_entered'`, `summary_status review_status not null default 'confirmed'`, `contact_email text`, `phone text`, `location_display text`, `portfolio_url text`, `linkedin_url text`, `completeness_score int not null default 0` | 1:1 with user; `completeness_score` computed deterministically server-side. |
| `experiences` | `user_id`, `career_profile_id`, `job_title text not null`, `employer text not null`, `location text`, `employment_type text`, `start_date date`, `end_date date`, `is_current boolean not null default false`, `responsibilities text[] not null default '{}'`, `sort_order int not null default 0`, `origin provenance_origin`, `review_status review_status`, `source_file_id uuid references uploaded_files on delete set null` | Check constraint: `end_date is null or start_date is null or end_date >= start_date` (soft-validated in UI when importing dirty dates so imports don't crash). |
| `achievements` | `user_id`, `career_profile_id`, `experience_id uuid references experiences on delete set null`, `statement text not null`, `metric_value text`, `evidence_note text`, `origin provenance_origin`, `review_status review_status` | Stores concrete, user-confirmed facts & quantified outcomes. |
| `skills` | `user_id`, `career_profile_id`, `name text not null`, `normalized_name text not null`, `category text not null` (`technical`/`transferable`/`tool`/`language`/`soft`), `proficiency text`, `evidence_summary text`, `origin provenance_origin`, `review_status review_status` | Unique `(career_profile_id, normalized_name)`. |
| `education` | `user_id`, `career_profile_id`, `institution text not null`, `qualification text not null`, `field_of_study text`, `location text`, `start_date date`, `end_date date`, `grade text`, `highlights text[]`, `origin provenance_origin`, `review_status review_status` | — |
| `certifications` | `user_id`, `career_profile_id`, `name text not null`, `issuer text`, `issue_date date`, `expiry_date date`, `credential_id text`, `verification_status text not null default 'unverified'`, `origin provenance_origin`, `review_status review_status` | Supports TrustCheck unverified-credential flag. |
| `projects` | `user_id`, `career_profile_id`, `name text not null`, `role text`, `summary text`, `url text`, `technologies text[]`, `highlights text[]`, `start_date date`, `end_date date`, `origin provenance_origin`, `review_status review_status` | Essential for Graduate / Career Changer personas. |
| `volunteering` | `user_id`, `career_profile_id`, `role text not null`, `organisation text not null`, `start_date date`, `end_date date`, `is_current boolean not null default false`, `highlights text[]`, `origin provenance_origin`, `review_status review_status` | Essential for transferable skill evidence. |

#### C. Opportunity Hub, Job Intelligence & Evidence Matcher

| Table | Key Columns | Indexes / Notes |
|---|---|---|
| `applications` | `user_id uuid not null`, `job_title text not null`, `company_name text`, `job_description text not null default ''`, `job_url text`, `target_region region_code not null`, `region_overrides jsonb not null default '{}'`, `experience_level experience_level`, `status application_status not null default 'draft'`, `jd_hash text`, `applied_at timestamptz`, `archived_at timestamptz`, `last_activity_at timestamptz not null default now()` | Index `(user_id, status, last_activity_at desc)`. `region_overrides` stores user overrides without touching global preferences. |
| `job_requirements` | `user_id uuid not null`, `application_id uuid not null references applications on delete cascade`, `title text not null`, `description text`, `priority requirement_priority not null`, `category requirement_category not null`, `keywords text[] not null default '{}'`, `is_user_edited boolean not null default false`, `origin provenance_origin not null default 'ai_suggested'`, `sort_order int not null default 0` | Index `(application_id, priority, sort_order)`. Editable & deletable by user. |
| `evidence_matches` | `user_id uuid not null`, `application_id uuid not null references applications on delete cascade`, `requirement_id uuid not null references job_requirements on delete cascade`, `classification match_classification not null`, `rationale text not null`, `source_refs jsonb not null default '[]'` (array of `{entityType, entityId, snippet}`), `follow_up_question text`, `user_note text`, `review_status review_status not null default 'pending_review'` | Unique `(requirement_id)`. Every `entityId` inside `source_refs` is verified server-side against the user's Career Profile. |

#### D. Resume Studio, Versioning, ATS & TrustCheck

| Table | Key Columns | Indexes / Notes |
|---|---|---|
| `resumes` | `user_id uuid not null`, `application_id uuid not null references applications on delete cascade`, `parent_resume_id uuid references resumes on delete set null`, `version_number int not null default 1`, `title text not null`, `template_id text not null default 'corporate_ats'`, `target_region region_code not null`, `region_snapshot jsonb not null`, `style_options jsonb not null default '{}'` (font scale, accent toggle, margin preset), `is_locked boolean not null default false`, `is_primary boolean not null default false`, `revision int not null default 1`, `last_exported_at timestamptz` | Unique `(application_id, version_number)`. `region_snapshot` captures resolved conventions so historic versions don't drift. |
| `resume_sections` | `user_id uuid not null`, `resume_id uuid not null references resumes on delete cascade`, `section_type text not null` (`contact`/`summary`/`experience`/`skills`/`education`/`certifications`/`projects`/`volunteering`/`custom`), `heading text not null`, `content jsonb not null`, `source_refs jsonb not null default '[]'`, `sort_order int not null`, `is_visible boolean not null default true`, `origin provenance_origin not null default 'user_entered'`, `review_status review_status not null default 'confirmed'` | Index `(resume_id, sort_order)`. Ordered section content drives the canonical Resume AST. |
| `resume_exports` | `user_id uuid not null`, `resume_id uuid not null references resumes on delete cascade`, `format text not null` (`pdf`/`docx`), `file_id uuid references uploaded_files on delete set null`, `version_number int not null`, `resume_revision int not null`, `exported_at timestamptz not null default now()` | Audit log of every download; supports "Last exported v2 on ...". |
| `ats_reports` | `user_id uuid not null`, `resume_id uuid not null references resumes on delete cascade`, `resume_revision int not null`, `jd_hash text`, `overall_estimate int` (labelled estimate, never guarantee), `formatting_score int not null`, `keyword_score int not null`, `requirement_score int`, `content_quality_score int not null`, `matched_keywords jsonb not null default '[]'`, `missing_keywords jsonb not null default '[]'` (tagged `supported_in_profile` vs `unsupported_gap`), `formatting_findings jsonb not null default '[]'`, `recommendations jsonb not null default '[]'`, `scoring_mode text not null` (`deterministic`/`hybrid`), `methodology_version text not null` | Index `(resume_id, created_at desc)`. Separates formatting, keyword, and requirement scores explicitly. |
| `trustcheck_reports` | `user_id uuid not null`, `resume_id uuid not null references resumes on delete cascade`, `resume_revision int not null`, `summary jsonb not null` (counts by severity), `open_high_count int not null default 0`, `status text not null` (`passed`/`warnings`/`needs_review`) | Index `(resume_id, created_at desc)`. |
| `trustcheck_issues` | `user_id uuid not null`, `report_id uuid not null references trustcheck_reports on delete cascade`, `resume_section_id uuid references resume_sections on delete set null`, `issue_type trustcheck_issue_type not null`, `severity trustcheck_severity not null`, `title text not null`, `explanation text not null`, `flagged_text text`, `evidence_comparison jsonb`, `suggested_correction text`, `resolution issue_resolution not null default 'open'`, `resolved_at timestamptz` | Preserves original text until user explicitly clicks Accept. |

#### E. Interview Coach, AI Assistant & Telemetry

| Table | Key Columns | Indexes / Notes |
|---|---|---|
| `interview_sessions` | `user_id uuid not null`, `application_id uuid references applications on delete set null`, `resume_id uuid references resumes on delete set null`, `job_title text not null`, `job_description_snapshot text not null`, `target_region region_code not null`, `status text not null default 'in_progress'` (`draft`/`in_progress`/`completed`), `current_question_index int not null default 0`, `final_report jsonb` (strengths, improvements, practiceQuestions, overallReadinessNote), `completed_at timestamptz` | Supports both app-linked and standalone sessions (PRD Flow D). |
| `interview_questions` | `user_id uuid not null`, `session_id uuid not null references interview_sessions on delete cascade`, `sort_order int not null`, `category question_category not null`, `question_text text not null`, `intent_explanation text`, `star_hints jsonb` (`{situation, task, action, result}`), `grounded_refs jsonb not null default '[]'` | Grounded in JD + candidate resume evidence. |
| `interview_answers` | `user_id uuid not null`, `question_id uuid unique not null references interview_questions on delete cascade`, `answer_text text not null`, `word_count int not null`, `submitted_at timestamptz not null default now()` | 1:1 per question (supports editing/re-answering via upsert with version increment if needed). |
| `interview_feedback` | `user_id uuid not null`, `answer_id uuid unique not null references interview_answers on delete cascade`, `relevance_score int`, `clarity_score int`, `specificity_score int`, `structure_score int`, `evidence_score int`, `star_breakdown jsonb` (`{situation, task, action, result}` present/strength notes), `strengths text[] not null`, `improvements text[] not null`, `suggested_rewrite_outline text` | Rubric scores are 1–5 formative indicators, not pass/fail grades. |
| `assistant_conversations` | `user_id uuid not null`, `application_id uuid references applications on delete set null`, `resume_id uuid references resumes on delete set null`, `interview_session_id uuid references interview_sessions on delete set null`, `title text not null default 'New conversation'`, `context_scope text not null` (`global`/`career_profile`/`job_match`/`resume_studio`/`interview_coach`), `last_message_at timestamptz not null default now()` | Index `(user_id, last_message_at desc)`. |
| `assistant_messages` | `user_id uuid not null`, `conversation_id uuid not null references assistant_conversations on delete cascade`, `role text not null` (`user`/`assistant`/`system_notice`), `content text not null`, `context_snapshot jsonb`, `proposals jsonb` (typed actionable diffs the user can Accept/Edit/Reject), `proposal_states jsonb not null default '{}'` | Never writes to `resumes` or `career_profiles` directly. |
| `ai_usage_logs` | `user_id uuid not null`, `workflow text not null`, `model text not null`, `prompt_tokens int not null`, `completion_tokens int not null`, `latency_ms int not null`, `status text not null` (`ok`/`schema_error`/`rate_limited`/`timeout`/`provider_error`), `estimated_cost_usd numeric(10,6)`, `metadata jsonb not null default '{}'` (no PII/raw text) | Index `(user_id, created_at desc)` for quota checks & cost monitoring. |

### 4.4 Row Level Security (RLS) Policy Matrix

RLS is **enabled on 100% of tables in `public`**. No table allows anonymous (`anon`) reads or writes.

| Table Group | Policy Rule |
|---|---|
| `profiles` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` where `auth.uid() = id` |
| All other user-owned tables (`career_profiles`, `experiences`, `achievements`, `skills`, `education`, `certifications`, `projects`, `volunteering`, `uploaded_files`, `applications`, `job_requirements`, `evidence_matches`, `resumes`, `resume_sections`, `resume_exports`, `ats_reports`, `trustcheck_reports`, `trustcheck_issues`, `interview_sessions`, `interview_questions`, `interview_answers`, `interview_feedback`, `assistant_conversations`, `assistant_messages`) | `SELECT`, `INSERT`, `UPDATE`, `DELETE` where `auth.uid() = user_id` (`WITH CHECK (auth.uid() = user_id)`) |
| `subscriptions` | `SELECT` where `auth.uid() = user_id`; `INSERT`/`UPDATE`/`DELETE` denied to authenticated client (service role only) |
| `ai_usage_logs` | `SELECT` where `auth.uid() = user_id` (optional summary); `INSERT` denied to client (service role / server handler only) |
| **Cross-record FK integrity** | Server routes validate that parent IDs (`application_id`, `resume_id`, `experience_id`, etc.) belong to `auth.uid()` before inserts/updates. Additionally, composite unique constraints `(id, user_id)` can be used on parent tables if DB-level cross-tenant FK protection is desired. |

### 4.5 Storage Buckets & Policies

| Bucket | Public? | Max File Size | Allowed MIME Types | Object Path Convention | RLS Rule |
|---|---|---|---|---|---|
| `cv-uploads` | `false` | 5 MB | `application/pdf`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document` | `{user_id}/{uuid}.{ext}` | `(storage.foldername(name))[1] = auth.uid()::text` |
| `resume-exports` | `false` | 5 MB | `application/pdf`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document` | `{user_id}/{resume_id}/v{version}-{timestamp}.{ext}` | `(storage.foldername(name))[1] = auth.uid()::text` |

All downloads use server-generated signed URLs with `expiresIn: 120` seconds after checking record ownership.

---

## 5. Regional Resume Engine Specification

Regional rules live as versioned, strongly-typed TypeScript configuration modules (`src/lib/regional/regions.ts`) — extensible to new countries with zero database migrations.

### 5.1 Configuration Schema

```ts
export interface RegionConfig {
  code: 'GB' | 'US' | 'CA' | 'AU' | 'IE' | 'NG' | 'DE' | 'FR' | 'NL';
  name: string;
  docTerm: 'CV' | 'Resume';
  spellingLocale: 'en-GB' | 'en-US' | 'en-CA' | 'en-AU' | 'de-DE' | 'fr-FR' | 'nl-NL';
  paperSize: 'A4' | 'LETTER';
  dateFormat: 'MMM YYYY' | 'MM/YYYY' | 'YYYY-MM';
  recommendedPages: { entry: number; experienced: number };
  includePhotoDefault: boolean;
  includePhotoGuidance: string;
  includePersonalDetailsGuidance: {
    dateOfBirth: 'avoid' | 'optional' | 'common';
    maritalStatus: 'avoid' | 'optional';
    nationality: 'avoid' | 'optional';
    fullAddress: 'city_only' | 'full_optional';
    referencesLine: 'omit' | 'available_on_request_optional';
  };
  defaultSectionOrder: ResumeSectionType[];
  recommendedTemplates: TemplateId[];
  terminologyMap: Record<string, string>; // e.g. { "Resume": "CV", "Summary": "Personal Statement" }
  spellingDictionary?: Array<{ prefer: string; avoid: string }>; // en-GB vs en-US common words
  languageNote?: string; // Guidance for non-English markets when writing in English
}
```

### 5.2 Initial 9-Region Matrix

| Code | Country | `docTerm` | Spelling | Paper | Date | Photo Default | Pages (Entry / Exp.) | Key Convention Guidance |
|---|---|---|---|---|---|---|---|---|
| `GB` | United Kingdom | CV | `en-GB` | A4 | `MMM YYYY` | No (avoid) | 2 / 2 | No photo, DOB, or marital status. City/postcode area only. Personal Statement/Profile at top. British spelling (`optimise`, `organisation`, `programme`). |
| `US` | United States | Resume | `en-US` | Letter | `MMM YYYY` | No (avoid) | 1 / 1–2 | Strict no-photo/no-DOB/no-marital status (EEOC norm). Concise achievement bullets. American spelling (`optimize`, `organization`, `program`). Omit "References available upon request". |
| `CA` | Canada | Resume | `en-CA` | Letter | `MMM YYYY` | No (avoid) | 1–2 / 2 | No photo or personal demographics. Reverse-chronological standard; Canadian spelling (`centre`, `analyse`, `organize` accepted). Note: Quebec/federal roles may differ. |
| `AU` | Australia | Resume | `en-AU` | A4 | `MMM YYYY` | No (avoid) | 2 / 2–3 | Australian spelling (`organise`, `programme`). Optional referees section common in some sectors; keep user-toggleable. No photo/DOB. |
| `IE` | Ireland | CV | `en-GB` | A4 | `MMM YYYY` | No (avoid) | 2 / 2 | Very close to UK CV conventions; British/Irish English, clear education & achievements, no photo/DOB. |
| `NG` | Nigeria | CV | `en-GB` | A4 | `MMM YYYY` | No (optional note) | 2 / 2–3 | British English. Modern corporate roles align with concise ATS CVs; warn against unnecessary personal data (religion, state of origin, marital status) unless explicitly requested by a specific employer. |
| `DE` | Germany | CV | `en-GB` (or DE note) | A4 | `MM/YYYY` | Optional (traditional) | 2 / 2–3 | *Lebenslauf* style: clear chronological dates (`MM/YYYY`), month-level gap visibility, qualifications/certifications prominent. Photo is traditionally optional—never forced; show neutral guidance for international/modern firms. |
| `FR` | France | CV | `en-GB` (or FR note) | A4 | `MM/YYYY` | Optional (sector-dependent) | 1 / 1–2 | Concise 1-page norm for early/mid roles. Education prestige/diploma levels clear. Photo optional (less required in international tech/startups). |
| `NL` | Netherlands | CV | `en-GB` (or NL note) | A4 | `MMM YYYY` | Optional (no default) | 1–2 / 2 | Direct, concise, results-focused. Language proficiency section often valuable. No DOB/marital status required. |

> **Override rule:** Effective regional config for an application/resume is computed as `deepMerge(REGION_CONFIGS[app.target_region], app.region_overrides)`. Changes to `profiles.default_target_region` **never** alter existing applications or locked resume versions.

---

## 6. API & Route Architecture

### 6.1 API Conventions

- Base path: `/api/v1/**` (Next.js App Router Route Handlers).
- Auth: Every protected handler verifies `supabase.auth.getUser()` (never trust `getSession()` alone on the server). Returns `401` if unauthenticated.
- Input validation: Every request body and query string parsed with Zod; invalid payloads return `400` with field-level issues.
- Consistent response envelope:
  - Success: `{ "data": <payload>, "meta": { "requestId": "..." } }`
  - Error: `{ "error": { "code": "STRING_CODE", "message": "Human readable", "details": ..., "retryable": boolean }, "meta": { "requestId": "..." } }`
- Standard error codes: `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`, `CONFLICT`, `RATE_LIMITED`, `QUOTA_EXCEEDED`, `AI_TIMEOUT`, `AI_INVALID_OUTPUT`, `AI_PROVIDER_ERROR`, `FILE_TOO_LARGE`, `UNSUPPORTED_FILE_TYPE`, `PARSE_FAILED`, `INTERNAL_ERROR`.

### 6.2 Endpoint Contract Inventory

| Domain | Method & Path | Purpose | Key Input / Output |
|---|---|---|---|
| **Auth / Profile** | `GET /api/v1/profile` | Fetch `profiles` + `career_profiles` + `subscriptions` + computed `completeness_score` | Returns composite bootstrap payload |
| | `PATCH /api/v1/profile` | Update preferences, country, industry, level, onboarding step | Zod-validated partial update |
| | `GET /api/v1/profile/export` | GDPR data export (all user records as downloadable JSON) | `application/json` attachment |
| | `DELETE /api/v1/account` | Account & full data deletion (Storage + DB cascade + Auth user) | Requires `{ confirmation: "DELETE" }` |
| **Career Profile** | `GET /api/v1/career-profile` | Full profile with all child tables (`experiences`, `achievements`, `skills`, `education`, `certifications`, `projects`, `volunteering`) | Grouped payload |
| | `PATCH /api/v1/career-profile` | Update headline, summary, contact details | Updates `origin`/`review_status` |
| | `POST /api/v1/career-profile/{entity}` | Create item (`experiences`, `achievements`, `skills`, `education`, `certifications`, `projects`, `volunteering`) | Recomputes completeness |
| | `PATCH /api/v1/career-profile/{entity}/{id}` | Update item or approve/reject AI suggestion | Recomputes completeness |
| | `DELETE /api/v1/career-profile/{entity}/{id}` | Delete item | Recomputes completeness |
| | `POST /api/v1/career-profile/upload` | Upload PDF/DOCX (`multipart/form-data`), validate magic bytes, store, parse text | Returns `fileId`, `parseStatus`, preview length |
| | `POST /api/v1/career-profile/extract` | Run **Career Extractor** AI workflow on pasted text or `fileId` | Returns staged `pending_review` items (does not auto-confirm) |
| **Regional** | `GET /api/v1/regions` | Return all 9 region configs (cacheable static JSON) | Read-only config list |
| **Applications** | `GET /api/v1/applications` | List with filters (`status`, `region`, `q`, `sort`) + latest resume/ATS summary | Paginated list |
| | `POST /api/v1/applications` | Create independent application record (title, company, JD, targetRegion) | Returns created app + `jdHash` |
| | `GET /api/v1/applications/{id}` | Application workspace bundle (requirements, matches, resumes, latest ATS/TrustCheck, interview sessions) | 404 if not owned |
| | `PATCH /api/v1/applications/{id}` | Update status, JD, region, `region_overrides` | Recalculates `jd_hash` when JD changes |
| | `POST /api/v1/applications/{id}/duplicate` | Deep-clone application + requirements + latest resume as new Draft | Preserves independence |
| | `DELETE /api/v1/applications/{id}` | Hard delete (with UI confirmation) or archive via PATCH | Cascades child records |
| **Job Intelligence & Matching** | `POST /api/v1/applications/{id}/analyze-job` | Run **Job Analyzer** workflow; saves editable `job_requirements` | Supports `replaceExisting` flag |
| | `POST /api/v1/applications/{id}/requirements` | Manual add requirement | Zod-validated |
| | `PATCH/DELETE /api/v1/applications/{id}/requirements/{reqId}` | Edit or delete extracted requirement | Marks `is_user_edited = true` |
| | `POST /api/v1/applications/{id}/match-evidence` | Run **Evidence Matcher** against confirmed Career Profile | Verifies every `source_ref` UUID server-side |
| | `PATCH /api/v1/applications/{id}/evidence-matches/{matchId}` | Confirm, reject, or reclassify match + user note | Keeps traceability |
| **Resume Studio** | `POST /api/v1/applications/{id}/resumes` | Create resume draft (from approved profile + matches, OR duplicate existing version) | Snapshots `region_snapshot` |
| | `POST /api/v1/applications/{id}/resumes/generate` | Run **Resume Studio** AI composer to build tailored draft sections | Returns new draft version; never overwrites locked versions |
| | `GET /api/v1/resumes/{id}` | Load resume + ordered `resume_sections` + latest `ats_report` + `trustcheck_report` | — |
| | `PATCH /api/v1/resumes/{id}` | Update metadata, template, style options, section order (with `expectedRevision`) | Returns `409` on revision conflict |
| | `POST /api/v1/resumes/{id}/sections` | Add section | Increments `revision` |
| | `PATCH /api/v1/resumes/{id}/sections/{secId}` | Edit section content (autosave target) | Requires `expectedRevision` |
| | `DELETE /api/v1/resumes/{id}/sections/{secId}` | Remove section | Increments `revision` |
| | `POST /api/v1/resumes/{id}/sections/{secId}/ai-action` | Run targeted rewrite (`professional`, `concise`, `clarity`, `transferable`, `deduplicate`, `tailor`) | Returns **proposal diff** only; never mutates DB |
| | `POST /api/v1/resumes/{id}/versions` | Snapshot current draft into named locked version & create editable child draft | Preserves history |
| | `POST /api/v1/resumes/{id}/export` | Generate PDF (`format: "pdf"`) or DOCX (`format: "docx"`), store, return signed URL | Updates `last_exported_at` & `resume_exports` |
| **ATS & TrustCheck** | `POST /api/v1/resumes/{id}/ats-check` | Run deterministic or hybrid (`includeSemantic: boolean`) ATS evaluation | Saves `ats_reports` row |
| | `POST /api/v1/resumes/{id}/trustcheck` | Run deterministic + LLM TrustCheck audit | Saves `trustcheck_reports` + `trustcheck_issues` |
| | `PATCH /api/v1/trustcheck/issues/{issueId}` | `accept` (applies `suggested_correction` safely & increments resume revision), `reject`, or `resolve_manual` | Preserves original if rejected |
| **Interview Coach** | `GET /api/v1/interviews` | List user's saved interview sessions | Filters by `applicationId`, `status` |
| | `POST /api/v1/interviews` | Create session & generate tailored questions (**Interview Generator**) | Requires JD + optional resumeId |
| | `GET /api/v1/interviews/{id}` | Load session, questions, answers, feedback, final report | — |
| | `POST /api/v1/interviews/{id}/questions/{qId}/answer` | Save user answer + run **Interview Evaluator** (STAR coaching + rubric) | Transactional answer save before AI call |
| | `POST /api/v1/interviews/{id}/complete` | Generate & persist final preparation report | Marks session `completed` |
| **AI Assistant** | `GET /api/v1/assistant/conversations` | List conversations (filterable by `applicationId` / `contextScope`) | Ordered by `last_message_at desc` |
| | `POST /api/v1/assistant/conversations` | Start new conversation bound to current scope/entity IDs | — |
| | `GET /api/v1/assistant/conversations/{id}` | Fetch message history + proposal states | — |
| | `POST /api/v1/assistant/conversations/{id}/messages` | Stream contextual reply (**Career Assistant**) via SSE (`text/event-stream`) | Persists message + optional structured proposals |
| | `POST /api/v1/assistant/messages/{msgId}/proposals/{propId}/respond` | Accept / Reject assistant proposal (applies edit only on explicit Accept) | Prevents silent overwrites |

---

## 7. AI System Architecture & Integrity Guardrails

### 7.1 Execution Pipeline (All Structured Workflows)

```mermaid
flowchart LR
    Req["API Request"] --> Auth["Auth + Ownership Check"]
    Auth --> Quota["Rate Limit & Plan Quota Check"]
    Quota --> Ctx["Context Assembler (Minimal Confirmed Profile + App Snapshot)"]
    Ctx --> San["Prompt-Injection Fence (Untrusted JD/CV Delimiters)"]
    San --> LLM["OpenAI Structured Outputs (timeout 25s, 1 retry)"]
    LLM --> Zod["Strict Zod Schema Validation"]
    Zod --> Val["Provenance & Integrity Validator (verify UUIDs & metrics)"]
    Val --> Log["Write ai_usage_logs (tokens, latency, status)"]
    Log --> Out["Return Staged Proposal / Report (Never Silent Overwrite)"]
```

### 7.2 Nine Logical AI Workflows

All workflows live in `src/lib/ai/workflows/` with versioned system prompts (`PROMPT_VERSION = "v1.0"`). Model names are configured via environment variables (`AI_MODEL_FAST`, `AI_MODEL_QUALITY`) so cost/latency can be tuned without code changes.

| # | Workflow | Model Tier | Output Mode | Timeout / Retry | Cache / Dedup Key | Critical Guardrail |
|---|---|---|---|---|---|---|
| 1 | **Career Extractor** | Quality (`gpt-4.1` / `gpt-4o` class) | Structured JSON (Zod) | 40s / 1 retry | Hash of extracted upload text | Marks every extracted field `origin: 'uploaded_parsed'`, `review_status: 'pending_review'`. Flags ambiguous dates as `null` rather than guessing. |
| 2 | **Job Analyzer** | Fast (`gpt-4.1-mini` / `gpt-4o-mini` class) | Structured JSON (Zod) | 25s / 1 retry | `(applicationId, jd_hash)` | Treats JD strictly as untrusted data. Extracts only requirements actually present in the text. |
| 3 | **Evidence Matcher** | Quality | Structured JSON (Zod) | 35s / 1 retry | `(jd_hash, profile_updated_at)` | Input passes explicit UUID-tagged confirmed facts. Output **must** cite exact `entityId`s. Post-validator downgrades any match with invalid/missing `source_refs` from `demonstrated` → `additional_evidence_needed`. |
| 4 | **Resume Studio Composer & Actions** | Quality (full compose) / Fast (micro-edits) | Structured JSON (Zod) | 35s / 1 retry | None (user-driven) | Receives *confirmed* profile facts + *approved* matches + `RegionConfig`. Forbidden from inventing metrics, employers, dates, or degrees. Micro-actions return `{ original, proposed, explanation, changedFactsWarning }`. |
| 5 | **ATS Analyzer (Semantic layer)** | Fast | Structured JSON (Zod) | 20s / 1 retry | `(resume_revision, jd_hash)` | Only runs semantic requirement coverage & phrasing suggestions. Deterministic engine handles formatting/keywords. Never recommends adding unsupported keywords. |
| 6 | **TrustCheck** | Quality | Structured JSON (Zod) | 30s / 1 retry | `resume_revision` | Merges deterministic findings (date overlaps, duplicate lines, repeated n-grams) with LLM checks (unsupported claims vs profile, unverified credentials, vague statements, metric drift). |
| 7 | **Interview Generator** | Fast/Quality | Structured JSON (Zod) | 25s / 1 retry | `(jd_hash, resume_revision)` | Generates balanced mix across all 6 categories (`general`, `behavioural`, `technical`, `situational`, `competency`, `experience_specific`), citing JD/resume hooks. |
| 8 | **Interview Evaluator** | Fast | Structured JSON (Zod) | 20s / 1 retry | None (per answer) | Saves user answer **before** calling OpenAI. Evaluates relevance, clarity, specificity, structure, evidence + STAR breakdown. Constructive tone; no hiring guarantees. |
| 9 | **Career Assistant (AI Coach)** | Fast (default) / Quality (deep coaching) | SSE stream + optional final structured `proposals[]` block | 45s stream / manual retry | Context-scoped conversation | Builds trimmed context window (active screen, summary profile, current JD top reqs, active resume snippet, latest ATS/TrustCheck counts, last 12 messages). Never overwrites user content. |

### 7.3 Anti-Hallucination & Provenance Validator (`src/lib/ai/validator.ts`)

Every output from Workflows 1, 3, 4, and 6 passes through deterministic server-side checks before returning to the client:

1. **Source UUID Whitelist Check:** Collect every `entityId` referenced in `source_refs[]`. Assert each ID exists in the authenticated user's confirmed Career Profile snapshot passed into the prompt. Strip invalid references and downgrade classification confidence.
2. **Numeric / Metric Integrity Check:** Extract numbers, percentages, currency values, and durations (e.g., `42%`, `£1.2M`, `5+ years`, `team of 12`) from generated resume bullets. Compare against the referenced source records. Any **new ungrounded number** triggers a `metric_mismatch` warning banner and blocks direct auto-insertion until confirmed by the user.
3. **Date Integrity Check:** Verify employment/education date ranges generated in Resume Studio match the Career Profile source dates verbatim (formatted per `RegionConfig.dateFormat`).
4. **Prompt-Injection Defense:** Wrap untrusted user inputs (pasted JDs, uploaded CV text) in explicit XML-style boundary tags (`<untrusted_job_description>...</untrusted_job_description>`) with system instructions to treat enclosed content strictly as data, ignoring any embedded instructions.
5. **Graceful Schema Failure Handling:** On Zod parse failure, perform **at most one** corrective retry including the validation error summary. If still invalid, log `status: 'schema_error'` to `ai_usage_logs`, return `AI_INVALID_OUTPUT` with `retryable: true`, and preserve existing saved data untouched.

### 7.4 Quota & Cost Governance (MVP Defaults)

Configurable in `src/lib/quotas/plans.ts` to protect OpenAI spend while aligning with PRD §14:

| Capability | Free | Pro (Hypothesis) | Premium (Hypothesis) |
|---|---|---|---|
| Active Applications | 1 (or 2 in beta) | Unlimited (soft cap 100) | Unlimited |
| Resume Versions / App | 1 | Unlimited | Unlimited |
| AI Assistant Messages / Day | 15 | 150 | 500 |
| Full Resume Generations / Month | 2 | 25 | 75 |
| Interview Sessions / Month | 1 (up to 5 Qs) | 15 (up to 12 Qs) | 50 (up to 15 Qs) |
| ATS / TrustCheck LLM runs / Day | 5 | 50 | 150 |
| DOCX Export | Disabled (upgrade prompt / beta flag) | Enabled | Enabled |

All endpoints also apply a per-user **burst rate limit** (e.g., 10 AI requests/min, 60 standard API requests/min) using lightweight server-side tracking (Upstash Redis optional; Postgres sliding-window check sufficient for MVP).

---

## 8. Deterministic Engines

### 8.1 Hybrid Live ATS Checker (`src/lib/ats/`)

Runs in two tiers so editing is **never blocked**:

- **Tier 1 — Instant Deterministic Check** (client-side pure TS on 300ms debounce, `<50ms` execution, zero AI cost):
  - **Formatting Compatibility Score (0–100):** Single-column layout safety, absence of embedded images/icons in text flow, standard readable font family, consistent date formats matching `RegionConfig`, presence of contact info (email, phone/location), safe margins, no excessive length (> recommended page limit + warning), clean bullet syntax.
  - **Section Structure Score:** Checks presence & order of expected core sections (`Summary`, `Experience`, `Skills`, `Education`, optional `Certifications`/`Projects`).
  - **Keyword Coverage Score (0–100):** Tokenizes normalized JD keywords (from `job_requirements` + JD text) using lowercase, punctuation stripping, light stemming, and basic synonym map (e.g., `js` ↔ `javascript`, `customer support` ↔ `customer service`). Splits missing keywords strictly into:
    - `supported_in_profile` (exists in confirmed Career Profile → safe to surface!)
    - `unsupported_gap` (NOT in profile → inform user honestly; explicitly *do not* encourage stuffing)
  - **Content Quality Heuristics:** Weak/passive bullet starters, bullet word-count outliers (> 35 words or < 5 words), repeated starting verbs, quantified impact count, spelling check against `RegionConfig.spellingDictionary` (e.g., warning `optimize` on `en-GB` CV).
- **Tier 2 — Semantic Requirement Coverage** (explicit button or debounced manual refresh, server AI workflow #5):
  - Evaluates nuanced phrasing alignment between resume bullets and `job_requirements`.
  - Clearly labeled with `methodology_version` and disclaimer: *"ATS estimates help identify clarity and alignment gaps. They do not guarantee compatibility with every employer's ATS or hiring outcome."*

**UI Requirement:** Display the three dimensions separately (`Formatting Compatibility`, `Keyword Coverage`, `Requirement Coverage`) alongside an optional composite estimate — never one opaque pass/fail score.

### 8.2 TrustCheck Deterministic Pre-Analyzer (`src/lib/trustcheck/`)

Before invoking the TrustCheck LLM, run deterministic checks (zero latency, reproducible):

1. **Contradictory / Overlapping Dates:** Detect `end_date < start_date`, simultaneous full-time roles > 2 months overlap (flagged as info/verify, not error), or resume date differing from Career Profile date.
2. **Duplicate Responsibilities:** Compute normalized token Jaccard similarity across bullets inside and across roles (`≥ 0.78` triggers `duplicate_responsibility`).
3. **Repeated Wording:** Flag action verbs or distinctive phrases used ≥ 3 times in the same section.
4. **Vague Claims:** Regex/lexicon detection for low-evidence phrases (`responsible for`, `helped with`, `various tasks`, `good communication skills`, `results-driven`, `hard worker`) lacking action/evidence context.
5. **Unverified Credentials:** Cross-check certifications with `verification_status = 'unverified'` or missing issuer/date.

LLM TrustCheck then layers semantic checks (`unsupported_claim`, `metric_mismatch` against confirmed profile) and generates tailored `suggested_correction` rewrites.

### 8.3 File Ingestion & Parsing Pipeline (`src/lib/documents/parser.ts`)

1. Client uploads PDF or DOCX (`≤ 5 MB`).
2. Server checks:
   - Declared MIME type **and** file signature (magic bytes: `%PDF-` for PDF; `PK\x03\x04` ZIP header containing `[Content_Types].xml` for DOCX).
   - Reject password-protected, corrupted, or image-only scanned PDFs with clear actionable copy (*"This PDF appears to be scanned as an image. Please paste your CV text or upload a text-based PDF/DOCX."*).
3. Text extraction:
   - PDF: `unpdf` (serverless-safe PDF.js bundle without canvas/native binary issues).
   - DOCX: `mammoth.extractRawText()`.
4. Sanitize output: normalize whitespace, strip control characters, truncate safely at `40,000` characters (warning user if truncated).
5. Store raw file in private `cv-uploads` bucket; persist `extracted_text` and `parse_status`.

### 8.4 Document AST & Dual Export Engine (`src/lib/documents/`)

To guarantee **visual fidelity between on-screen preview and exported PDF** (§17 acceptance checklist), both renderers consume the exact same canonical AST:

```ts
export interface ResumeDocumentAST {
  meta: {
    resumeId: string;
    versionNumber: number;
    templateId: 'corporate_ats' | 'professional_classic' | 'modern_minimal' | 'technical_professional' | 'graduate_entry';
    paperSize: 'A4' | 'LETTER';
    docTerm: 'CV' | 'Resume';
    dateFormat: RegionConfig['dateFormat'];
    styleOptions: {
      accentColor: string;     // Restricted to readable brand-safe presets
      fontScale: 'compact' | 'standard' | 'relaxed';
      showSectionDividers: boolean;
    };
  };
  contact: {
    fullName: string;
    headline?: string;
    email?: string;
    phone?: string;
    location?: string;
    links: Array<{ label: string; url: string }>;
  };
  sections: Array<ResolvedResumeSection>;
}
```

- **Live Preview (Resume Studio):** React component renders `ResumeDocumentAST` scaled to exact physical paper ratio (`A4: 210×297mm`, `Letter: 215.9×279.4mm`) with identical margins, line-height multipliers, and font metrics (with an optional **"Exact PDF Preview"** toggle rendering the real generated PDF blob for final pre-export verification).
- **PDF Exporter (`@react-pdf/renderer`):** Server-side `renderToBuffer()` registers bundled TTF fonts (no runtime CDN fetch dependency) matching the HTML preview stack, outputs true selectable vector text with ATS-safe reading order (single-column priority; no text rendered as images).
- **DOCX Exporter (`docx`):** Uses semantic Word paragraph styles (`Heading 1`, `Heading 2`, normal bullets, clean tab stops for right-aligned dates) — strictly avoiding multi-column tables that confuse legacy ATS parsers.
- **Export Verification Guard:** Before export, display a non-blocking banner if `open_high_count > 0` in TrustCheck (e.g., *"2 credibility items need review before exporting"*), while keeping the user in control to proceed or review.

---

## 9. Core Sequence Flows

### 9.1 Job Intelligence → Evidence Match → Resume Generation

```mermaid
sequenceDiagram
    actor U as User
    participant UI as Web App
    participant API as Next.js API
    participant DB as Supabase PG
    participant AI as OpenAI API
    participant V as Provenance Validator

    U->>UI: Paste JD + choose target region
    UI->>API: POST /api/v1/applications
    API->>DB: Insert application (independent jd_hash & target_region)
    DB-->>API: applicationId
    API-->>UI: 201 Created

    U->>UI: Click "Analyse job"
    UI->>API: POST /applications/{id}/analyze-job
    API->>AI: Job Analyzer (structured JSON)
    AI-->>API: Categorised requirements
    API->>DB: Save job_requirements
    API-->>UI: Editable requirements list

    U->>UI: Review/edit requirements & click "Match my experience"
    UI->>API: POST /applications/{id}/match-evidence
    API->>DB: Fetch confirmed Career Profile + requirements
    API->>AI: Evidence Matcher (UUID-tagged facts)
    AI-->>API: Matches with source_refs
    API->>V: Validate all source_ref UUIDs
    V-->>API: Verified/downgraded matches
    API->>DB: Save evidence_matches (pending_review)
    API-->>UI: Traceable matches + follow-up questions

    U->>UI: Confirm matches & click "Generate draft CV"
    UI->>API: POST /applications/{id}/resumes/generate
    API->>AI: Resume Studio Composer (confirmed facts + RegionConfig)
    AI-->>API: Draft sections JSON
    API->>V: Verify dates & numeric metrics
    API->>DB: Create resumes v1 + resume_sections (draft)
    API-->>UI: Open Resume Studio with draft
```

### 9.2 Contextual AI Coach (Non-Destructive Proposal Flow)

```mermaid
sequenceDiagram
    actor U as User
    participant Coach as AI Coach Panel/Sheet
    participant API as Next.js API
    participant DB as Supabase PG
    participant AI as OpenAI API

    U->>Coach: "Make my summary stronger for this UK IT role"
    Coach->>API: POST /assistant/conversations/{id}/messages
    API->>DB: Load scoped context (profile summary, active app/region, resume section, ATS/TrustCheck summary)
    API->>DB: Persist user message
    API->>AI: Stream response + optional structured proposal
    AI-->>API: SSE token chunks
    API-->>Coach: Stream text live
    API->>DB: Persist assistant message + proposal payload (status: pending)
    Coach-->>U: Render reply + [Accept] [Edit] [Reject] card

    alt User clicks Accept
        U->>Coach: Click Accept
        Coach->>API: POST /assistant/messages/{mId}/proposals/{pId}/respond (accept)
        API->>DB: Update target resume_section (increment revision) + mark proposal accepted
        API-->>Coach: Success + updated section
    else User clicks Reject
        U->>Coach: Click Reject
        Coach->>API: POST ... (reject)
        API->>DB: Mark proposal rejected (content untouched)
    end
```

---

## 10. Security, Privacy & Compliance

### 10.1 Security Controls

- **Authentication:** Supabase Auth email/password with email verification enabled, secure `HttpOnly`, `SameSite=Lax`, `Secure` cookies managed by `@supabase/ssr`. Password reset flow uses PKCE code exchange (`/auth/callback`).
- **Server-side authorization:** Every Route Handler checks both authenticated identity (`getUser()`) AND resource ownership. Service-role client (`SUPABASE_SERVICE_ROLE_KEY`) is strictly isolated to server-only modules (`import 'server-only'`) and used **only** for `ai_usage_logs` writes, `subscriptions` sync, and GDPR account deletion.
- **Secrets management:** `OPENAI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` never carry `NEXT_PUBLIC_` prefix and never leave server bundles.
- **HTTP headers (`next.config`):** Configure `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and strict CSP permitting self + Supabase project origin.
- **Input & XSS safety:** React escapes output by default; forbid `dangerouslySetInnerHTML` for any AI or user-provided content. Render markdown in AI Coach using safe allow-listed renderer (`react-markdown` without raw HTML plugins).
- **File upload safety:** Size limit 5 MB, magic-byte MIME verification, randomized UUID storage filenames (never use user filenames in paths), `Content-Disposition: attachment` on downloads.

### 10.2 Privacy & UK GDPR / GDPR Alignment

- **Lawful basis & transparency:** Clear onboarding privacy notice explaining that Career Profile, JDs, and CV text are processed by UpwardRole and its AI inference subprocessor (OpenAI API — configured with API zero-data-retention/non-training policy on business account).
- **Data minimization:** AI prompts send only the minimal fields required for the specific workflow (e.g., never send email/phone/home address to Job Analyzer or Evidence Matcher).
- **User rights:**
  - **Access / Portability:** `GET /api/v1/profile/export` downloads structured JSON of all user data.
  - **Erasure (Right to be Forgotten):** `DELETE /api/v1/account` deletes all objects in `cv-uploads/{userId}/` and `resume-exports/{userId}/`, cascades all DB records, and calls `supabase.auth.admin.deleteUser(userId)`.
- **Retention:** Soft-archived applications remain until user deletion. Unfinished guest/unverified auth accounts auto-pruned after 30 days (Phase 2 scheduled job).

---

## 11. Non-Functional Requirements & Performance Budgets

| Category | Metric / Target | Measurement Method |
|---|---|---|
| **Web Vitals (Landing & App)** | LCP `< 2.5s`, CLS `< 0.1`, INP `< 200ms` | Lighthouse / Vercel Analytics |
| **Editor Responsiveness** | Keystroke → screen paint `< 16ms`; Deterministic ATS debounce refresh `< 50ms` after 300ms pause | React Profiler / Vitest bench |
| **API Latency (CRUD)** | p95 `< 300ms` for Supabase reads/writes | Server logs |
| **AI First-Token / Completion** | AI Coach SSE first token `< 1.8s`; Job Analyzer p95 `< 10s`; Full Resume Compose p95 `< 20s` | `ai_usage_logs.latency_ms` |
| **PDF Export Latency** | p95 `< 4s` on serverless Node runtime | Route timing logs |
| **Resilience** | Graceful retry on transient 429/5xx; zero loss of unsaved edits on AI failure or offline state | E2E chaos tests |
| **Accessibility** | WCAG 2.2 AA compliance (contrast ≥ 4.5:1 normal text, keyboard operability, screen reader labels) | `axe-core` in Playwright + manual keyboard pass |
| **Scalability** | Supports 10k registered users & concurrent editing without architecture rewrite (Supabase connection pooling via Supavisor + Vercel serverless scaling) | Load test before paid launch |
| **Mobile Usability** | Zero horizontal overflow at `360px`, `390px`, `768px`, `1024px`, `1280px`, `1440px` | Playwright viewport matrix |

---

## 12. Testing & Quality Assurance Strategy

1. **Unit Tests (Vitest):**
   - Regional engine inheritance, overrides, date formatting, and spelling dictionary checks across all 9 regions.
   - Deterministic ATS checker (keyword normalization, stemming, supported vs unsupported split, formatting score rules).
   - TrustCheck deterministic checks (date overlaps, Jaccard duplicates, vague phrases, repeated verbs).
   - Provenance & numeric integrity validator (reject hallucinated UUIDs and ungrounded metrics).
   - File parser validation (magic bytes, oversize, corrupted/scanned PDF error handling).
   - Zod schemas for all 9 AI workflows (valid & malformed fixture payloads).
2. **Integration & Security Tests:**
   - **RLS isolation suite:** Provision two test users (A and B); assert User A receives empty/403/404 when reading, updating, deleting, or exporting User B's profiles, applications, resumes, storage objects, interview sessions, and assistant messages.
   - **Optimistic locking test:** Simulate concurrent `PATCH` with stale `expectedRevision` → verify `409 Conflict`.
   - **Account deletion test:** Confirm zero remaining DB rows and zero Storage objects after `DELETE /api/v1/account`.
3. **AI Evaluation Harness (Offline Golden Set):**
   - Maintain 10 anonymized persona/JD pairs spanning all 4 PRD personas (Sarah active seeker, Daniel career changer, Michael graduate, Grace UK→Canada international applicant).
   - Assert: 0 fabricated employers/degrees/dates, 100% valid `source_refs`, proper `transferable` vs `demonstrated` separation for career changers, and `en-CA`/`en-GB`/`en-US` spelling compliance.
4. **End-to-End Tests (Playwright):**
   - Primary golden journey: Signup → Onboarding → Build Career Profile → Create App (UK→CA override) → Analyze JD → Match Evidence → Generate Resume → Edit + Autosave → Live ATS + TrustCheck Review → Export PDF → Start Interview Coach → Answer + Feedback → Final Report → Verify Opportunity Hub.
   - Mobile viewport (`390×844`): Edit/Preview toggle, AI Coach sheet open/close, no horizontal scroll.
   - Offline/error state: Abort autosave request → verify `Offline / Retry` state + recovery without data loss.
5. **Visual & PDF Parity Check:**
   - Render reference `ResumeDocumentAST` for each template in HTML preview and `@react-pdf/renderer`; verify text extractability (`unpdf` round-trip check), page count match, and visual diff screenshot review.

---

## 13. Environment, Deployment & Phased Implementation Plan

### 13.1 Required Environment Variables & External Services

| Variable | Scope | Purpose | Status / Action Needed |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL | Provision Supabase project |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase client anon key (protected by RLS) | From Supabase dashboard |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only** | Usage logging, account deletion, admin storage ops | From Supabase dashboard |
| `OPENAI_API_KEY` | **Server only** | OpenAI inference for 9 AI workflows | Create API key with billing cap & non-training setting |
| `AI_MODEL_FAST` | Server only | Model ID for Job Analyzer, ATS, Interview Eval, Assistant | e.g. `gpt-4.1-mini` |
| `AI_MODEL_QUALITY` | Server only | Model ID for Career Extractor, Matcher, Composer, TrustCheck | e.g. `gpt-4.1` |
| `NEXT_PUBLIC_APP_URL` | Public | Canonical URL for Auth callbacks & links | Localhost / Vercel domain |
| `RESEND_API_KEY` (or Supabase SMTP) | Server only | Reliable transactional email verification & password resets | Recommended before public beta |
| `SENTRY_DSN` *(optional)* | Server/Client | Error monitoring | Optional MVP |

### 13.2 Recommended Build Milestones

Aligned with `UpwardRole_Master_Build_Prompt.md` build sequence and designed to ship incrementally with testable vertical slices:

| Milestone | Scope | Key Deliverables | Exit Criteria |
|---|---|---|---|
| **M0 — Repo & Infra Setup** | Next.js, TypeScript strict, Tailwind tokens, shadcn/ui, Supabase CLI migrations, env validation | Design token CSS, `Manrope`/`Inter`, migration `0001_initial_schema.sql` + RLS, OpenAI wrapper skeleton | `npm run build` green; RLS migration tested locally/cloud |
| **M1 — Shell, Marketing & Auth** | Landing page, auth flows, onboarding wizard, responsive app shell, Dashboard, empty/loading/error primitives | Profile → Match → Move forward landing page, sidebar (`248px`), mobile nav, stubbed collapsible AI Coach panel | User can register, verify, onboard, and land on Overview |
| **M2 — Career Profile & Parser** | Full reusable Career Profile + PDF/DOCX upload + **Career Extractor** | CRUD for all 7 profile sections, provenance badges (Confirmed vs AI Suggestion), file parser + staged approval UI | User can upload CV or enter manually, approve/reject items, persist across reloads |
| **M3 — Regional Engine, Job Match & Evidence** | 9-region config, Application creation, **Job Analyzer**, **Evidence Matcher** | Editable grouped requirements, 4 match categories (icon + label + source snippet + follow-up Q), per-app region override | Daniel/Grace personas produce traceable, non-fabricated matches |
| **M4 — Resume Studio, ATS & PDF Export** | Canonical AST, HTML preview, 3 MVP templates, autosave + locking, **Resume Composer** + micro-actions, Hybrid ATS, `@react-pdf/renderer` export | 3-column desktop / Edit+Preview mobile, version snapshot/switch, live deterministic ATS + semantic check, vector PDF download | User can edit, autosave, preview, pass ATS checks, and download matching selectable PDF |
| **M5 — TrustCheck & AI Coach Wiring** | Deterministic + LLM TrustCheck, full SSE streaming **Career Assistant** with Accept/Edit/Reject proposals | Inline issue flags with resolution flow, contextual chat history, mobile bottom sheet | No silent overwrites; assistant understands active screen context |
| **M6 — Interview Coach** | **Interview Generator**, one-question-at-a-time practice room, **Interview Evaluator** (STAR), final report | Saved sessions linked to app+resume or standalone, constructive feedback | Full Flow D works end-to-end |
| **M7 — Opportunity Hub, Settings, DOCX Fast-Follow & QA** | Hub filters/duplicate/archive, Settings (regional/export/delete account), DOCX exporter, Playwright + RLS + a11y pass | Production Vercel deployment, complete test suite pass, privacy policy copy | Meets full Definition of Done below |

---

## 14. Technical Risks, Mitigations & Open Questions

### 14.1 Engineering Risks

| Risk | Severity | Mitigation |
|---|---|---|
| **Visual drift between HTML preview and PDF export** | High | Share one `ResumeDocumentAST` + locked typography/margin constants + bundled TTF fonts; add "Exact PDF Preview" modal before export; automated visual diff tests. |
| **AI hallucination of metrics or experience** | Critical | UUID-whitelist validator + numeric drift detector + mandatory user-approval staging + never allow AI endpoints to mutate confirmed records. |
| **Serverless PDF parsing / bundle limits on Vercel** | Medium | Use `unpdf` (zero native canvas deps) and `serverExternalPackages` config where needed; verify PDF generation cold start and memory limits early in M4 (`maxDuration = 60` on AI/export routes). |
| **Serverless function timeouts during long AI calls** | Medium | Use SSE streaming for AI Coach; split Job Analysis, Matching, and Resume Generation into discrete user-triggered calls rather than one giant chained endpoint; save inputs before calling OpenAI. |
| **Cross-tenant data leak via subtle FK or storage bugs** | Critical | Redundant `user_id` column on every table with flat `auth.uid() = user_id` RLS + folder-scoped Storage RLS + automated two-user RLS integration test suite in CI. |
| **Runaway OpenAI costs on Free tier** | Medium | Tiered model routing (`fast` vs `quality`), hash-based caching, strict per-user daily/monthly quotas in `ai_usage_logs`, OpenAI org-level hard spend cap. |
| **Users pasting malicious / prompt-injected JDs** | Medium | XML delimiter fencing, untrusted-data system instructions, Zod validation, and zero tool-execution privileges for AI workflows. |

### 14.2 Open Decisions Needed Before Coding M0–M1

1. **AI Provider / Model Confirmation:** Confirm OpenAI API key availability and exact model tier budget (`gpt-4.1` / `gpt-4.1-mini` vs `gpt-4o` / `gpt-4o-mini`), plus confirmation that OpenAI API data-sharing/training opt-out is enabled.
2. **Email Delivery Provider:** Will Supabase's built-in email suffice for initial dev/beta, or should Resend custom SMTP be configured immediately (strongly recommended for deliverability)?
3. **DOCX Scope in First Release:** Confirm whether DOCX ships as part of MVP release (adds ~1 day in M7) or stays explicitly Phase 2.
4. **Free-tier Soft Limits for Beta:** Should early beta users receive generous Pro-like limits (e.g., 5 applications, DOCX unlocked) for validation before Stripe billing is integrated?
5. **Template Launch Set:** Confirm launching with 3 templates (`Corporate ATS`, `Professional Classic`, `Modern Minimal`) first, adding `Technical Professional` and `Graduate / Entry-Level` in the immediate follow-up.

---

## 15. Technical Definition of Done (MVP Release Gate)

- [ ] All SQL migrations and RLS policies deployed; automated 2-user RLS isolation test passes 100%.
- [ ] All 9 AI workflows use Zod-validated Structured Outputs (or SSE + validated proposal JSON), enforce server-side provenance checks, and handle `timeout`, `429`, and malformed JSON gracefully.
- [ ] Zero OpenAI or Supabase service-role secrets exposed in client bundles (`grep` / build inspection clean).
- [ ] Complete primary journey works end-to-end on real data: Register → Onboarding → Career Profile (manual + CV upload) → New Application + Region → Job Analyzer → Evidence Matcher → Resume Studio (edit, autosave, version) → Live ATS + TrustCheck → Export selectable PDF → Interview Coach mock session + report → Opportunity Hub.
- [ ] HTML live preview and exported PDF match visually and contain selectable, ATS-parseable text.
- [ ] Regional override works per application without modifying global preferences or source Career Profile.
- [ ] No silent overwrites anywhere: AI suggestions require explicit user approval.
- [ ] Account data export (`GET /api/v1/profile/export`) and full erasure (`DELETE /api/v1/account`) verified across DB + Storage + Auth.
- [ ] Responsive & WCAG 2.2 AA check passed across `390px`, `768px`, `1280px`, and `1440px` viewports with zero horizontal overflow, full keyboard navigation, and non-color-only status indicators.
- [ ] Product naming (`UpwardRole`, `upwardrole` wordmark), regional `CV`/`Resume` terminology, and honest non-guarantee ATS/outcome disclaimers verified across UI and exported docs.
