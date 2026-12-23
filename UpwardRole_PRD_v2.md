# UPWARDROLE

## AI-Powered Career Development & Job Application Platform

**Product Requirements Document (PRD)**\
**Version:** 1.0\
**Delivery target:** MVP\
**Platform:** Responsive web application (desktop and mobile)\
**Product category:** AI SaaS / Career Technology\
**Target market:** Global job seekers, career changers, graduates and
international applicants\
**Business model:** Proposed freemium subscription

> Build your next move. Make your potential visible.

------------------------------------------------------------------------

## 1. Product Overview

### 1.1 Product vision

UpwardRole is an AI-powered career development platform designed to help
job seekers understand and communicate their professional value, create
region-specific and ATS-conscious resumes, optimise applications against
job descriptions, and prepare confidently for interviews.

Unlike conventional resume builders that focus mainly on document
creation and formatting, UpwardRole provides an integrated career
preparation workspace. It combines professional profile management, job
analysis, evidence-based resume generation, ATS compatibility feedback
and personalised interview preparation.

### 1.2 Problem statement

-   Job seekers struggle to identify and communicate transferable
    skills.
-   Applicants may not understand resume conventions in the country
    where they are applying.
-   Tailoring a resume to each vacancy is repetitive and time-consuming.
-   Applicants often do not know which job-description requirements
    their experience actually supports.
-   ATS compatibility is confusing, and generic keyword insertion can
    produce misleading results.
-   Many applicants lack access to personalised, role-specific interview
    practice.
-   Repeatedly rebuilding resumes can lead to inconsistent or
    overwritten versions.

### 1.3 Proposed solution

UpwardRole will provide:

-   A reusable professional profile called **Career Profile**.
-   Country- and region-aware resume conventions and templates.
-   Job description analysis and requirement extraction.
-   Evidence matching between job requirements and user-confirmed
    experience.
-   Editable AI-assisted resume composition.
-   Live ATS compatibility checks and recommendations.
-   A persistent, context-aware AI assistant positioned on the right on
    desktop.
-   Resume credibility and consistency review called **TrustCheck**.
-   Job-specific interview question generation and mock interviews.
-   An **Opportunity Hub** for managing separate applications and resume
    versions.

### 1.4 Product objectives

1.  Simplify professional resume creation and tailoring.
2.  Help users identify transferable skills and present genuine
    experience clearly.
3.  Adapt document conventions to the target employment region.
4.  Provide actionable ATS feedback while the resume is being edited.
5.  Prepare users for interviews using the selected job description and
    tailored resume.
6.  Maintain a reusable professional profile and independent application
    records.

------------------------------------------------------------------------

## 2. Target Users and Personas

### Persona 1: Active Job Seeker

**Profile:** Sarah, 27; customer service representative.

**Challenges:** - Applying to multiple roles. - Uncertain about keywords
and ATS. - Spending too long editing resumes.

**Goals:** - Create tailored resumes quickly. - Identify missing
requirements. - Improve interview confidence.

### Persona 2: Career Changer

**Profile:** Daniel, 32; hospitality supervisor moving toward IT.

**Challenges:** - Has transferable skills but limited direct experience
in the target industry.

**Goals:** - Identify relevant transferable experience. - Understand
gaps. - Communicate a credible career transition.

### Persona 3: Graduate / Entry-Level Applicant

**Profile:** Michael, 23; recent graduate.

**Challenges:** - Limited employment history. - Uncertain how to present
projects, education and skills.

**Goals:** - Build a first professional resume. - Practise common and
role-specific interviews.

### Persona 4: International Job Seeker

**Profile:** Grace, 30; based in the UK, applying in Canada.

**Challenges:** - Unfamiliar with regional resume conventions, spelling
and document expectations.

**Goals:** - Keep one source career profile. - Create a
region-appropriate version for each application.

------------------------------------------------------------------------

## 3. Core Product Features

### 3.1 Authentication and onboarding

**Requirements:** - Email registration, login, password recovery and
secure session management. - Collect current country, target employment
region, industry, experience level and employment preferences. - Allow
optional upload of an existing resume. - Allow users to skip optional
questions and update preferences later.

