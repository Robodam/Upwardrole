# UpwardRole

AI-powered career development & job application platform built with Next.js (App Router), TypeScript, Tailwind CSS v4, shadcn/ui conventions, Supabase (PostgreSQL/Auth/Storage), Zod, React Hook Form, Zustand, TanStack Query, and server-side OpenAI workflows.

> **Build your next move. Make your potential visible.**

## Source Documentation

- [UpwardRole_PRD_v2.md](./UpwardRole_PRD_v2.md) — Product Requirements Document
- [UpwardRole_Master_Build_Prompt.md](./UpwardRole_Master_Build_Prompt.md) — Build sequence & UX integrity rules
- [UpwardRole_Technical_PRD.md](./UpwardRole_Technical_PRD.md) — Technical architecture, schema, API contracts, AI guardrails & milestones

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and supply your Supabase and OpenAI keys:
   ```bash
   cp .env.example .env.local
   ```
3. **Apply the database schema:**
   Run `supabase/migrations/0001_initial_schema.sql` against your Supabase project (via Supabase SQL Editor or Supabase CLI `supabase db push`).
4. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Useful Scripts

- `npm run dev` — Start Next.js dev server (Turbopack)
- `npm run typecheck` — Run strict TypeScript type checking
- `npm run test` — Run Vitest unit tests
- `npm run lint` — Run ESLint
- `npm run build` — Build production bundle

## Key Architecture Notes

- **Brand tokens:** Defined in `src/app/globals.css` (`#17251F` Ink, `#174C3C` Forest, `#2F8F6B` Emerald, `#C7E7A5` Lime, `#F7F8F4` Warm Canvas, `#FFFFFF` White, `#66736D` Slate, `#E3E9E4` Border, `#D99A35` Amber, `#C65C5C` Rose).
- **Typography:** `Manrope` (display headings) and `Inter` (UI/body) loaded via `next/font/google`.
- **Regional Engine:** All 9 initial regions (`GB`, `US`, `CA`, `AU`, `IE`, `NG`, `DE`, `FR`, `NL`) live in `src/lib/regional/regions.ts`.
- **AI Integrity:** Provenance and metric-drift validators live in `src/lib/ai/validator.ts`; Zod schemas for structured outputs live in `src/lib/ai/schemas/index.ts`.
- **Hybrid ATS:** Deterministic tier-1 scoring runs in `src/lib/ats/index.ts` and splits missing keywords into `supported_in_profile` vs `unsupported_gap`.
- **Security:** Every user-owned table in `supabase/migrations/0001_initial_schema.sql` enforces flat `auth.uid() = user_id` Row Level Security, and Storage buckets (`cv-uploads`, `resume-exports`) are private.

## Next Milestones

1. **M1:** Wire live Supabase Auth flows, callback route (`/auth/callback`), and onboarding wizard.
2. **M2:** Career Profile CRUD + PDF/DOCX CV upload parsing (`unpdf` + `mammoth`) + Career Extractor.
3. **M3:** Application CRUD + Job Analyzer + Evidence Matcher with provenance checks.
4. **M4:** Resume Studio editor, live preview, version locking, Hybrid ATS, and PDF export (`@react-pdf/renderer`).
5. **M5:** TrustCheck + streaming contextual AI Coach with Accept/Edit/Reject proposals.
6. **M6:** Interview Coach (question generation, STAR feedback, final report).
7. **M7:** Opportunity Hub filters, GDPR export/erasure endpoints, DOCX export, Playwright E2E, and RLS isolation suite.
