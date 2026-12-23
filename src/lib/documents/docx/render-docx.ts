import "server-only";
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TabStopType,
  TextRun,
} from "docx";
import {
  formatDateRange,
  formatResumeDate,
  type CertificationItem,
  type EducationItem,
  type ExperienceItem,
  type ProjectItem,
  type SkillsGroup,
  type VolunteeringItem,
} from "@/lib/documents/ast";
import type { ResumeDocumentAST } from "@/lib/documents/schema";

/**
 * Semantic OOXML DOCX generator consuming the canonical ResumeDocumentAST.
 * Strictly avoids nested layout tables so employer ATS parsers read cleanly.
 */
export async function renderResumeToDocxBuffer(
  ast: ResumeDocumentAST
): Promise<Uint8Array> {
  const { contact, meta, sections } = ast;
  const isClassic = meta.templateId === "professional_classic";
  const isTech = meta.templateId === "technical_professional";
  const isGrad = meta.templateId === "graduate_entry";
  const fontFamily = isClassic ? "Georgia" : "Calibri";
  const accentHex = (meta.styleOptions.accentColor || "#174C3C").replace("#", "");
  const pageWidthTwips = meta.paperSize === "LETTER" ? 12240 : 11906;
  const marginTwips = 864; // 0.6in
  const rightTabPos = pageWidthTwips - marginTwips * 2;

  const children: Paragraph[] = [];

  // Contact Header
  children.push(
    new Paragraph({
      alignment: isClassic ? AlignmentType.CENTER : AlignmentType.LEFT,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: contact.fullName,
          font: fontFamily,
          size: 34,
          bold: true,
          color: "17251F",
        }),
      ],
    })
  );

  if (contact.headline) {
    children.push(
      new Paragraph({
        alignment: isClassic ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: contact.headline,
            font: fontFamily,
            size: 21,
            color: accentHex,
          }),
        ],
      })
    );
  }

  const contactBits = [
    contact.location,
    contact.email,
    contact.phone,
    ...contact.links.map((l) => `${l.label}: ${l.url}`),
  ].filter(Boolean);

  children.push(
    new Paragraph({
      alignment: isClassic ? AlignmentType.CENTER : AlignmentType.LEFT,
      spacing: { after: 180 },
      border: meta.styleOptions.showSectionDividers
        ? {
            bottom: {
              style: BorderStyle.SINGLE,
              size: 12,
              color: accentHex,
              space: 6,
            },
          }
        : undefined,
      children: [
        new TextRun({
          text: contactBits.join("  ·  "),
          font: fontFamily,
          size: 18,
          color: "4A5650",
        }),
      ],
    })
  );

  const sectionHeading = (text: string) =>
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: isTech ? 160 : 200, after: 80 },
      shading: isTech ? { fill: "F4F7F5" } : undefined,
      border: isTech
        ? {
            left: {
              style: BorderStyle.SINGLE,
              size: 18,
              color: accentHex,
              space: 6,
            },
          }
        : meta.styleOptions.showSectionDividers
          ? {
              bottom: {
                style: BorderStyle.SINGLE,
                size: isClassic ? 12 : 6,
                color: isClassic ? "17251F" : isGrad ? accentHex : "D6DFD8",
                space: 3,
              },
            }
          : undefined,
      children: [
        new TextRun({
          text: text.toUpperCase(),
          font: fontFamily,
          size: isTech ? 19 : 20,
          bold: true,
          color: isClassic ? "17251F" : accentHex,
        }),
      ],
    });

  const bulletParagraph = (text: string) =>
    new Paragraph({
      bullet: { level: 0 },
      spacing: { after: 40 },
      children: [
        new TextRun({
          text,
          font: fontFamily,
          size: 19,
          color: "1F2E28",
        }),
      ],
    });

  for (const section of sections) {
    const content = section.content;

    if (section.sectionType === "summary") {
      const text = typeof content.text === "string" ? content.text.trim() : "";
      if (!text) continue;
      children.push(sectionHeading(section.heading));
      children.push(
        new Paragraph({
          spacing: { after: 100 },
          children: [
            new TextRun({
              text,
              font: fontFamily,
              size: 19,
              color: "1F2E28",
            }),
          ],
        })
      );
      continue;
    }

    if (section.sectionType === "experience") {
      const items = (Array.isArray(content.items) ? content.items : []) as ExperienceItem[];
      if (items.length === 0) continue;
      children.push(sectionHeading(section.heading));
      for (const item of items) {
        const range = formatDateRange(
          item.startDate,
          item.endDate,
          item.isCurrent,
          meta.dateFormat
        );
        children.push(
          new Paragraph({
            tabStops: [{ type: TabStopType.RIGHT, position: rightTabPos }],
            spacing: { before: 100, after: 30 },
            children: [
              new TextRun({
                text: `${item.title}${item.employer ? ` — ${item.employer}` : ""}`,
                font: fontFamily,
                size: 20,
                bold: true,
                color: "17251F",
              }),
              ...(range
                ? [
                    new TextRun({
                      text: `\t${range}`,
                      font: fontFamily,
                      size: 18,
                      color: "4A5650",
                    }),
                  ]
                : []),
            ],
          })
        );
        if (item.location) {
          children.push(
            new Paragraph({
              spacing: { after: 40 },
              children: [
                new TextRun({
                  text: item.location,
                  font: fontFamily,
                  size: 18,
                  italics: true,
                  color: "4A5650",
                }),
              ],
            })
          );
        }
        for (const b of item.bullets ?? []) {
          children.push(bulletParagraph(b));
        }
      }
      continue;
    }

    if (section.sectionType === "skills") {
      const groups = (Array.isArray(content.groups) ? content.groups : []) as SkillsGroup[];
      if (groups.length === 0) continue;
      children.push(sectionHeading(section.heading));
      for (const g of groups) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({
                text: `${g.label}: `,
                font: fontFamily,
                size: 19,
                bold: true,
                color: "17251F",
              }),
              new TextRun({
                text: (g.items ?? []).join(", "),
                font: fontFamily,
                size: 19,
                color: "1F2E28",
              }),
            ],
          })
        );
      }
      continue;
    }

    if (section.sectionType === "education") {
      const items = (Array.isArray(content.items) ? content.items : []) as EducationItem[];
      if (items.length === 0) continue;
      children.push(sectionHeading(section.heading));
      for (const item of items) {
        const range = formatDateRange(
          item.startDate,
          item.endDate,
          false,
          meta.dateFormat
        );
        children.push(
          new Paragraph({
            tabStops: [{ type: TabStopType.RIGHT, position: rightTabPos }],
            spacing: { before: 80, after: 30 },
            children: [
              new TextRun({
                text: item.qualification,
                font: fontFamily,
                size: 20,
                bold: true,
                color: "17251F",
              }),
              ...(range
                ? [
                    new TextRun({
                      text: `\t${range}`,
                      font: fontFamily,
                      size: 18,
                      color: "4A5650",
                    }),
                  ]
                : []),
            ],
          })
        );
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({
                text: `${item.institution}${item.grade ? ` · ${item.grade}` : ""}`,
                font: fontFamily,
                size: 18,
                color: "4A5650",
              }),
            ],
          })
        );
      }
      continue;
    }

    if (section.sectionType === "certifications") {
      const items = (Array.isArray(content.items) ? content.items : []) as CertificationItem[];
      if (items.length === 0) continue;
      children.push(sectionHeading(section.heading));
      for (const item of items) {
        const dateStr = item.issueDate
          ? ` (${formatResumeDate(item.issueDate, meta.dateFormat)})`
          : "";
        children.push(
          bulletParagraph(`${item.name}${item.issuer ? ` — ${item.issuer}` : ""}${dateStr}`)
        );
      }
      continue;
    }

    if (section.sectionType === "projects") {
      const items = (Array.isArray(content.items) ? content.items : []) as ProjectItem[];
      if (items.length === 0) continue;
      children.push(sectionHeading(section.heading));
      for (const item of items) {
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 30 },
            children: [
              new TextRun({
                text: `${item.name}${item.role ? ` — ${item.role}` : ""}`,
                font: fontFamily,
                size: 20,
                bold: true,
                color: "17251F",
              }),
            ],
          })
        );
        if (item.summary) {
          children.push(
            new Paragraph({
              spacing: { after: 40 },
              children: [
                new TextRun({
                  text: item.summary,
                  font: fontFamily,
                  size: 19,
                  color: "1F2E28",
                }),
              ],
            })
          );
        }
      }
      continue;
    }

    if (section.sectionType === "volunteering") {
      const items = (Array.isArray(content.items) ? content.items : []) as VolunteeringItem[];
      if (items.length === 0) continue;
      children.push(sectionHeading(section.heading));
      for (const item of items) {
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 30 },
            children: [
              new TextRun({
                text: `${item.role} — ${item.organisation}`,
                font: fontFamily,
                size: 20,
                bold: true,
                color: "17251F",
              }),
            ],
          })
        );
        for (const h of item.highlights ?? []) {
          children.push(bulletParagraph(h));
        }
      }
    }
  }

  const doc = new Document({
    title: `${contact.fullName} — ${meta.docTerm}`,
    creator: "UpwardRole",
    sections: [
      {
        properties: {
          page: {
            size: {
              width: pageWidthTwips,
              height: meta.paperSize === "LETTER" ? 15840 : 16838,
            },
            margin: {
              top: marginTwips,
              right: marginTwips,
              bottom: marginTwips,
              left: marginTwips,
            },
          },
        },
        children,
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  return new Uint8Array(buffer);
}
