// Exportación a DOCX, PDF y TXT conservando títulos, negritas, cursivas, listas y tablas.
import { parseBlocks, toPlainText, type Run } from './markup';

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export type ExportFormat = 'docx' | 'pdf' | 'txt';

export async function exportText(text: string, format: ExportFormat, baseName = 'humanize-lab') {
  const name = `${baseName.replace(/[^\w\-áéíóúñ ]/gi, '').trim() || 'documento'}.${format}`;
  if (format === 'txt') return download(new Blob([toPlainText(text)], { type: 'text/plain;charset=utf-8' }), name);
  if (format === 'docx') return download(await toDocx(text), name);
  return download(await toPdf(text), name);
}

async function toDocx(text: string): Promise<Blob> {
  const d = await import('docx');
  const runs = (rs: Run[], extra: { bold?: boolean } = {}) =>
    rs.map((r) => new d.TextRun({ text: r.text, bold: r.bold || extra.bold, italics: r.italic }));
  const HL = [d.HeadingLevel.HEADING_1, d.HeadingLevel.HEADING_2, d.HeadingLevel.HEADING_3, d.HeadingLevel.HEADING_4, d.HeadingLevel.HEADING_5, d.HeadingLevel.HEADING_6];
  const children: (InstanceType<typeof d.Paragraph> | InstanceType<typeof d.Table>)[] = [];
  for (const b of parseBlocks(text)) {
    if (b.type === 'heading') children.push(new d.Paragraph({ heading: HL[b.level - 1], children: runs(b.runs), spacing: { before: 240, after: 120 } }));
    else if (b.type === 'paragraph') children.push(new d.Paragraph({ children: runs(b.runs), spacing: { after: 160, line: 360 }, alignment: d.AlignmentType.JUSTIFIED }));
    else if (b.type === 'list')
      children.push(new d.Paragraph({ children: [new d.TextRun({ text: `${b.ordered ? b.marker : '•'}\t` }), ...runs(b.runs)], indent: { left: 567, hanging: 340 }, spacing: { after: 80 } }));
    else if (b.type === 'table') {
      const cols = Math.max(...b.rows.map((r) => r.length));
      children.push(
        new d.Table({
          width: { size: 100, type: d.WidthType.PERCENTAGE },
          rows: b.rows.map((row, ri) =>
            new d.TableRow({
              tableHeader: ri === 0,
              children: Array.from({ length: cols }, (_, ci) =>
                new d.TableCell({ children: [new d.Paragraph({ children: runs(row[ci] || [{ text: '' }], { bold: ri === 0 }) })] }),
              ),
            }),
          ),
        }),
      );
      children.push(new d.Paragraph({ text: '' }));
    }
  }
  const doc = new d.Document({
    creator: 'HUMANIZE LAB',
    styles: { default: { document: { run: { font: 'Times New Roman', size: 24 } } } },
    sections: [{ properties: { page: { margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } }, children }],
  });
  return d.Packer.toBlob(doc);
}

async function toPdf(text: string): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = pdf.internal.pageSize.getWidth();
  const H = pdf.internal.pageSize.getHeight();
  const M = 64;
  const maxW = W - M * 2;
  let y = M;
  const style = (r: Run) => (r.bold && r.italic ? 'bolditalic' : r.bold ? 'bold' : r.italic ? 'italic' : 'normal');
  const clean = (s: string) => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 8320)).replace(/μ/g, 'µ');
  const ensure = (h: number) => { if (y + h > H - M) { pdf.addPage(); y = M; } };

  /** Dibuja runs con ajuste de línea mezclando estilos. */
  const flow = (runs: Run[], size: number, x0: number, width: number, lh: number, draw = true, extraBold = false) => {
    pdf.setFontSize(size);
    const tokens: { t: string; s: string }[] = [];
    for (const r of runs) for (const part of clean(r.text).split(/(\s+)/)) if (part) tokens.push({ t: part, s: extraBold ? (r.italic ? 'bolditalic' : 'bold') : style(r) });
    let x = x0;
    let lines = 1;
    for (const tk of tokens) {
      pdf.setFont('helvetica', tk.s);
      const w = pdf.getTextWidth(tk.t);
      if (/^\s+$/.test(tk.t)) { if (x > x0) x += w; continue; }
      if (x + w > x0 + width && x > x0) {
        lines++;
        if (draw) { y += lh; ensure(lh); }
        x = x0;
      }
      if (draw) pdf.text(tk.t, x, y);
      x += w;
    }
    return lines;
  };

  for (const b of parseBlocks(text)) {
    if (b.type === 'heading') {
      const size = [18, 15, 13, 12, 12, 12][b.level - 1];
      y += 8;
      ensure(size * 2);
      flow(b.runs, size, M, maxW, size * 1.3, true, true);
      y += size * 1.1;
    } else if (b.type === 'paragraph') {
      ensure(16);
      flow(b.runs, 11, M, maxW, 16);
      y += 24;
    } else if (b.type === 'list') {
      ensure(16);
      pdf.setFont('helvetica', 'normal').setFontSize(11);
      pdf.text(b.ordered ? b.marker : '•', M + 6, y);
      flow(b.runs, 11, M + 26, maxW - 26, 16);
      y += 20;
    } else if (b.type === 'table') {
      const cols = Math.max(...b.rows.map((r) => r.length));
      const cw = maxW / cols;
      for (const [ri, row] of b.rows.entries()) {
        const heights = Array.from({ length: cols }, (_, ci) => flow(row[ci] || [{ text: '' }], 9.5, 0, cw - 10, 13, false));
        const rh = Math.max(...heights) * 13 + 10;
        ensure(rh);
        const top = y - 11;
        for (let ci = 0; ci < cols; ci++) {
          if (ri === 0) { pdf.setFillColor(235, 240, 250); pdf.rect(M + ci * cw, top, cw, rh, 'F'); }
          pdf.setDrawColor(170, 178, 195).rect(M + ci * cw, top, cw, rh);
          const saveY = y;
          y = top + 15;
          flow(row[ci] || [{ text: '' }], 9.5, M + ci * cw + 5, cw - 10, 13, true, ri === 0);
          y = saveY;
        }
        y = top + rh + 11;
      }
      y += 12;
    }
  }
  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    pdf.setPage(i);
    pdf.setFont('helvetica', 'normal').setFontSize(8).setTextColor(140);
    pdf.text(`${i} / ${pages}`, W / 2, H - 30, { align: 'center' });
    pdf.setTextColor(0);
  }
  return pdf.output('blob');
}
