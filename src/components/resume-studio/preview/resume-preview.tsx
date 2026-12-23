"use client";

import * as React from "react";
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
import { cn } from "@/lib/utils";

/**
 * Live HTML preview rendering the canonical ResumeDocumentAST with paper proportions
 * and layout structure aligned to src/lib/documents/pdf/render-pdf.tsx.
 */
export function ResumePreview({ ast }: { ast: ResumeDocumentAST }) {
  const { meta, contact, sections } = ast;
  const isClassic = meta.templateId === "professional_classic";
  const isMinimal = meta.templateId === "modern_minimal";
  const isTech = meta.templateId === "technical_professional";
  const isGrad = meta.templateId === "graduate_entry";
  const accent = meta.styleOptions.accentColor || "#174C3C";
  const showDividers = meta.styleOptions.showSectionDividers;

  const fontSizeClass =
    meta.styleOptions.fontScale === "compact"
      ? "text-[11px]"
      : meta.styleOptions.fontScale === "relaxed"
        ? "text-[12.5px]"
        : "text-[11.5px]";

  const contactItems: string[] = [];
  if (contact.location) contactItems.push(contact.location);
  if (contact.email) contactItems.push(contact.email);
  if (contact.phone) contactItems.push(contact.phone);

  return (
    <div
      aria-label="Live resume preview"
      className={cn(
        "mx-auto w-full rounded-sm border border-ur-border bg-white text-[#17251F] shadow-[0_6px_28px_rgba(23,37,31,0.08)]",
        meta.paperSize === "LETTER" ? "aspect-[8.5/11]" : "aspect-[210/297]",
        isMinimal ? "p-8 sm:p-10" : "p-7 sm:p-9",
        isClassic ? "font-serif" : "font-sans",
        fontSizeClass
      )}
      style={{ maxWidth: 680 }}
    >
      {/* Header */}
      <header
        className={cn(
          isMinimal ? "mb-5 pb-3" : isGrad ? "mb-4 rounded-lg px-4 py-3.5" : "mb-4 pb-3",
          isClassic && "text-center",
          !isGrad && showDividers && (isMinimal ? "border-b" : isTech ? "border-l-4 border-b pl-3" : "border-b-2")
        )}
        style={{
          backgroundColor: isGrad ? `${accent}12` : undefined,
          borderLeftColor: isTech && !isGrad ? accent : undefined,
          borderBottomColor:
            !isGrad && showDividers
              ? isMinimal || isTech
                ? "#D0D9D2"
                : accent
              : "transparent",
        }}
      >
        <h2 className="text-[1.65em] font-bold leading-tight tracking-tight text-[#17251F]">
          {contact.fullName}
        </h2>
        {contact.headline && (
          <p className="mt-0.5 text-[1.08em] font-medium" style={{ color: accent }}>
            {contact.headline}
          </p>
        )}
        <p
          className={cn(
            "mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[0.86em] text-[#4A5650]",
            isClassic && "justify-center"
          )}
        >
          {contactItems.map((item, idx) => (
            <span key={`${item}-${idx}`}>
              {idx > 0 ? "· " : ""}
              {item}
            </span>
          ))}
          {contact.links.map((link, idx) => (
            <span key={`${link.url}-${idx}`}>
              ·{" "}
              <span style={{ color: accent }} className="underline underline-offset-2">
                {link.label}
              </span>
            </span>
          ))}
        </p>
      </header>

      {/* Sections */}
      <div className={cn(isMinimal ? "space-y-4" : "space-y-3.5")}>
        {sections.map((section) => {
          const content = section.content;
          const headingNode = (
            <h3
              className={cn(
                "mb-2 text-[0.95em] font-bold tracking-[0.06em] uppercase",
                isTech ? "border-l-[3px] pl-2 py-0.5 bg-[#F4F7F5]" : "pb-1",
                !isTech && showDividers && (isClassic ? "border-b-2" : "border-b"),
                isGrad && "tracking-[0.08em]"
              )}
              style={{
                color: isClassic ? "#17251F" : accent,
                borderLeftColor: isTech ? accent : undefined,
                borderBottomColor:
                  !isTech && showDividers ? (isClassic ? "#17251F" : "#D6DFD8") : "transparent",
              }}
            >
              {section.heading}
            </h3>
          );

          if (section.sectionType === "summary") {
            const text = typeof content.text === "string" ? content.text.trim() : "";
            if (!text) return null;
            return (
              <section key={section.id}>
                {headingNode}
                <p className="leading-relaxed text-[#1F2E28] whitespace-pre-line">{text}</p>
              </section>
            );
          }

          if (section.sectionType === "experience") {
            const items = (Array.isArray(content.items) ? content.items : []) as ExperienceItem[];
            if (items.length === 0) return null;
            return (
              <section key={section.id}>
                {headingNode}
                <div className="space-y-2.5">
                  {items.map((item, idx) => {
                    const range = formatDateRange(
                      item.startDate,
                      item.endDate,
                      item.isCurrent,
                      meta.dateFormat
                    );
                    return (
                      <div key={idx}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-bold text-[#17251F]">
                            {item.title}
                            {item.employer ? ` — ${item.employer}` : ""}
                          </p>
                          {range && (
                            <span className="text-[0.86em] text-[#4A5650]">{range}</span>
                          )}
                        </div>
                        {item.location && (
                          <p className="text-[0.86em] text-[#4A5650]">{item.location}</p>
                        )}
                        {(item.bullets ?? []).length > 0 && (
                          <ul className="mt-1 space-y-0.5 pl-4">
                            {item.bullets.map((b, bi) => (
                              <li key={bi} className="list-disc leading-snug text-[#1F2E28]">
                                {b}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          }

          if (section.sectionType === "skills") {
            const groups = (Array.isArray(content.groups) ? content.groups : []) as SkillsGroup[];
            if (groups.length === 0) return null;
            return (
              <section key={section.id}>
                {headingNode}
                <div className="space-y-1">
                  {groups.map((g, idx) => (
                    <p key={idx} className="leading-snug text-[#1F2E28]">
                      <span className="font-bold text-[#17251F]">{g.label}: </span>
                      {(g.items ?? []).join(", ")}
                    </p>
                  ))}
                </div>
              </section>
            );
          }

          if (section.sectionType === "education") {
            const items = (Array.isArray(content.items) ? content.items : []) as EducationItem[];
            if (items.length === 0) return null;
            return (
              <section key={section.id}>
                {headingNode}
                <div className="space-y-2">
                  {items.map((item, idx) => {
                    const range = formatDateRange(
                      item.startDate,
                      item.endDate,
                      false,
                      meta.dateFormat
                    );
                    return (
                      <div key={idx}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-bold text-[#17251F]">{item.qualification}</p>
                          {range && (
                            <span className="text-[0.86em] text-[#4A5650]">{range}</span>
                          )}
                        </div>
                        <p className="text-[0.88em] text-[#4A5650]">
                          {item.institution}
                          {item.grade ? ` · ${item.grade}` : ""}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          }

          if (section.sectionType === "certifications") {
            const items = (Array.isArray(content.items) ? content.items : []) as CertificationItem[];
            if (items.length === 0) return null;
            return (
              <section key={section.id}>
                {headingNode}
                <ul className="space-y-0.5 pl-4">
                  {items.map((item, idx) => (
                    <li key={idx} className="list-disc text-[#1F2E28]">
                      {item.name}
                      {item.issuer ? ` — ${item.issuer}` : ""}
                      {item.issueDate
                        ? ` (${formatResumeDate(item.issueDate, meta.dateFormat)})`
                        : ""}
                    </li>
                  ))}
                </ul>
              </section>
            );
          }

          if (section.sectionType === "projects") {
            const items = (Array.isArray(content.items) ? content.items : []) as ProjectItem[];
            if (items.length === 0) return null;
            return (
              <section key={section.id}>
                {headingNode}
                <div className="space-y-2">
                  {items.map((item, idx) => (
                    <div key={idx}>
                      <p className="font-bold text-[#17251F]">
                        {item.name}
                        {item.role ? ` — ${item.role}` : ""}
                      </p>
                      {item.summary && (
                        <p className="leading-snug text-[#1F2E28]">{item.summary}</p>
                      )}
                      {item.technologies?.length > 0 && (
                        <p className="text-[0.86em] text-[#4A5650]">
                          Technologies: {item.technologies.join(", ")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (section.sectionType === "volunteering") {
            const items = (Array.isArray(content.items) ? content.items : []) as VolunteeringItem[];
            if (items.length === 0) return null;
            return (
              <section key={section.id}>
                {headingNode}
                <div className="space-y-2">
                  {items.map((item, idx) => (
                    <div key={idx}>
                      <p className="font-bold text-[#17251F]">
                        {item.role} — {item.organisation}
                      </p>
                      {(item.highlights ?? []).length > 0 && (
                        <ul className="mt-0.5 space-y-0.5 pl-4">
                          {item.highlights.map((h, hi) => (
                            <li key={hi} className="list-disc text-[#1F2E28]">
                              {h}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          const text = typeof content.text === "string" ? content.text.trim() : "";
          const bullets = Array.isArray(content.bullets) ? content.bullets.map(String) : [];
          if (!text && bullets.length === 0) return null;
          return (
            <section key={section.id}>
              {headingNode}
              {text && <p className="leading-relaxed text-[#1F2E28]">{text}</p>}
              {bullets.length > 0 && (
                <ul className="mt-1 space-y-0.5 pl-4">
                  {bullets.map((b, bi) => (
                    <li key={bi} className="list-disc text-[#1F2E28]">
                      {b}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
