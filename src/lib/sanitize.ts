import sanitize from "sanitize-html";

export const ALLOWED_TAGS = [
  "p",
  "br",
  "strong",
  "em",
  "u",
  "s",
  "ul",
  "ol",
  "li",
  "blockquote",
  "h3",
];

export const MAX_BODY_CHARS = 500;
export const MAX_NAME_CHARS = 60;

/** Strict allowlist: the tags above, no attributes at all. */
export function sanitizeHtml(dirty: string): string {
  // sanitize-html parses with htmlparser2 (no DOM emulation), so it runs in any server runtime.
  // Disallowed tags are dropped but their text kept; script/style/etc. lose their content too.
  return sanitize(dirty, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {},
    disallowedTagsMode: "discard",
    nonTextTags: ["script", "style", "textarea", "option", "noscript", "iframe", "svg", "math", "template", "title"],
  }).trim();
}

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&#x27;": "'",
  "&nbsp;": " ",
};

function decodeEntities(s: string): string {
  return s.replace(/&(amp|lt|gt|quot|nbsp|#39|#x27);/g, (m) => ENTITIES[m] ?? m);
}

/**
 * Flatten sanitised HTML to plain text for search and for Excel/text export.
 * List items become "- " lines (numbered for <ol>); block elements become line breaks.
 */
export function htmlToPlainText(html: string): string {
  // TipTap wraps list item content in <p>; unwrap so items sit on consecutive lines
  let out = html.replace(/<li>\s*<p>/g, "<li>").replace(/<\/p>\s*<\/li>/g, "</li>");
  // numbered lists: number each <li> inside <ol>
  out = out.replace(/<ol>([\s\S]*?)<\/ol>/g, (_m, inner: string) => {
    let n = 0;
    return "\n" + inner.replace(/<li>/g, () => `\n${++n}. `) + "\n";
  });
  out = out
    .replace(/<li>/g, "\n- ")
    .replace(/<br\s*\/?>/g, "\n")
    .replace(/<\/(p|h3|blockquote|ul|ol)>/g, "\n")
    .replace(/<blockquote>/g, "\n> ")
    .replace(/<[^>]+>/g, "");
  out = decodeEntities(out);
  return out
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\n+/, "")
    .trim();
}

const URL_PATTERNS = [
  /\b(?:https?|ftp):\/\//i,
  /\bwww\./i,
  /\b[a-z0-9-]{2,}\.(?:com|net|org|in|io|xyz|info|ru|cn|ly|co|me|app|site|online|top|link|biz|tk|shop|club|live|click|gg|tv|us|uk)\b/i,
  /\bt\.me\//i,
  /\bwa\.me\//i,
];

export function containsUrl(text: string): boolean {
  return URL_PATTERNS.some((re) => re.test(text));
}

export type BodyValidation =
  | { ok: true; html: string; text: string }
  | { ok: false; error: string };

export function validateBody(raw: unknown): BodyValidation {
  if (typeof raw !== "string") return { ok: false, error: "Please write your prayer request." };
  if (raw.length > 20_000) return { ok: false, error: "That request is too long." };
  const html = sanitizeHtml(raw);
  const text = htmlToPlainText(html);
  if (!text) return { ok: false, error: "Please write your prayer request." };
  if (text.length > MAX_BODY_CHARS)
    return { ok: false, error: `Please keep it under ${MAX_BODY_CHARS} characters.` };
  if (containsUrl(text) || containsUrl(raw))
    return { ok: false, error: "Links aren't allowed in prayer requests. Please remove them." };
  return { ok: true, html, text };
}

export function validateName(raw: unknown): { ok: true; name: string } | { ok: false; error: string } {
  const name = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
  if (!name) return { ok: false, error: "Please type your name, or choose to post anonymously." };
  if (name.length > MAX_NAME_CHARS) return { ok: false, error: "That name is too long." };
  if (containsUrl(name) || /[<>]/.test(name)) return { ok: false, error: "That name isn't allowed." };
  return { ok: true, name };
}
