import { describe, expect, it } from "vitest";
import { sanitizePastedHtmlToPlainText, sanitizePastedText } from "@/lib/sanitize/paste";
import { STICKER_PACK } from "@/components/messaging/emoji-sticker-picker";

describe("v2.1 paste sanitisation and sticker library", () => {
  it("strips script tags, iframes, and event handler markup from pasted HTML", () => {
    const dirty =
      '<p>Hello <script>alert("xss")</script><img src=x onerror="steal()" /><b>world</b></p><iframe src="https://evil.example"></iframe>';
    const clean = sanitizePastedHtmlToPlainText(dirty);
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("onerror");
    expect(clean).not.toContain("iframe");
    expect(clean).toContain("Hello");
    expect(clean).toContain("world");
  });

  it("normalises line endings and removes control characters in plain text", () => {
    const cleaned = sanitizePastedText("Line 1\r\nLine 2\u0000\n\n\n\n\nLine 3");
    expect(cleaned).not.toContain("\u0000");
    expect(cleaned).not.toContain("\r");
    expect(cleaned).toBe("Line 1\nLine 2\n\n\nLine 3");
  });

  it("provides unique accessible sticker items across career and reaction categories", () => {
    const ids = new Set(STICKER_PACK.map((s) => s.id));
    expect(ids.size).toBe(STICKER_PACK.length);
    expect(STICKER_PACK.length).toBeGreaterThanOrEqual(8);
    expect(STICKER_PACK.every((s) => s.label.trim().length > 0 && s.emoji.length > 0)).toBe(true);
  });
});
