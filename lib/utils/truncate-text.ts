/** Truncate for one-line or two-line card subtitles; adds ellipsis when shortened. */
export function truncateText(text: string, maxChars: number): string {
  const t = text.trim()
  if (t.length <= maxChars) return t
  return `${t.slice(0, maxChars).trimEnd()}…`
}