**Acceptance criteria:** Users can register, complete onboarding and
change saved preferences.

### 3.2 Career Profile -- reusable professional profile

**Requirements:** - Store employment history, job titles, employers,
dates, responsibilities and achievements. - Store technical and
transferable skills, education, certifications, training, volunteering
and projects. - AI extracts structured skills and potential achievements
from user-provided information. - AI asks follow-up questions when
evidence is incomplete and suggests clearer wording. - Users approve,
reject or edit extracted information. - Distinguish user-confirmed facts
from AI suggestions.

**Acceptance criteria:** Information is saved and reused across
applications without repeatedly re-entering it.

### 3.3 Regional Resume Engine

**Requirements:** - Allow users to set their current country and a
target employment country. - Allow a different target region for each
job application without changing the source career profile. - Adapt
spelling, terminology, date formats, section order, document conventions
and template recommendations. - Initial target regions: UK, US, Canada,
Australia, Ireland, Nigeria, Germany, France and Netherlands. - Treat
regional conventions as configurable guidance, not rigid rules. - Allow
user overrides.

**Acceptance criteria:** Each application retains its own region and
generated document settings.

### 3.4 Job Intelligence

**Inputs:** - Job title. - Optional company name. - Job description. -
Target region. - Optional experience level.

**Requirements:** - Extract essential and desirable requirements,
technical and soft skills, qualifications, certifications,
responsibilities and keywords. - Present a structured analysis that
users can review and edit. - Save the analysis against the relevant
application.

**Acceptance criteria:** Users can paste a description and receive
editable, categorised requirements.

### 3.5 Evidence Matcher

**Requirements:** - Compare extracted job requirements with the user's
career profile and confirmed resume evidence. - Classify matches as: -
Demonstrated Experience - Transferable Experience - Additional Evidence
Needed - No Evidence Found - Explain why an experience is relevant and
reference the supporting profile information. - Allow users to confirm,
reject or edit suggested matches. - Never present unsupported
requirements as demonstrated skills or invent experience.

**Acceptance criteria:** Each match is traceable to user-provided
evidence.

### 3.6 AI Resume Builder

**Requirements:** - Generate professional summaries, employment
descriptions, skills and achievement statements from approved profile
data. - Provide a live document preview and editable sections. - Support
section reordering, adding/removing sections, template switching and
autosave. - Offer AI actions: - Make more professional. - Make
concise. - Improve clarity. - Highlight transferable skills. - Reduce
repetition. - Tailor to job requirements. - Initial templates: -
Professional Classic - Modern Minimal - Corporate ATS - Technical
Professional - Graduate / Entry-Level - Export PDF and DOCX. - Preserve
the original career profile and previous resume versions.

### 3.7 Live ATS Checker

**Requirements:** - Analyse keyword coverage, section structure,
formatting compatibility, content quality and job requirement
coverage. - Run during resume creation and refresh when relevant content
changes. - Highlight missing relevant terms, weak descriptions,
formatting risks and actionable improvements. - Separate formatting
compatibility from semantic relevance and requirement coverage. - Scores
are estimates, not guarantees of success or compatibility with every
employer ATS. - Do not encourage adding keywords that are unsupported by
the user's experience.

### 3.8 Contextual AI Assistant

**Desktop requirements:** - Persistent assistant in a right-hand
panel. - Collapsible to give the editor more space. - Understand
relevant context: career profile, current application, region, resume,
ATS findings and interview session. - Support profile improvement, job
requirement explanations, resume editing, ATS guidance and interview
coaching. - Save conversation history and allow users to start a new
conversation. - Suggestions must not silently overwrite user content.

**Mobile requirements:** - Use a floating assistant button. - Open a
full-screen panel or bottom sheet. - Preserve conversation and current
work. - Keep controls touch-friendly and the layout uncluttered.

### 3.9 TrustCheck

**Requirements:** - Review unsupported achievements, contradictory
dates, duplicate responsibilities, vague claims, repeated wording and
unverified credentials. - For each issue, show the affected section,
explanation and suggested correction. - Allow users to accept or reject
suggestions. - Preserve original content.

**Acceptance criteria:** Users can review and resolve flagged issues
before export.

