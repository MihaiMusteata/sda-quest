// Restricted Markdown used in level texts and hints: **bold**, `code`, paragraphs.
// Returns tokens; the web renders them as React elements (never as raw HTML).

export type Inline = { t: 'text' | 'b' | 'code'; v: string };

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  const re = /`([^`]+)`|\*\*([^*]+)\*\*/g;
  let last = 0;
  for (const m of src.matchAll(re)) {
    if (m.index > last) out.push({ t: 'text', v: src.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ t: 'code', v: m[1] });
    else out.push({ t: 'b', v: m[2]! });
    last = m.index + m[0].length;
  }
  if (last < src.length) out.push({ t: 'text', v: src.slice(last) });
  return out;
}

export function parseBlocks(src: string): Inline[][] {
  return src
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => parseInline(p.replace(/\s*\n\s*/g, ' ')));
}

/** Plain text (for aria labels, the mascot bubble fallback, CSV). */
export const toPlain = (src: string) => src.replace(/\*\*|`/g, '');
