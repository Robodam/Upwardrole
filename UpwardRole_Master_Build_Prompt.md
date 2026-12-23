# UpwardRole --- Master Product Build Prompt

You are a senior product designer, UX architect and full-stack engineer.
Design and build **UpwardRole**, a polished, responsive AI-powered
career-growth platform based on the accompanying UpwardRole Product
Requirements Document.

## Product mission

Help job seekers turn their real experience into clear, tailored and
credible job applications. The product journey is:

**Career Profile → Job Match → Resume Studio → TrustCheck → Interview
Coach → Opportunity Hub**

Do not invent a different product scope. Treat the PRD as the source of
truth. Where the PRD leaves implementation details open, choose the
simplest accessible and maintainable option and document the assumption.

## Brand and visual direction

Create a distinctive premium SaaS interface that feels optimistic,
focused and trustworthy---not like a generic job board or template
marketplace.

-   Brand: UpwardRole
-   Brand idea: visible progress and upward career momentum.
-   Palette: Ink `#17251F`, Forest `#174C3C`, Emerald `#2F8F6B`, Lime
    `#C7E7A5`, Warm Canvas `#F7F8F4`, White `#FFFFFF`, Slate `#66736D`,
    Border `#E3E9E4`, Amber `#D99A35`, Rose `#C65C5C`.
-   Use Manrope for display headings and Inter for interface/body text,
    with sensible fallbacks.
-   Use generous whitespace, clear hierarchy, restrained shadows,
    12--16px surface radii and consistent spacing.
-   Use subtle upward-path geometry in the logo/brand details. Avoid
    generic stock-photo hero imagery, excessive gradients, neon colours
    and decorative clutter.
-   Build reusable design tokens and components. Maintain accessible
    contrast and never rely on colour alone for status.

## Required experience and screens

1.  **Marketing landing page:** strong headline, concise explanation,
    "Build my CV" CTA, product preview, three-step explanation, feature
    sections, privacy reassurance and pricing.
2.  **Authentication and onboarding:** registration/login, current
    country, target region, experience level, industry and optional
    existing CV upload.
3.  **Overview dashboard:** new-application CTA, continue-working panel,
    application summary, recent applications and a useful next-step
    recommendation.
4.  **Career Profile:** editable sections for summary, experience,
    skills, education, certifications, projects and volunteering.
    Distinguish confirmed facts from AI suggestions.
5.  **Job Match:** job description entry, role/company/region fields,
    editable requirement extraction and evidence matching.
6.  **Resume Studio:** section editor, faithful live document preview,
    template selection, autosave, versioning, contextual AI Coach and
    PDF/DOCX export according to MVP scope.
7.  **ATS feedback:** separate keyword coverage, formatting
    compatibility and requirement coverage. Clearly label estimates;
    never promise an ATS pass.
8.  **TrustCheck:** flag unsupported claims, date conflicts, duplicated
    content and vague statements. Show evidence and let the user
    accept/reject suggestions.
9.  **Interview Coach:** one question at a time, role-specific practice,
    STAR guidance, structured feedback and saved sessions.
10. **Opportunity Hub:** application list, status filters and
    independent application workspaces.
11. **Settings:** regional preferences, account/privacy and data
    controls.

## UX and responsive behaviour

-   Desktop: left navigation, flexible workspace and collapsible
    contextual AI Coach on the right.
-   Mobile: compact header/navigation, single-column screens,
    Edit/Preview modes in Resume Studio and full-screen or bottom-sheet
    AI Coach.
-   Design empty, loading, success, validation, error, offline and retry
    states.
-   Use keyboard-accessible controls, visible focus, semantic structure
    and WCAG 2.2 AA-oriented contrast.
-   Use restrained motion and respect reduced-motion settings.
-   Never silently overwrite user content. Confirm destructive actions
    and preserve previous resume versions.

## Functional and AI integrity rules

-   Never fabricate employment history, qualifications, certifications,
    skills, achievements, dates or metrics.
-   Tie suggested job matches to specific user-provided evidence.
-   Distinguish demonstrated experience, transferable experience,
    additional evidence needed and no evidence found.
-   Ask a follow-up question when evidence is insufficient.
-   Require user approval before generated or edited content is saved as
    a factual claim.
-   Keep each job application's job description, target region, resume
    version, reports and interview sessions independent.
-   Treat ATS scores as estimates and explain the factors behind them.
-   Validate AI outputs with schemas; handle malformed output, timeouts,
    rate limits and provider errors gracefully.
-   Keep AI API keys server-side and enforce user-level access controls
    on every private record.

## Suggested implementation stack

Use the PRD stack unless the host environment requires an equivalent:
Next.js, TypeScript, Tailwind CSS, shadcn/ui, Supabase
(PostgreSQL/Auth/Storage), Zod, React Hook Form, TanStack Query and
server-side OpenAI API calls. Use PDF and DOCX libraries for document
export. Keep the MVP modular; do not introduce microservices without a
demonstrated need.

## Build sequence

1.  Establish design tokens, typography, responsive application shell
    and reusable components.
2.  Build marketing page, authentication, onboarding and dashboard.
3.  Implement Career Profile and persistence.
4.  Implement job description analysis and evidence matching.
5.  Build Resume Studio, versioning, ATS feedback and export.
6.  Add TrustCheck and Interview Coach.
7.  Complete Opportunity Hub, settings, privacy controls and error
    states.
8.  Test the complete primary journey on mobile, tablet and desktop.

## Definition of done

A user can register, build a Career Profile, paste a real job
description, review extracted requirements, confirm evidence matches,
create and edit a tailored CV, review ATS feedback and TrustCheck
findings, export the document, save the application and practise a
relevant interview. The interface is visually coherent, responsive,
accessible, and does not fabricate candidate facts.

Before coding, provide a concise implementation plan and identify any
missing credentials or external services. Then implement in small,
testable milestones. Do not claim integrations or features work until
they are actually connected and tested.