### 3.10 AI Interview Preparation

**Inputs:** - Job title. - Job description. - Selected tailored
resume. - Target region.

**Requirements:** - Generate general, behavioural, technical,
situational, competency-based and experience-specific questions. - Run
text-based mock interviews one question at a time. - Evaluate relevance,
clarity, specificity, structure and evidence of relevant experience. -
Provide STAR coaching: Situation, Task, Action and Result. - Generate a
final report with strengths, improvement areas and suggested practice
questions. - Save sessions for later review. - Voice interaction is a
later enhancement.

### 3.11 Opportunity Hub

**Requirements:** - Create, edit, duplicate, archive and delete job
applications. - Track statuses: - Draft - Resume in Progress - Ready to
Apply - Applied - Interview Preparation - Interview Completed -
Archived - Each application retains its own job description, target
region, resume version, ATS report, evidence matches and interview
history.

------------------------------------------------------------------------

## 4. User Journey

  -----------------------------------------------------------------------
  Stage                   User action             System response
  ----------------------- ----------------------- -----------------------
  1\. Discovery           Visits UpwardRole and   Explains product value
                          selects Get Started.    and onboarding.

  2\. Registration        Creates an account.     Creates secure user
                                                  workspace.

  3\. Career profile      Adds employment,        AI structures
                          skills, education and   information for review
                          achievements.           and approval.

  4\. New application     Enters job title and    Creates an independent
                          description.            application record.

  5\. Regional selection  Selects target          Loads regional
                          employment country.     conventions and
                                                  suitable templates.

  6\. Job analysis        Reviews extracted       Categorises essential
                          vacancy requirements.   and desirable criteria.

  7\. Evidence matching   Confirms relevant       Links requirements to
                          experience.             profile evidence and
                                                  flags gaps.

  8\. Resume creation     Edits generated resume. Creates tailored,
                                                  editable document.

  9\. ATS and TrustCheck  Reviews findings and    Refreshes compatibility
                          makes changes.          feedback and
                                                  consistency checks.

  10\. Export             Downloads the resume.   Exports PDF or DOCX and
                                                  saves version.

  11\. Interview prep     Starts preparation for  Generates job- and
                          the same application.   candidate-specific
                                                  questions.

  12\. Mock interview     Answers questions and   Saves session and
                          reviews feedback.       produces preparation
                                                  report.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 5. User Flows

### Flow A -- New user

Landing Page → Sign Up → Email Verification → Onboarding → Select
Current Country → Select Target Region → Career Profile → Dashboard

### Flow B -- Resume creation

Dashboard → New Application → Job Title and Description → Target Region
→ Job Intelligence → Evidence Matcher → Resume Builder → Live ATS
Checker → TrustCheck → Export → Save Application

### Flow C -- AI assistant

Any Application Screen → Open Assistant → Resolve Current Context → User
Question → Contextual Response → User Accepts, Edits or Rejects
Suggestion

### Flow D -- Interview preparation

Dashboard → Interview Preparation → Select Existing Application or
Create Session → Job Title and Description → Select Resume → Generate
Questions → Mock Interview → Feedback → Final Report → Save Session

### Flow E -- Change region

Dashboard or Application Settings → Regional Preferences → Select
Country → Review Conventions → Save → Apply to New or Selected Resume
Version

------------------------------------------------------------------------

## 6. UI/UX Requirements

### 6.1 Design philosophy

UpwardRole should feel like a confident, optimistic career-growth
workspace: premium, calm, clear and motivating without looking like a
generic job board. The interface should communicate forward momentum,
progress and professional credibility. Use generous whitespace, strong
typography, purposeful visual hierarchy and concise microcopy. Avoid
clutter, noisy gradients, excessive cards and gimmicky AI visuals.

### 6.2 Brand identity and visual direction

**Brand idea:** A clear upward path from experience to opportunity. The
visual language should suggest progress, direction, confidence and
momentum.

**Logo direction:** A simple, memorable upward path/arrow motif
integrated with the wordmark "upwardrole". Use a compact icon that
remains legible in the sidebar, favicon and mobile header. Do not use a
literal mountain or staircase illustration.

