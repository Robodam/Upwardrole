import "server-only";
import React from "react";
import {
  Document,
  Link,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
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

function createPdfStyles(ast: ResumeDocumentAST) {
  const { templateId, styleOptions } = ast.meta;
  const accent = styleOptions.accentColor || "#174C3C";
  const scale =
    styleOptions.fontScale === "compact"
      ? 0.92
      : styleOptions.fontScale === "relaxed"
        ? 1.06
        : 1;

  const isClassic = templateId === "professional_classic";
  const isMinimal = templateId === "modern_minimal";
  const isTech = templateId === "technical_professional";
  const isGrad = templateId === "graduate_entry";

  const bodyFont = isClassic ? "Times-Roman" : "Helvetica";
  const boldFont = isClassic ? "Times-Bold" : "Helvetica-Bold";

  return StyleSheet.create({
    page: {
      paddingTop: isMinimal ? 46 : isTech ? 34 : 38,
      paddingBottom: isMinimal ? 42 : isTech ? 32 : 36,
      paddingHorizontal: isMinimal ? 44 : isTech ? 36 : 40,
      fontFamily: bodyFont,
      fontSize: (isTech ? 9.1 : 9.5) * scale,
      lineHeight: isTech ? 1.35 : 1.4,
      color: "#17251F",
      backgroundColor: "#FFFFFF",
    },
    header: {
      marginBottom: isMinimal ? 16 : 12,
      paddingBottom: isGrad ? 10 : isMinimal ? 8 : 10,
      paddingTop: isGrad ? 10 : 0,
      paddingHorizontal: isGrad ? 12 : 0,
      paddingLeft: isTech ? 10 : isGrad ? 12 : 0,
      backgroundColor: isGrad ? "#EEF4F0" : "#FFFFFF",
      borderRadius: isGrad ? 4 : 0,
      borderLeftWidth: isTech ? 3 : 0,
      borderLeftColor: accent,
      borderBottomWidth: isGrad ? 0 : styleOptions.showSectionDividers ? (isMinimal || isTech ? 0.5 : 1.5) : 0,
      borderBottomColor: isMinimal || isTech ? "#D0D9D2" : accent,
      alignItems: isClassic ? "center" : "flex-start",
    },
    name: {
      fontFamily: boldFont,
      fontSize: (isMinimal ? 19 : 18) * scale,
      color: "#17251F",
      letterSpacing: isMinimal ? -0.3 : 0,
      marginBottom: 2,
    },
    headline: {
      fontFamily: bodyFont,
      fontSize: 10.5 * scale,
      color: accent,
      marginBottom: 4,
    },
    contactLine: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
      fontSize: 8.5 * scale,
      color: "#4A5650",
    },
    link: {
      color: accent,
      textDecoration: "none",
    },
    section: {
      marginBottom: isMinimal ? 13 : 10,
    },
    sectionHeading: {
      fontFamily: boldFont,
      fontSize: (isMinimal ? 9.5 : isTech ? 9.2 : 10) * scale,
      color: isClassic ? "#17251F" : accent,
      textTransform: "uppercase",
      letterSpacing: isGrad ? 0.9 : 0.7,
      paddingBottom: isTech ? 2.5 : 2.5,
      paddingTop: isTech ? 2.5 : 0,
      paddingLeft: isTech ? 6 : 0,
      backgroundColor: isTech ? "#F4F7F5" : "#FFFFFF",
      borderLeftWidth: isTech ? 2.5 : 0,
      borderLeftColor: accent,
      marginBottom: 6,
      borderBottomWidth: isTech ? 0 : styleOptions.showSectionDividers ? (isClassic ? 1.2 : 0.75) : 0,
      borderBottomColor: isClassic ? "#17251F" : "#D6DFD8",
    },
    paragraph: {
      fontSize: 9.2 * scale,
      lineHeight: 1.45,
      color: "#1F2E28",
    },
    entry: {
      marginBottom: 7,
    },
    entryHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      marginBottom: 1.5,
    },
    entryTitle: {
      fontFamily: boldFont,
      fontSize: 9.6 * scale,
      color: "#17251F",
    },
    entrySub: {
      fontSize: 8.8 * scale,
      color: "#4A5650",
      marginBottom: 2.5,
    },
    entryDate: {
      fontSize: 8.5 * scale,
      color: "#4A5650",
    },
    bulletRow: {
      flexDirection: "row",
      marginBottom: 1.8,
      paddingLeft: 4,
    },
    bulletDot: {
      width: 10,
      fontSize: 9 * scale,
      color: accent,
    },
    bulletText: {
      flex: 1,
      fontSize: 9.1 * scale,
      lineHeight: 1.4,
      color: "#1F2E28",
    },
    skillRow: {
      marginBottom: 2.5,
      fontSize: 9.1 * scale,
      lineHeight: 1.4,
    },
    skillLabel: {
      fontFamily: boldFont,
      color: "#17251F",
    },
  });
}

