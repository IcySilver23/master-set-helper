export function pct(owned: number, total: number): number {
  if (!total) return 0;
  return Math.round((owned / total) * 100);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return count === 1 ? one : many;
}

export function shortDate(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function year(iso: string): string {
  return iso.slice(0, 4);
}

export function num(value: number): string {
  return value.toLocaleString("en-US");
}

/** Drop broken surrogate halves so text is always valid UTF-8. */
export function cleanText(text: string): string {
  return Array.from(text)
    .filter((ch) => {
      const code = ch.codePointAt(0) ?? 0;
      return code < 0xd800 || code > 0xdfff;
    })
    .join("");
}

/** Keep at most max Unicode characters without splitting an emoji. */
export function clip(text: string, max: number): string {
  const clean = cleanText(text);
  const chars = Array.from(clean);
  return chars.length <= max ? clean : chars.slice(0, max).join("");
}

function firstGrapheme(part: string): string {
  const text = part.trim();
  if (!text) return "";
  try {
    const Segmenter = (Intl as unknown as { Segmenter?: new (locale?: string, opts?: { granularity: string }) => { segment: (input: string) => Iterable<{ segment: string }> } }).Segmenter;
    if (Segmenter) {
      const iterator = new Segmenter(undefined, { granularity: "grapheme" }).segment(text)[Symbol.iterator]();
      const first = iterator.next();
      if (!first.done) return first.value.segment.toUpperCase();
    }
  } catch {
    /* use the code point fallback below */
  }
  return (Array.from(cleanText(text))[0] ?? "").toUpperCase();
}

export function initials(name: string): string {
  return cleanText(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(firstGrapheme)
    .join("");
}

export function download(name: string, text: string, type = "text/plain"): void {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}
