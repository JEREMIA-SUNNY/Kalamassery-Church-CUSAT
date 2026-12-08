/** Plain request text for compact one-block views: one line per paragraph / list item, no blank lines. */
export function compactLines(text: string): string {
  return text.replace(/\n{2,}/g, "\n");
}