**Core palette:** \| Token \| Colour \| Usage \| \|---\|---\|---\| \|
Ink \| `#17251F` \| Primary text and high-contrast headings \| \| Forest
\| `#174C3C` \| Primary brand colour, navigation active state \| \|
Emerald \| `#2F8F6B` \| Progress, positive actions and highlights \| \|
Lime \| `#C7E7A5` \| Small accent moments and progress indicators \| \|
Warm Canvas \| `#F7F8F4` \| Main application background \| \| White \|
`#FFFFFF` \| Surfaces, editor and document preview \| \| Slate \|
`#66736D` \| Secondary text \| \| Border \| `#E3E9E4` \| Dividers and
control outlines \| \| Amber \| `#D99A35` \| Caution and review-needed
states \| \| Rose \| `#C65C5C` \| Errors and critical warnings \|

Use forest/emerald as the dominant brand family. Lime is an accent, not
a large background fill. Keep text contrast accessible and never
communicate status through colour alone.

**Typography:** Use Manrope for display headings and Inter for
interface/body text, with system fallbacks. Resume previews should use a
restrained document font stack appropriate to the selected template.

**Shape and depth:** 12--16px corner radii for primary surfaces, 8--10px
for controls, subtle 1px borders and restrained shadows. Use a
consistent 4/8px spacing scale. Avoid excessive pill-shaped controls.

**Imagery and illustration:** Prefer abstract line motifs, subtle
upward-path geometry and small purposeful illustrations in empty states.
Do not use generic stock-photo hero banners. Product screenshots and
resume previews should be the main visual proof.

### 6.3 Information architecture

**Primary navigation:** - Overview - Resume Studio - Job Match -
Interview Coach - Opportunity Hub - Career Profile

**Secondary navigation/settings:** - Templates - Regional Preferences -
Account & Privacy - Help Centre

Use a left sidebar on desktop with the UpwardRole mark at the top, clear
active navigation, a compact profile switcher at the bottom and a
visible "New application" primary action. On mobile, use a compact top
bar and an accessible slide-out navigation drawer or bottom navigation
for the most-used destinations.

### 6.4 Key screen direction

**Marketing landing page** - Hero headline: "Make your next career move
with confidence." - Supporting copy: "Turn your experience into a
tailored CV, understand what employers need, and prepare for the
interview." - Primary CTA: "Build my CV" - Secondary CTA: "Explore how
it works" - Show a product preview with a resume document, job-match
insights and a compact progress indicator. - Follow with a three-step
"Profile → Match → Move forward" explanation, feature highlights,
trust/privacy reassurance and clear pricing.

**Dashboard / Overview** - Welcome header with a calm progress
message. - Primary action: "Create an application". - "Continue where
you left off" panel for the most recent application. - At-a-glance
metrics: active applications, resumes created and interview practice
sessions. - Recent applications list with status, role, company and
last-updated date. - A small "Your next best step" panel based on
incomplete work; avoid manipulative urgency.

**Career Profile** - Use a guided, section-based profile with completion
indicators. - Sections: Summary, Experience, Skills, Education,
Certifications, Projects and Volunteering. - Clearly label verified user
facts versus AI suggestions. - Keep "Add evidence" and "Improve wording"
actions close to the relevant field.

**Job Match** - A focused job-description input area with role, company
and target country fields. - Present extracted requirements in grouped,
editable sections. - Use match labels: Demonstrated, Transferable, Needs
evidence and Not found. - Each match must link to its supporting profile
evidence; users can confirm or correct it.

**Resume Studio** - Three-column desktop workspace when space permits:
section navigator/editor, live resume preview and collapsible AI
Coach. - On smaller screens, switch between Edit and Preview tabs and
open AI Coach as a full-screen sheet. - Keep formatting controls simple
and keep the actual resume preview visually faithful to the exported
document. - Show autosave state, version name and export action
persistently. - Highlight unsupported claims inline without silently
rewriting them.

**Interview Coach** - Use a calm practice-room layout with one question
at a time. - Show question category, role context and progress through
the session. - Provide a structured answer area and optional STAR
reminder. - Feedback should be specific, constructive and
evidence-based, with strengths and one or two focused improvements.

