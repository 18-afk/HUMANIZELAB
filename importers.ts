// Importación de documentos en el navegador (el archivo no sale del equipo del usuario).
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export const MAX_FILE_MB = 15;

export async function importFile(file: File): Promise<{ text: string; warnings: string[] }> {
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error(`El archivo supera ${MAX_FILE_MB} MB.`);
  const name = file.name.toLowerCase();
  if (name.endsWith('.txt') || name.endsWith('.md') || file.type === 'text/plain') {
    return { text: (await file.text()).replace(/\r\n/g, '\n'), warnings: [] };
  }
  if (name.endsWith('.docx')) return importDocx(file);
  if (name.endsWith('.pdf')) return importPdf(file);
  if (name.endsWith('.doc')) throw new Error('El formato .doc antiguo no es compatible. Guárdalo como .docx desde Word.');
  throw new Error('Formato no compatible. Usa PDF, DOCX o TXT.');
}

async function importDocx(file: File) {
  const mammoth = await import('mammoth/mammoth.browser.js');
  const result = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  const doc = new DOMParser().parseFromString(result.value, 'text/html');
  const text = htmlToMarkup(doc.body);
  const warnings = result.messages.filter((m: { type: string }) => m.type === 'warning').length
    ? ['Algunos estilos de Word no se pudieron interpretar (imágenes, cuadros de texto o notas al pie).']
    : [];
  return { text, warnings };
}

function inline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent || '').replace(/\s+/g, ' ');
  if (!(node instanceof HTMLElement)) return '';
  const inner = [...node.childNodes].map(inline).join('');
  const tag = node.tagName.toLowerCase();
  if (!inner.trim()) return inner;
  if (tag === 'strong' || tag === 'b') return `**${inner.trim()}**`;
  if (tag === 'em' || tag === 'i') return `*${inner.trim()}*`;
  if (tag === 'br') return ' ';
  if (tag === 'sup') return `^${inner}`;
  return inner;
}

function htmlToMarkup(root: HTMLElement): string {
  const out: string[] = [];
  const walk = (el: Element) => {
    for (const child of [...el.children]) {
      const tag = child.tagName.toLowerCase();
      if (/^h[1-6]$/.test(tag)) out.push(`${'#'.repeat(Number(tag[1]))} ${inline(child).replace(/\*\*/g, '').trim()}`);
      else if (tag === 'p') { const t = inline(child).trim(); if (t) out.push(t); }
      else if (tag === 'ol' || tag === 'ul') {
        [...child.children].forEach((li, i) => out.push(`${tag === 'ol' ? `${i + 1}.` : '-'} ${inline(li).trim()}`));
      } else if (tag === 'table') {
        const rows = [...child.querySelectorAll('tr')].map((tr) => `| ${[...tr.children].map((td) => inline(td).trim().replace(/\|/g, '/')).join(' | ')} |`);
        if (rows.length) out.push(rows.join('\n'));
      } else walk(child);
    }
  };
  walk(root);
  return out.join('\n\n');
}

const SECTION_LINE = /^(?:(?:\d+(?:\.\d+)*|[IVX]+)[.)]?\s+)?(resumen|abstract|introducci[oó]n|planteamiento del problema|justificaci[oó]n|hip[oó]tesis|objetivos?(?: general| espec[ií]ficos)?|marco te[oó]rico|antecedentes|metodolog[ií]a|materiales y m[eé]todos|resultados|discusi[oó]n|resultados y discusi[oó]n|conclusi[oó]n(?:es)?|referencias(?: bibliogr[aá]ficas)?|bibliograf[ií]a|anexos?)\s*:?$/i;

async function importPdf(file: File) {
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const warnings: string[] = [];
  const lines: { text: string; size: number; gap: number }[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    let lastY: number | null = null;
    let cur = '';
    let curSize = 0;
    let gap = 0;
    for (const item of content.items as { str: string; transform: number[]; hasEOL?: boolean; height: number }[]) {
      const y = item.transform[5];
      const size = Math.abs(item.transform[3]) || item.height;
      if (lastY !== null && Math.abs(y - lastY) > size * 0.5) {
        if (cur.trim()) lines.push({ text: cur.trim(), size: curSize, gap });
        gap = Math.abs(lastY - y);
        cur = '';
      }
      cur += item.str;
      curSize = Math.max(curSize, size);
      lastY = y;
      if (item.hasEOL) {
        if (cur.trim()) lines.push({ text: cur.trim(), size: curSize, gap });
        cur = '';
        curSize = 0;
      }
    }
    if (cur.trim()) lines.push({ text: cur.trim(), size: curSize, gap: 999 });
  }
  if (!lines.length) {
    warnings.push('El PDF no contiene texto seleccionable (puede ser un escaneo). Se necesita OCR externo.');
    return { text: '', warnings };
  }
  const sizes = lines.map((l) => l.size).sort((a, b) => a - b);
  const body = sizes[Math.floor(sizes.length / 2)] || 10;
  const gaps = lines.map((l) => l.gap).filter((g) => g > 0 && g < 100).sort((a, b) => a - b);
  const lineGap = gaps[Math.floor(gaps.length / 2)] || body * 1.2;
  const out: string[] = [];
  let para = '';
  const flush = () => { if (para.trim()) out.push(para.trim()); para = ''; };
  for (const l of lines) {
    if (/^\d{1,3}$/.test(l.text)) continue; // números de página
    const isHeading = (l.size > body * 1.15 && l.text.length < 120) || SECTION_LINE.test(l.text);
    if (isHeading) { flush(); out.push(`${l.size > body * 1.5 ? '#' : '##'} ${l.text}`); continue; }
    if (l.gap > lineGap * 1.45 || /^(\d+[.)]|[-•])\s/.test(l.text)) flush();
    para = para.endsWith('-') ? para.slice(0, -1) + l.text : para ? `${para} ${l.text}` : l.text;
  }
  flush();
  warnings.push('En PDF, la estructura (tablas, negritas) se reconstruye de forma aproximada. Revisa el resultado.');
  return { text: out.join('\n\n'), warnings };
}
