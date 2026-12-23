import type { ResumeDocumentAST } from "@/lib/documents/schema";
import { getTemplateMetadata } from "@/lib/documents/schema";
import { REGION_CONFIGS } from "@/lib/regional/regions";
import type { RegionCode, TemplateId } from "@/types/domain";

/**
 * Generates realistic, non-fabricated sample ResumeDocumentAST data purely for
 * visual template gallery previews (never persisted into a user's Career Profile).
 */
export function buildSampleAstForTemplate(
  templateId: TemplateId,
  regionCode: RegionCode = "GB"
): ResumeDocumentAST {
  const region = REGION_CONFIGS[regionCode] ?? REGION_CONFIGS.GB;
  const meta = getTemplateMetadata(templateId);

  const isTech = templateId === "technical_professional";
  const isGrad = templateId === "graduate_entry";

  const baseSections: ResumeDocumentAST["sections"] = isGrad
    ? [
        {
          id: "sample-summary",
          sectionType: "summary",
          heading: region.terminologyMap.Summary ?? "Personal Profile",
          isVisible: true,
          sortOrder: 0,
          content: {
            text: "Recent Business & Information Systems graduate combining analytical coursework with customer-facing retail supervision. Ready to contribute clear documentation, problem-solving, and structured teamwork in an entry-level analyst role.",
          },
        },
        {
          id: "sample-edu",
          sectionType: "education",
          heading: "Education",
          isVisible: true,
          sortOrder: 1,
          content: {
            items: [
              {
                qualification: "BSc (Hons) Business Information Systems",
                institution: "University of Leeds",
                startDate: "2022-09-01",
                endDate: "2025-06-01",
                grade: "First-Class Honours",
                highlights: ["Capstone: Customer ticket triage prototype using SQL and Python."],
              },
            ],
          },
        },
        {
          id: "sample-proj",
          sectionType: "projects",
          heading: "Projects",
          isVisible: true,
          sortOrder: 2,
          content: {
            items: [
              {
                name: "Campus Helpdesk Analytics",
                role: "Team Lead",
                summary: "Analysed anonymised support queries to recommend clearer self-service FAQs.",
                technologies: ["Excel", "SQL", "Power BI"],
                highlights: [],
              },
            ],
          },
        },
        {
          id: "sample-exp",
          sectionType: "experience",
          heading: "Experience",
          isVisible: true,
          sortOrder: 3,
          content: {
            items: [
              {
                title: "Shift Supervisor (Part-time)",
                employer: "Harbour Books",
                location: "Leeds, UK",
                startDate: "2023-02-01",
                isCurrent: true,
                bullets: [
                  "Coordinated daily rotas for a 6-person team during peak seasonal trading.",
                  "Trained new starters on POS troubleshooting and customer returns workflows.",
                ],
              },
            ],
          },
        },
        {
          id: "sample-skills",
          sectionType: "skills",
          heading: "Skills",
          isVisible: true,
          sortOrder: 4,
          content: {
            groups: [
              { label: "Technical", items: ["SQL", "Excel", "Power BI", "Jira"] },
              { label: "Transferable", items: ["Stakeholder communication", "Team training", "Reporting"] },
            ],
          },
        },
      ]
    : isTech
      ? [
          {
            id: "sample-summary",
            sectionType: "summary",
            heading: region.terminologyMap.Summary ?? "Technical Profile",
            isVisible: true,
            sortOrder: 0,
            content: {
              text: "Full-stack software engineer specialising in TypeScript, React, Next.js, and PostgreSQL. Focused on reliable API design, automated testing, and measurable performance improvements across B2B SaaS products.",
            },
          },
          {
            id: "sample-skills",
            sectionType: "skills",
            heading: "Technical Skills",
            isVisible: true,
            sortOrder: 1,
            content: {
              groups: [
                { label: "Languages & Frameworks", items: ["TypeScript", "React", "Next.js", "Node.js", "SQL"] },
                { label: "Cloud & Testing", items: ["PostgreSQL", "Supabase", "Docker", "Vitest", "Playwright"] },
              ],
            },
          },
          {
            id: "sample-exp",
            sectionType: "experience",
            heading: "Experience",
            isVisible: true,
            sortOrder: 2,
            content: {
              items: [
                {
                  title: "Software Engineer",
                  employer: "Northbridge Systems",
                  location: "Manchester, UK",
                  startDate: "2022-04-01",
                  isCurrent: true,
                  bullets: [
                    "Built multi-tenant REST APIs with row-level security covering 140k monthly requests.",
                    "Introduced automated Vitest and Playwright checks, cutting regression bugs during releases.",
                    "Optimised SQL indexing on reporting endpoints to reduce p95 latency from 820ms to 210ms.",
                  ],
                },
                {
                  title: "Junior Developer",
                  employer: "Clarion Digital",
                  location: "Leeds, UK",
                  startDate: "2020-07-01",
                  endDate: "2022-03-01",
                  bullets: [
                    "Delivered accessible React UI components aligned with WCAG 2.2 AA standards.",
                    "Maintained CI pipelines and code review checklists for a 5-engineer squad.",
                  ],
                },
              ],
            },
          },
          {
            id: "sample-proj",
            sectionType: "projects",
            heading: "Selected Projects",
            isVisible: true,
            sortOrder: 3,
            content: {
              items: [
                {
                  name: "Document AST Exporter",
                  role: "Author",
                  summary: "Unified JSON schema rendering consistent HTML preview, PDF, and semantic DOCX output.",
                  technologies: ["TypeScript", "React PDF", "OOXML"],
                  highlights: [],
                },
              ],
            },
          },
          {
            id: "sample-edu",
            sectionType: "education",
            heading: "Education",
            isVisible: true,
            sortOrder: 4,
            content: {
              items: [
                {
                  qualification: "BSc Computer Science",
                  institution: "University of Manchester",
                  startDate: "2017-09-01",
                  endDate: "2020-06-01",
                  grade: "2:1 Honours",
                  highlights: [],
                },
              ],
            },
          },
        ]
      : [
          {
            id: "sample-summary",
            sectionType: "summary",
            heading: region.terminologyMap.Summary ?? "Personal Profile",
            isVisible: true,
            sortOrder: 0,
            content: {
              text: "Customer operations specialist with 5 years of experience improving service response times, coaching frontline teams, and turning feedback into clearer processes across regulated SaaS environments.",
            },
          },
          {
            id: "sample-exp",
            sectionType: "experience",
            heading: "Experience",
            isVisible: true,
            sortOrder: 1,
            content: {
              items: [
                {
                  title: "Customer Operations Lead",
                  employer: "Northbridge Systems",
                  location: region.code === "US" || region.code === "CA" ? "Toronto, ON" : "London, UK",
                  startDate: "2022-01-01",
                  isCurrent: true,
                  bullets: [
                    "Led a 9-person support team handling 1,200+ weekly enquiries across email and chat.",
                    "Redesigned escalation playbooks to improve first-contact resolution and onboarding clarity.",
                    "Partnered with product teams to report recurring friction points each sprint.",
                  ],
                },
                {
                  title: "Customer Support Specialist",
                  employer: "Harbourline Financial",
                  location: region.code === "US" || region.code === "CA" ? "Toronto, ON" : "Manchester, UK",
                  startDate: "2019-08-01",
                  endDate: "2021-12-01",
                  bullets: [
                    "Resolved complex account queries while maintaining clear, compliant written records.",
                    "Authored 25+ internal help-centre guides adopted across new-hire training.",
                  ],
                },
              ],
            },
          },
          {
            id: "sample-skills",
            sectionType: "skills",
            heading: "Core Skills",
            isVisible: true,
            sortOrder: 2,
            content: {
              groups: [
                { label: "Operations", items: ["SLA management", "Escalation handling", "Process mapping", "QA reviews"] },
                { label: "Tools", items: ["Zendesk", "Salesforce", "Excel", "Notion"] },
              ],
            },
          },
          {
            id: "sample-edu",
            sectionType: "education",
            heading: "Education",
            isVisible: true,
            sortOrder: 3,
            content: {
              items: [
                {
                  qualification: "BA (Hons) Business Management",
                  institution: "University of Bristol",
                  startDate: "2016-09-01",
                  endDate: "2019-06-01",
                  grade: "Upper Second-Class (2:1)",
                  highlights: [],
                },
              ],
            },
          },
        ];

  return {
    meta: {
      resumeId: `sample-${templateId}`,
      versionNumber: 1,
      templateId,
      paperSize: region.paperSize,
      docTerm: region.docTerm,
      dateFormat: region.dateFormat,
      styleOptions: {
        accentColor: meta.accentDefault,
        fontScale: isTech ? "compact" : "standard",
        showSectionDividers: true,
      },
    },
    contact: {
      fullName: isGrad ? "Michael Patel" : isTech ? "Daniel Brooks" : "Sarah Mitchell",
      headline: isGrad
        ? "Business Information Systems Graduate"
        : isTech
          ? "Full-Stack Software Engineer"
          : "Customer Operations Lead",
      email: "hello@upwardrole.example",
      phone: "+44 7700 900123",
      location:
        region.code === "US"
          ? "New York, NY"
          : region.code === "CA"
            ? "Toronto, ON"
            : region.code === "AU"
              ? "Sydney, NSW"
              : "Manchester, UK",
      links: [
        { label: "LinkedIn", url: "https://linkedin.com" },
        ...(isTech ? [{ label: "GitHub", url: "https://github.com" }] : []),
      ],
    },
    sections: baseSections,
  };
}