**Opportunity Hub** - Use a clean list/table with filters for status,
target region and date. - Each application opens its own workspace with
its job description, matched evidence, resume versions, ATS feedback and
interview sessions.

### 6.5 Desktop layout

-   Sidebar: approximately 248px.
-   Main workspace: flexible, with a readable maximum content width.
-   Contextual AI Coach: approximately 320px, collapsible.
-   Resume Studio may use a denser three-panel layout, but preserve a
    minimum readable width for the document preview.
-   Use sticky action bars only where they improve task completion.

### 6.6 Mobile layout

-   No horizontal page overflow.
-   Use single-column layouts and progressive disclosure.
-   Resume editing should use dedicated Edit and Preview modes rather
    than squeezing desktop columns onto a phone.
-   AI Coach opens in a full-screen panel or bottom sheet.
-   All controls must be touch-friendly, with clear focus and pressed
    states.
-   Keep primary actions reachable and preserve unsaved work during
    navigation.

### 6.7 Interaction and motion

-   Use restrained 150--220ms transitions for drawers, tabs and menus.
-   Use progress animation only for real processing or completion
    states.
-   Provide skeletons for loading, clear empty states, inline validation
    and actionable error recovery.
-   Confirm destructive actions and offer undo where practical.
-   Autosave with visible "Saving", "Saved" and "Offline / retry"
    states.
-   Respect reduced-motion preferences.

### 6.8 Accessibility and design quality

-   Target WCAG 2.2 AA contrast and interaction standards.
-   Support keyboard navigation, visible focus, semantic headings and
    accessible labels.
-   Do not rely on colour alone for match categories or application
    status.
-   Test at mobile, tablet and desktop breakpoints.
-   Ensure generated resume templates remain ATS-conscious and readable
    when exported.

## 7. Recommended Technology Stack

  -----------------------------------------------------------------------
  Layer                   Recommendation          Purpose
  ----------------------- ----------------------- -----------------------
  Framework               Next.js + TypeScript    Routing, UI, server
                                                  functionality and API
                                                  endpoints.

  Styling                 Tailwind CSS            Responsive layouts and
                                                  design tokens.

  UI components           shadcn/ui               Dialogs, tabs,
                                                  sidebars, forms, menus
                                                  and accessible
                                                  controls.

  Database                Supabase PostgreSQL     Profiles, experiences,
                                                  applications, reports
                                                  and sessions.

  Authentication          Supabase Auth           Registration, login and
                                                  session management.

  AI                      OpenAI API              Extraction, matching,
                                                  generation, analysis
                                                  and coaching.

  Validation              Zod                     Validate forms and
                                                  structured AI outputs.

  Forms                   React Hook Form         Manage complex forms
                                                  and editing workflows.

  Client state            Zustand                 Lightweight local UI
                                                  state.

  Server state            TanStack Query          Fetching, caching and
                                                  synchronising server
                                                  data.

  PDF                     React PDF or            Generate resume PDFs.
                          HTML-to-PDF             

  DOCX                    `docx`                  Generate Word
                                                  documents.

  File parsing            PDF.js and Mammoth      Extract text from PDF
                                                  and DOCX uploads.

  Storage                 Supabase Storage        Private uploaded and
                                                  generated files.

  Hosting                 Vercel                  Deploy Next.js
                                                  application.

  Version control         GitHub                  Source control and
                                                  collaboration.
  -----------------------------------------------------------------------

**Architecture principle:** Keep the stack deliberately small. Core
product logic, validation, regional rules, evidence records and document
workflows should live in UpwardRole. The AI provider supplies inference,
not the entire product.

------------------------------------------------------------------------

