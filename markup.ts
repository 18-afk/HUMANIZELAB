// Formato interno ligero (tipo Markdown) que conserva títulos, negritas, cursivas, listas y tablas.
export interface Run { text: string; bold?: boolean; italic?: boolean }
export type Block =
  | { type: 'heading'; level: number; runs: Run[] }
  | { type: 'paragraph'; runs: Run[] }
  | { type: 'list'; ordered: boolean; marker: string; runs: Run[] }
  | { type: 'table'; rows: Run[][][] };

export function parseInline(text: string): Run[] {
  const runs: Run[] = [];
  const re = /(\*\*\*([^*]+)\*\*\*|\*\*([^*]+)\*\*|\*([^*\s][^*]*?)\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) runs.push({ text: text.slice(last, m.index) });
    if (m[2]) runs.push({ text: m[2], bold: true, italic: true });
    else if (m[3]) runs.push({ text: m[3], bold: true });
    else runs.push({ text: m[4], italic: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) runs.push({ text: text.slice(last) });
  return runs.length ? runs : [{ text: '' }];
}

export function parseBlocks(text: string): Block[] {
  const lines = text.replace(/\r/g, '').split('\n');
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ type: 'paragraph', runs: parseInline(para.join(' ')) });
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    if (!t) { flush(); continue; }
    const h = /^(#{1,6})\s+(.*)$/.exec(t);
    if (h) { flush(); blocks.push({ type: 'heading', level: h[1].length, runs: parseInline(h[2]) }); continue; }
    if (t.startsWith('|')) {
      flush();
      const rows: Run[][][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const row = lines[i].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        if (!row.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(row.map(parseInline));
        i++;
      }
      i--;
      blocks.push({ type: 'table', rows });
      continue;
    }
    const li = /^(\d+[.)]|[-*•])\s+(.*)$/.exec(t);
    if (li) { flush(); blocks.push({ type: 'list', ordered: /\d/.test(li[1]), marker: li[1], runs: parseInline(li[2]) }); continue; }
    para.push(t);
  }
  flush();
  return blocks;
}

export const plainRuns = (runs: Run[]) => runs.map((r) => r.text).join('');

export function toPlainText(text: string) {
  return parseBlocks(text)
    .map((b) => {
      if (b.type === 'table') return b.rows.map((r) => r.map(plainRuns).join('\t')).join('\n');
      if (b.type === 'list') return `${b.ordered ? b.marker : '•'} ${plainRuns(b.runs)}`;
      if (b.type === 'heading') return plainRuns(b.runs).toUpperCase() === plainRuns(b.runs) ? plainRuns(b.runs) : plainRuns(b.runs);
      return plainRuns(b.runs);
    })
    .join('\n\n');
}