function ResumePdfDocument({ ast }: { ast: ResumeDocumentAST }) {
  const styles = createPdfStyles(ast);
  const { contact, meta, sections } = ast;

  const contactItems: string[] = [];
  if (contact.location) contactItems.push(contact.location);
  if (contact.email) contactItems.push(contact.email);
  if (contact.phone) contactItems.push(contact.phone);

  return (
    <Document title={`${contact.fullName} — ${meta.docTerm}`} author={contact.fullName}>
      <Page size={meta.paperSize === "LETTER" ? "LETTER" : "A4"} style={styles.page}>
        {/* Contact Header */}
        <View style={styles.header}>
          <Text style={styles.name}>{contact.fullName}</Text>
          {contact.headline ? <Text style={styles.headline}>{contact.headline}</Text> : null}
          <View style={styles.contactLine}>
            {contactItems.map((item, idx) => (
              <Text key={`${item}-${idx}`}>
                {idx > 0 ? "·  " : ""}
                {item}
              </Text>
            ))}
            {contact.links.map((link, idx) => (
              <Text key={`${link.url}-${idx}`}>
                {"·  "}
                <Link src={link.url} style={styles.link}>
                  {link.label}
                </Link>
              </Text>
            ))}
          </View>
        </View>

        {/* Body Sections (strict single-column ATS-safe reading order) */}
        {sections.map((section) => {
          const content = section.content;

          if (section.sectionType === "summary") {
            const text = typeof content.text === "string" ? content.text.trim() : "";
            if (!text) return null;
            return (
              <View key={section.id} style={styles.section}>
                <Text style={styles.sectionHeading}>{section.heading}</Text>
                <Text style={styles.paragraph}>{text}</Text>
              </View>
            );
          }

          if (section.sectionType === "experience") {
            const items = (Array.isArray(content.items) ? content.items : []) as ExperienceItem[];
            if (items.length === 0) return null;
            return (
              <View key={section.id} style={styles.section}>
                <Text style={styles.sectionHeading}>{section.heading}</Text>
                {items.map((item, idx) => {
                  const dateRange = formatDateRange(
                    item.startDate,
                    item.endDate,
                    item.isCurrent,
                    meta.dateFormat
                  );
                  return (
                    <View key={idx} style={styles.entry} wrap={false}>
                      <View style={styles.entryHeader}>
                        <Text style={styles.entryTitle}>
                          {item.title}
                          {item.employer ? ` — ${item.employer}` : ""}
                        </Text>
                        {dateRange ? <Text style={styles.entryDate}>{dateRange}</Text> : null}
                      </View>
                      {item.location ? (
                        <Text style={styles.entrySub}>{item.location}</Text>
                      ) : null}
                      {(item.bullets ?? []).map((b, bi) => (
                        <View key={bi} style={styles.bulletRow}>
                          <Text style={styles.bulletDot}>•</Text>
                          <Text style={styles.bulletText}>{b}</Text>
                        </View>
                      ))}
                    </View>
                  );
                })}
              </View>
            );
          }

          if (section.sectionType === "skills") {
            const groups = (Array.isArray(content.groups) ? content.groups : []) as SkillsGroup[];
            if (groups.length === 0) return null;
            return (
              <View key={section.id} style={styles.section}>
                <Text style={styles.sectionHeading}>{section.heading}</Text>
                {groups.map((g, idx) => (
                  <Text key={idx} style={styles.skillRow}>
                    <Text style={styles.skillLabel}>{g.label}: </Text>
                    {(g.items ?? []).join(", ")}
                  </Text>
                ))}
              </View>
            );
          }

          if (section.sectionType === "education") {
            const items = (Array.isArray(content.items) ? content.items : []) as EducationItem[];
            if (items.length === 0) return null;
            return (
              <View key={section.id} style={styles.section}>
                <Text style={styles.sectionHeading}>{section.heading}</Text>
                {items.map((item, idx) => {
                  const dateRange = formatDateRange(
                    item.startDate,
                    item.endDate,
                    false,
                    meta.dateFormat
                  );
                  return (
                    <View key={idx} style={styles.entry} wrap={false}>
                      <View style={styles.entryHeader}>
                        <Text style={styles.entryTitle}>{item.qualification}</Text>
                        {dateRange ? <Text style={styles.entryDate}>{dateRange}</Text> : null}
                      </View>
                      <Text style={styles.entrySub}>
                        {item.institution}
                        {item.grade ? ` · ${item.grade}` : ""}
                      </Text>
                      {(item.highlights ?? []).map((h, hi) => (
                        <View key={hi} style={styles.bulletRow}>
                          <Text style={styles.bulletDot}>•</Text>
                          <Text style={styles.bulletText}>{h}</Text>
                        </View>
                      ))}
                    </View>
                  );
                })}
              </View>
            );
          }

          if (section.sectionType === "certifications") {
            const items = (Array.isArray(content.items) ? content.items : []) as CertificationItem[];
            if (items.length === 0) return null;
            return (
              <View key={section.id} style={styles.section}>
                <Text style={styles.sectionHeading}>{section.heading}</Text>
                {items.map((item, idx) => (
                  <View key={idx} style={styles.bulletRow}>
                    <Text style={styles.bulletDot}>•</Text>
                    <Text style={styles.bulletText}>
                      {item.name}
                      {item.issuer ? ` — ${item.issuer}` : ""}
                      {item.issueDate ? ` (${formatResumeDate(item.issueDate, meta.dateFormat)})` : ""}
                    </Text>
                  </View>
                ))}
              </View>
            );
          }

          if (section.sectionType === "projects") {
            const items = (Array.isArray(content.items) ? content.items : []) as ProjectItem[];
            if (items.length === 0) return null;
            return (
              <View key={section.id} style={styles.section}>
                <Text style={styles.sectionHeading}>{section.heading}</Text>
                {items.map((item, idx) => (
                  <View key={idx} style={styles.entry} wrap={false}>
                    <Text style={styles.entryTitle}>
                      {item.name}
                      {item.role ? ` — ${item.role}` : ""}
                    </Text>
                    {item.summary ? <Text style={styles.paragraph}>{item.summary}</Text> : null}
                    {item.technologies?.length > 0 ? (
                      <Text style={styles.entrySub}>
                        Technologies: {item.technologies.join(", ")}
                      </Text>
                    ) : null}
                    {(item.highlights ?? []).map((h, hi) => (
                      <View key={hi} style={styles.bulletRow}>
                        <Text style={styles.bulletDot}>•</Text>
                        <Text style={styles.bulletText}>{h}</Text>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            );
          }

          if (section.sectionType === "volunteering") {
            const items = (Array.isArray(content.items) ? content.items : []) as VolunteeringItem[];
            if (items.length === 0) return null;
            return (
              <View key={section.id} style={styles.section}>
                <Text style={styles.sectionHeading}>{section.heading}</Text>
                {items.map((item, idx) => {
                  const dateRange = formatDateRange(
                    item.startDate,
                    item.endDate,
                    item.isCurrent,
                    meta.dateFormat
                  );
                  return (
                    <View key={idx} style={styles.entry} wrap={false}>
                      <View style={styles.entryHeader}>
                        <Text style={styles.entryTitle}>
                          {item.role} — {item.organisation}
                        </Text>
                        {dateRange ? <Text style={styles.entryDate}>{dateRange}</Text> : null}
                      </View>
                      {(item.highlights ?? []).map((h, hi) => (
                        <View key={hi} style={styles.bulletRow}>
                          <Text style={styles.bulletDot}>•</Text>
                          <Text style={styles.bulletText}>{h}</Text>
                        </View>
                      ))}
                    </View>
                  );
                })}
              </View>
            );
          }

          // Custom fallback
          const text = typeof content.text === "string" ? content.text.trim() : "";
          const bullets = Array.isArray(content.bullets) ? content.bullets.map(String) : [];
          if (!text && bullets.length === 0) return null;
          return (
            <View key={section.id} style={styles.section}>
              <Text style={styles.sectionHeading}>{section.heading}</Text>
              {text ? <Text style={styles.paragraph}>{text}</Text> : null}
              {bullets.map((b, bi) => (
                <View key={bi} style={styles.bulletRow}>
                  <Text style={styles.bulletDot}>•</Text>
                  <Text style={styles.bulletText}>{b}</Text>
                </View>
              ))}
            </View>
          );
        })}
      </Page>
    </Document>
  );
}

export async function renderResumeToPdfBuffer(
  ast: ResumeDocumentAST
): Promise<Uint8Array> {
  const buffer = await renderToBuffer(<ResumePdfDocument ast={ast} />);
  return new Uint8Array(buffer);
}
