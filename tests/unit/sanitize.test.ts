import { describe, expect, it } from "vitest";
import { containsUrl, htmlToPlainText, sanitizeHtml, validateBody, validateName } from "@/lib/sanitize";

describe("sanitizeHtml (stored XSS defence)", () => {
  it("removes script tags and event handlers", () => {
    const out = sanitizeHtml(`<p onclick="alert(1)">hi<script>alert(1)</script></p><img src=x onerror=alert(1)>`);
    expect(out).toBe("<p>hi</p>");
  });

  it("strips every attribute, including style, class, href and src", () => {
    const out = sanitizeHtml(`<p style="color:red" class="x">a</p><strong data-x="1">b</strong>`);
    expect(out).toBe("<p>a</p><strong>b</strong>");
  });

  it("drops links but keeps their text", () => {
    expect(sanitizeHtml(`<a href="javascript:alert(1)">click</a>`)).toBe("click");
  });

  it("keeps the allowlisted formatting tags", () => {
    const html = "<h3>T</h3><p><strong>b</strong><em>i</em><u>u</u><s>s</s></p><ul><li>x</li></ul><ol><li>y</li></ol><blockquote><p>q</p></blockquote>";
    expect(sanitizeHtml(html)).toBe(html);
  });

  it("removes disallowed structural tags like h1, iframe, svg, table", () => {
    const out = sanitizeHtml(`<h1>a</h1><iframe src="x"></iframe><svg><script>1</script></svg><table><tr><td>c</td></tr></table>`);
    expect(out).not.toMatch(/<(h1|iframe|svg|table|td|script)/);
  });
});

describe("htmlToPlainText", () => {
  it("flattens lists to bullets and numbers and keeps line breaks", () => {
    const text = htmlToPlainText("<p>Please pray</p><ul><li><p>one</p></li><li><p>two</p></li></ul><ol><li>first</li><li>second</li></ol>");
    expect(text).toBe("Please pray\n\n• one\n• two\n\n1. first\n2. second");
  });

  it("decodes entities", () => {
    expect(htmlToPlainText("<p>Tom &amp; Jerry &lt;3</p>")).toBe("Tom & Jerry <3");
  });
});

describe("content rules", () => {
  it.each(["see https://spam.example", "go to www.casino.biz", "buy at cheap-pills.com now", "join t.me/abc"])("detects URL in %s", (t) => {
    expect(containsUrl(t)).toBe(true);
  });

  it.each(["Please pray for Mr. Thomas", "exam at 9.30 tomorrow", "Dr.Mathew said"])("does not flag normal text: %s", (t) => {
    expect(containsUrl(t)).toBe(false);
  });

  it("rejects bodies with links", () => {
    const r = validateBody("<p>visit https://x.io</p>");
    expect(r.ok).toBe(false);
  });

  it("rejects empty bodies", () => {
    expect(validateBody("<p>   </p>").ok).toBe(false);
    expect(validateBody(undefined).ok).toBe(false);
  });

  it("enforces the 500 character cap", () => {
    expect(validateBody(`<p>${"a".repeat(500)}</p>`).ok).toBe(true);
    expect(validateBody(`<p>${"a".repeat(501)}</p>`).ok).toBe(false);
  });

  it("returns sanitised html and plain text", () => {
    const r = validateBody(`<p><strong>Healing</strong> for my mother</p><script>x</script>`);
    expect(r).toEqual({ ok: true, html: "<p><strong>Healing</strong> for my mother</p>", text: "Healing for my mother" });
  });

  it("validates names", () => {
    expect(validateName("  Mary  ")).toEqual({ ok: true, name: "Mary" });
    expect(validateName("").ok).toBe(false);
    expect(validateName("<b>x</b>").ok).toBe(false);
    expect(validateName("a".repeat(61)).ok).toBe(false);
  });
});