## 8. Initial Database Architecture

  -----------------------------------------------------------------------
  Table                               Purpose
  ----------------------------------- -----------------------------------
  `profiles`                          User details, locale and
                                      preferences.

  `career_profiles`                   Professional identity and profile
                                      metadata.

  `experiences`                       Employment history, roles, dates
                                      and responsibilities.

  `skills`                            Technical and transferable skills.

  `achievements`                      User-confirmed achievements and
                                      supporting evidence.

  `education`                         Academic qualifications.

  `certifications`                    Professional certifications and
                                      training.

  `applications`                      Independent job application records
                                      and target region.

  `job_requirements`                  Extracted requirements for each
                                      vacancy.

  `evidence_matches`                  Links between requirements and
                                      career evidence.

  `resumes`                           Resume versions and metadata.

  `resume_sections`                   Editable content for each resume
                                      section.

  `ats_reports`                       ATS analysis results and
                                      recommendations.

  `interview_sessions`                Interview practice sessions.

  `interview_questions`               Generated questions and categories.

  `interview_answers`                 User responses.

  `interview_feedback`                AI feedback and evaluation details.

  `assistant_conversations`           Conversation metadata.

  `assistant_messages`                Individual assistant and user
                                      messages.
  -----------------------------------------------------------------------

### Database rules

-   Associate every user-owned record with the correct user ID.
-   Enable Supabase Row Level Security (RLS) and test access boundaries.
-   Keep individual application records and regional settings
    independent.
-   Preserve source career information and support resume versioning.
-   Save interview sessions and assistant history with appropriate
    access controls.

------------------------------------------------------------------------

## 9. AI System Architecture

Use specialised application workflows rather than one unrestricted
prompt for the entire product. These are logical services and can
initially use the same AI provider and model.

  -----------------------------------------------------------------------
  AI workflow                         Responsibility
  ----------------------------------- -----------------------------------
  Career Extractor                    Extract structured professional
                                      information from user input.

  Job Analyzer                        Analyse vacancy descriptions and
                                      categorise requirements.

  Evidence Matcher                    Compare requirements with
                                      user-provided evidence.

  Resume Studio                       Generate tailored resume content
                                      from approved facts.

  ATS Analyzer                        Assess keyword coverage, structure
                                      and semantic relevance.

  TrustCheck                          Identify inconsistencies and
                                      unsupported claims.

  Interview Generator                 Generate role- and
                                      candidate-specific questions.

  Interview Evaluator                 Evaluate answers and provide
                                      structured feedback.

  Career Assistant                    Provide contextual conversational
                                      assistance.
  -----------------------------------------------------------------------

### AI reliability requirements

-   Never fabricate qualifications, employment history, achievements or
    numerical results.
-   Distinguish direct experience from transferable skills and
    unverified assumptions.
-   Ask follow-up questions when information is insufficient.
-   Return structured JSON for workflows that drive application logic.
-   Explain important recommendations and reference source evidence
    where possible.
-   Require user approval before material changes enter saved documents.
-   Handle model errors, invalid structured output and rate limits
    gracefully.

------------------------------------------------------------------------

## 10. Security, Privacy and Non-Functional Requirements

### 10.1 Security and privacy

-   Use secure authentication and server-side authorisation checks.
-   Enable Supabase RLS on all user-owned tables.
-   Keep uploaded documents in private storage and use short-lived
    authorised access where appropriate.
-   Make all AI API calls server-side; never expose provider keys in
    frontend code.
-   Use HTTPS, secure environment variables, input validation and
    file-type/size restrictions.
-   Provide account deletion and user data deletion workflows.
-   Define clear retention policies and explain processing by the
    application and AI provider.
-   Do not use private documents for unrelated purposes without an
    appropriate lawful basis and user notice.

### 10.2 Performance and reliability

-   Keep editing responsive and avoid blocking the document editor
    during ATS analysis.
-   Show progress indicators for AI and document processing.
-   Autosave where appropriate and communicate save status.
-   Prevent accidental overwriting and preserve prior resume versions.
-   Provide retry and recovery paths for AI or export failures.
-   Process large documents safely and enforce upload limits.

### 10.3 Accessibility

-   Keyboard navigation and visible focus states.
-   Readable typography and adequate colour contrast.
-   Accessible form labels and screen-reader-friendly controls.
-   Do not rely on colour alone to communicate status.

### 10.4 Scalability

-   Support additional countries, templates and regional rule sets.
-   Allow more AI workflows without requiring a microservices
    architecture for the MVP.
-   Plan for increased registrations, documents and interview sessions.
-   Use usage limits and monitoring to manage AI inference costs.

------------------------------------------------------------------------

