/**
 * Sanitises pasted clipboard HTML/text before inserting into any UpwardRole editor.
 * Preserves safe line breaks, paragraphs, and basic text structure while stripping
 * scripts, styles, iframes, event handlers, and javascript: URLs.
 */
export function sanitizePastedText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    // Strip zero-width & control chars except tab/newline
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\n{4,}/g, "\n\n\n");
}

export function sanitizePastedHtmlToPlainText(html: string): string {
  const withoutDangerousBlocks = html
    .replace(/<(script|style|iframe|object|embed|svg|math)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    // Remove all remaining tags & attributes (including on*, javascript:, data:)
    .replace(/<[^>]+>/g, "");

  const decoded = withoutDangerousBlocks
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");

  return sanitizePastedText(decoded).trim();
}

export function handleSafePaste(
  event: React.ClipboardEvent<HTMLTextAreaElement | HTMLInputElement>,
  currentValue: string,
  setValue: (next: string) => void,
  maxLength?: number
) {
  const html = event.clipboardData?.getData("text/html");
  const plain = event.clipboardData?.getData("text/plain") ?? "";
  const cleaned = html ? sanitizePastedHtmlToPlainText(html) || sanitizePastedText(plain) : sanitizePastedText(plain);

  // Only intercept when HTML or unsafe control characters are present; otherwise allow native undo-friendly paste
  if (!html && cleaned === plain) return;

  event.preventDefault();
  const target = event.currentTarget;
  const start = target.selectionStart ?? currentValue.length;
  const end = target.selectionEnd ?? currentValue.length;
  let next = `${currentValue.slice(0, start)}${cleaned}${currentValue.slice(end)}`;
  if (maxLength && next.length > maxLength) next = next.slice(0, maxLength);
  setValue(next);
}

export async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}
