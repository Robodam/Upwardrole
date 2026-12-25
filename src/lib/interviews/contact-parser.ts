export interface ParsedContact {
  name: string;
  email: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Parses uploaded CSV contact files into deduplicated `{ name, email }` entries.
 * Supports headered (`name,email`) or simple two-column rows.
 */
export function parseCsvContacts(text: string): ParsedContact[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const out: ParsedContact[] = [];

  for (const line of lines) {
    const cols = line
      .split(",")
      .map((c) => c.trim().replace(/^["']|["']$/g, ""));
    const emailCol = cols.find((c) => EMAIL_RE.test(c));
    if (!emailCol) continue;
    const email = emailCol.toLowerCase();
    if (seen.has(email)) continue;
    seen.add(email);

    const nameCol = cols.find((c) => c !== emailCol && c.length > 0 && !/^(name|email)$/i.test(c));
    out.push({
      name: nameCol || email.split("@")[0] || "Interview Partner",
      email,
    });
  }

  return out;
}

/**
 * Parses uploaded vCard (.vcf) contact files into deduplicated `{ name, email }` entries.
 */
export function parseVcardContacts(text: string): ParsedContact[] {
  const blocks = text.split(/BEGIN:VCARD/i).slice(1);
  const seen = new Set<string>();
  const out: ParsedContact[] = [];

  for (const block of blocks) {
    const fnMatch = block.match(/^FN[^:]*:(.+)$/im);
    const emailMatch = block.match(/^EMAIL[^:]*:(.+)$/im);
    const rawEmail = emailMatch?.[1]?.trim().toLowerCase() ?? "";
    if (!EMAIL_RE.test(rawEmail) || seen.has(rawEmail)) continue;
    seen.add(rawEmail);
    out.push({
      name: fnMatch?.[1]?.trim() || rawEmail.split("@")[0] || "Interview Partner",
      email: rawEmail,
    });
  }

  return out;
}

export function parseContactFile(filename: string, text: string): ParsedContact[] {
  if (filename.toLowerCase().endsWith(".vcf") || /BEGIN:VCARD/i.test(text)) {
    return parseVcardContacts(text);
  }
  return parseCsvContacts(text);
}