## 11. MVP Scope and Prioritisation

  -----------------------------------------------------------------------
  Priority                Feature                 MVP definition
  ----------------------- ----------------------- -----------------------
  Must have               Authentication          Registration, login and
                                                  account basics.

  Must have               Career Profile          Create and edit
                                                  professional profile.

  Must have               Regional settings       Select country per
                                                  application and apply
                                                  basic conventions.

  Must have               Job Intelligence        Paste description and
                                                  extract requirements.

  Must have               Evidence Matcher        Basic evidence-linked
                                                  match categories.

  Must have               Resume Builder          Generate, edit and
                                                  preview one or more
                                                  clean templates.

  Must have               ATS Checker             Keyword, section and
                                                  basic formatting
                                                  feedback during
                                                  editing.

  Must have               AI Assistant            Contextual text chat
                                                  with desktop sidebar
                                                  and mobile panel.

  Must have               TrustCheck              Basic consistency and
                                                  unsupported-claim
                                                  review.

  Must have               Interview Prep          Question generation and
                                                  text-based mock
                                                  interview.

  Must have               Opportunity Hub         Save applications,
                                                  resume versions and
                                                  reports.

  Must have               Export                  PDF export; DOCX can
                                                  follow if time is
                                                  constrained.

  Phase 2                 Advanced export         Polished DOCX and
                                                  additional templates.

  Phase 2                 Voice interviews        Voice-based practice
                                                  and feedback.

  Phase 2                 Advanced regional rules Broader
                                                  country-specific
                                                  conventions and
                                                  languages.

  Phase 2                 Advanced analytics      Interview trends and
                                                  career insights.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 12. Weekend Development Roadmap

  -----------------------------------------------------------------------
  Day               Focus             Tasks             Deliverable
  ----------------- ----------------- ----------------- -----------------
  Friday            Foundation        Initialise        Working
                                      Next.js and       application shell
                                      TypeScript;       with
                                      configure         authentication
                                      Tailwind and      and navigation.
                                      shadcn/ui;        
                                      connect Supabase; 
                                      authentication;   
                                      dashboard;        
                                      navigation;       
                                      responsive shell; 
                                      assistant panel   
                                      UI.               

  Saturday          Core intelligence Build Career      User can analyse
                                      Profile; regional a vacancy and
                                      selection; job    generate a
                                      description       tailored resume
                                      input; Job        draft.
                                      Intelligence;     
                                      basic Evidence    
                                      Matcher; resume   
                                      content           
                                      generation;       
                                      initial ATS       
                                      checks.           

  Sunday            End-to-end MVP    Build resume      Deployed MVP
                                      editor and        supporting the
                                      preview; PDF      primary resume
                                      export; save      and interview
                                      versions; basic   journey.
                                      TrustCheck;       
                                      interview         
                                      question          
                                      generation; text  
                                      mock interview;   
                                      contextual        
                                      assistant wiring; 
                                      mobile QA;        
                                      deploy.           
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 13. Success Metrics

  -----------------------------------------------------------------------
  Metric                  What it measures        Initial proposed target
  ----------------------- ----------------------- -----------------------
  Registration conversion Visitors who become     Establish baseline
                          registered users.       after launch.

  Profile completion      Users completing Career 70%
                          Profile.                

  Application creation    Users creating at least 60%
                          one job application.    

  Resume export           Users exporting a       50%
                          completed resume.       

  Interview preparation   Users starting an       30%
  usage                   interview session.      

  Seven-day return rate   Users returning within  25%
                          seven days.             

  Free-to-paid conversion Commercial conversion   Measure and optimise.
                          after pricing launch.   
  -----------------------------------------------------------------------

*Targets are hypotheses for product validation, not established industry
benchmarks.*

------------------------------------------------------------------------

## 14. Monetisation Strategy

  ------------------------------------------------------------------------
  Plan                              Indicative price Proposed features
  --------------------- ---------------------------- ---------------------
  Free                                            £0 One career profile;
                                                     one resume; basic ATS
                                                     analysis; limited
                                                     assistant usage;
                                                     limited interview
                                                     questions.

  Pro                                    £9.99/month Multiple
                                                     applications; saved
                                                     resume versions;
                                                     advanced ATS
                                                     analysis; contextual
                                                     assistant;
                                                     personalised
                                                     interview
                                                     preparation; PDF/DOCX
                                                     exports.

  Premium                               £19.99/month Pro features plus
                                                     advanced interview
                                                     practice, extended
                                                     feedback, additional
                                                     templates, career
                                                     insights and higher
                                                     AI usage limits.
  ------------------------------------------------------------------------

*Pricing is a starting hypothesis and should be validated through
customer interviews and usage data before launch.*

------------------------------------------------------------------------

## 15. Risks and Mitigation

  -----------------------------------------------------------------------
  Risk                                Mitigation
  ----------------------------------- -----------------------------------
  AI fabricates experience            Evidence-based generation, source
                                      references and explicit user
                                      approval.

  Incorrect regional formatting       Configurable regional rules, test
                                      cases and user overrides.

  Misleading ATS scores               Transparent scoring methodology;
                                      label estimates and avoid
                                      guarantees.

  Poor resume output                  Editable templates, validation and
                                      user preview before export.

  AI API failure or latency           Timeouts, retries, graceful errors
                                      and save-before-generation.

  High AI costs                       Usage limits, caching where
                                      appropriate, model selection and
                                      monitoring.

  User data exposure                  RLS, private storage, server-side
                                      access checks and security testing.

  Generic interview questions         Ground questions in the job
                                      description and candidate profile.

  Mobile usability issues             Responsive design and device
                                      testing throughout development.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 16. Final Product Definition

UpwardRole is an AI-powered career preparation platform that helps
people translate their professional experience into targeted employment
applications.

Its primary experience is organised around six connected stages:

1.  **Career Profile:** Understand and organise professional experience.
2.  **Job Intelligence:** Understand what employers require.
3.  **Evidence Matcher:** Connect genuine experience to job
    requirements.
4.  **Resume Studio:** Generate region-specific, ATS-conscious resumes.
5.  **TrustCheck:** Review document credibility and consistency.
6.  **Interview Preparation:** Practise personalised interviews and
    receive feedback.

A contextual AI assistant remains available throughout the application.

UpwardRole's core workflows must operate independently: users should not
need LinkedIn, external recruitment databases, job-board integrations or
employer systems to create resumes, analyse job descriptions or practise
interviews.

> **UpwardRole is more than a resume builder. It is a complete
> AI-powered career-growth workspace.**

**Primary promise:** Know your strengths. Show your value. Move upward
with confidence.

------------------------------------------------------------------------

## 17. UpwardRole MVP Design Acceptance Checklist

-   [ ] The brand name "UpwardRole" is used consistently in the
    interface, metadata and exported product screens.
-   [ ] The forest, emerald and warm-neutral design system is
    implemented through reusable design tokens.
-   [ ] Landing page clearly communicates the Profile → Match → Move
    forward journey.
-   [ ] Dashboard makes the next useful action obvious without
    overwhelming the user.
-   [ ] Resume Studio has a readable live preview and a usable mobile
    Edit/Preview mode.
-   [ ] AI Coach is contextual, collapsible on desktop and accessible on
    mobile.
-   [ ] Match categories have text labels and supporting evidence, not
    colour-only indicators.
-   [ ] Empty, loading, success, error and offline/retry states are
    designed.
-   [ ] All user content remains editable and user-approved before it
    enters a saved resume.
-   [ ] PDF export visually matches the on-screen preview.
-   [ ] The UI is keyboard accessible and tested against WCAG 2.2 AA
    expectations.

## 18. Product Naming and Copy Guidelines

-   Always write the product name as **UpwardRole** (capital U and R) in
    headings and prose; use **upwardrole** only where a lowercase
    wordmark is intentionally styled.
-   Use "CV" as the default term in UK-facing UI, while allowing
    "Resume" in regional settings for markets where that term is
    standard.
-   Prefer clear, action-led labels: "Create an application", "Match my
    experience", "Improve this section" and "Practise interview".
-   Avoid promises such as "guaranteed ATS pass", "land your dream job"
    or guaranteed interview outcomes.
-   Explain AI-generated suggestions as suggestions and keep the user in
    control.
