// Citas y bibliografía: detección y consistencia (APA y numéricas). Nunca completa datos faltantes.

export interface Citation { text: string; authors: string[]; year: string; start: number; key: string }
export interface Reference { raw: string; authors: string[]; year: string | null; title: string | null; source: string | null; doi: string | null; url: string | null; missing: string[]; key: string; index: number }

const SURNAME = "[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ'’-]+(?:\\s(?:de|del|de la|van|von|da|dos)\\s[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ'’-]+)?";
const YEAR = '(?:1[89]\\d{2}|20\\d{2})[a-z]?|s\\.\\s?f\\.|en prensa';

export function norm(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
}

function keyOf(authors: string[], year: string) {
  return `${norm(authors[0] || '')}|${year.replace(/\s/g, '').toLowerCase()}`;
}

function parseAuthorsInCite(s: string): string[] {
  const clean = s.replace(/\bet al\.?/g, '').replace(/\s+y\s+|\s*&\s*|\s+and\s+/g, ',');
  return clean.split(',').map((x) => x.trim()).filter((x) => /^[A-ZÁÉÍÓÚÑ]/.test(x));
}

export function findCitations(text: string): Citation[] {
  const out: Citation[] = [];
  const body = splitBodyAndBibliography(text).body;
  // Parentéticas: (Autor, 2020; Otro y Otra, 2019a)
  const paren = /\(([^()]{3,250}?)\)/g;
  let m: RegExpExecArray | null;
  while ((m = paren.exec(body))) {
    const inner = m[1];
    for (const part of inner.split(';')) {
      const pm = new RegExp(`(${SURNAME}(?:(?:,\\s|\\s(?:y|&)\\s)${SURNAME})*(?:\\set al\\.?)?),?\\s(${YEAR})`).exec(part.trim());
      if (pm) {
        const authors = parseAuthorsInCite(pm[1]);
        out.push({ text: part.trim(), authors, year: pm[2], start: m.index, key: keyOf(authors, pm[2]) });
      }
    }
  }
  // Narrativas: Autor (2020), Autor y Otro (2019), Autor et al. (2018)
  const narrative = new RegExp(`(${SURNAME}(?:\\s(?:y|&)\\s${SURNAME})?(?:\\set al\\.?)?)\\s\\((${YEAR})(?:,\\s?p+\\.\\s?\\d+(?:-\\d+)?)?\\)`, 'g');
  while ((m = narrative.exec(body))) {
    const authors = parseAuthorsInCite(m[1]);
    if (/^(En|La|El|Los|Las|Según|Como|Por|Para|Tabla|Figura)$/.test(authors[0])) {
      authors.shift();
      if (!authors.length) continue;
    }
    out.push({ text: m[0], authors, year: m[2], start: m.index, key: keyOf(authors, m[2]) });
  }
  return out;
}

export function findNumericCitations(text: string) {
  const body = splitBodyAndBibliography(text).body;
  const nums = new Set<number>();
  for (const m of body.matchAll(/\[(\d+(?:\s?[-–,]\s?\d+)*)\]/g)) {
    for (const part of m[1].split(',')) {
      const [a, b] = part.split(/[-–]/).map((x) => parseInt(x, 10));
      if (b) for (let i = a; i <= b; i++) nums.add(i);
      else nums.add(a);
    }
  }
  return [...nums].sort((a, b) => a - b);
}

const BIB_HEADING = /^\s*(?:#{1,6}\s*)?(?:\d+[.)]?\s*)?(referencias(?: bibliográficas)?|bibliografía|literatura citada|obras citadas|references)\s*:?\s*$/im;

export function splitBodyAndBibliography(text: string) {
  const m = BIB_HEADING.exec(text);
  if (!m) return { body: text, bibliography: '', found: false };
  return { body: text.slice(0, m.index), bibliography: text.slice(m.index + m[0].length), found: true };
}

export function parseReference(raw: string, index: number): Reference {
  const line = raw.replace(/^\s*(?:[-*•]|\[\d+\]|\d+[.)])\s*/, '').trim();
  const yearM = /\((\d{4}[a-z]?|s\.\s?f\.|en prensa)(?:,[^)]*)?\)/i.exec(line) || /\b(1[89]\d{2}|20\d{2})[a-z]?\b/.exec(line);
  const year = yearM ? yearM[1] : null;
  const authorPart = yearM ? line.slice(0, yearM.index) : line.split('.')[0];
  const authors = [...authorPart.matchAll(new RegExp(`(${SURNAME}),\\s?(?:[A-ZÁÉÍÓÚÑ]\\.\\s?)+`, 'g'))].map((x) => x[1]);
  if (!authors.length) {
    const first = /^([A-ZÁÉÍÓÚÑ][^,.(]+)/.exec(authorPart.trim());
    if (first) authors.push(first[1].trim());
  }
  const after = yearM ? line.slice(yearM.index + yearM[0].length).replace(/^[.\s]+/, '') : '';
  const titleEnd = after.search(/\.\s/);
  const title = after ? (titleEnd > 0 ? after.slice(0, titleEnd) : after).trim() || null : null;
  const rest = titleEnd > 0 ? after.slice(titleEnd + 1).trim() : '';
  const doi = /(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s?)(10\.\d{4,9}\/\S+)/i.exec(line)?.[1]?.replace(/[.,]$/, '') || (/\b(10\.\d{4,9}\/\S+)/.exec(line)?.[1]?.replace(/[.,]$/, '') ?? null);
  const url = /(https?:\/\/\S+)/.exec(line)?.[1]?.replace(/[.,]$/, '') || null;
  const source = rest ? rest.replace(/https?:\/\/\S+/, '').replace(/\s+$/, '').replace(/\.$/, '') || null : null;
  const missing: string[] = [];
  if (!authors.length) missing.push('autor');
  if (!year) missing.push('año');
  if (!title) missing.push('título');
  if (!source) missing.push('fuente (revista, editorial o sitio)');
  const looksArticle = /\b\d+\s?\(\d+\)|vol\.|revista|journal/i.test(line);
  if (looksArticle && !doi) missing.push('DOI (si existe)');
  if (looksArticle && !/\d+\s?[-–]\s?\d+|e\d+/.test(line)) missing.push('páginas o número de artículo');
  return { raw: line, authors, year, title, source, doi, url, missing, key: keyOf(authors, year || ''), index };
}

export function parseBibliography(bib: string): Reference[] {
  const lines = bib.split(/\n+/).map((l) => l.trim()).filter((l) => l.length > 15 && !/^#/.test(l));
  return lines.map(parseReference);
}

export interface RefReport {
  citations: Citation[];
  references: Reference[];
  citedNotInBib: Citation[];
  bibNotCited: Reference[];
  incomplete: Reference[];
  numeric: { cited: number[]; missing: number[]; uncited: number[] } | null;
  bibFound: boolean;
}

function sameWork(c: Citation, r: Reference) {
  if (!r.year) return false;
  const cy = c.year.replace(/\s/g, '').toLowerCase();
  const ry = r.year.replace(/\s/g, '').toLowerCase();
  if (cy !== ry && cy.replace(/[a-z]$/, '') !== ry.replace(/[a-z]$/, '')) return false;
  const ca = norm(c.authors[0] || '');
  return r.authors.some((a) => norm(a) === ca || norm(a).endsWith(ca) || ca.endsWith(norm(a)));
}

export function referenceReport(text: string): RefReport {
  const { bibliography, found } = splitBodyAndBibliography(text);
  const citations = findCitations(text);
  const references = parseBibliography(bibliography);
  const uniqueCites = [...new Map(citations.map((c) => [c.key, c])).values()];
  const citedNotInBib = found ? uniqueCites.filter((c) => !references.some((r) => sameWork(c, r))) : [];
  const bibNotCited = references.filter((r) => !citations.some((c) => sameWork(c, r)) && !/^\[\d+\]/.test(r.raw));
  const incomplete = references.filter((r) => r.missing.length > 0);
  const nums = findNumericCitations(text);
  let numeric: RefReport['numeric'] = null;
  if (nums.length) {
    const count = references.length;
    numeric = { cited: nums, missing: nums.filter((n) => n > count), uncited: Array.from({ length: count }, (_, i) => i + 1).filter((n) => !nums.includes(n)) };
  }
  return { citations, references, citedNotInBib, bibNotCited: numeric ? [] : bibNotCited, incomplete, numeric, bibFound: found };
}

/** Propuesta APA 7 con datos presentes solamente. Marca [falta: ...] cuando no hay dato. */
export function toAPA(r: Reference): string {
  const authorList = r.raw.match(new RegExp(`${SURNAME},\\s?(?:[A-ZÁÉÍÓÚÑ]\\.\\s?)+`, 'g'));
  let authors = authorList ? authorList.map((a) => a.trim().replace(/\s+$/, '')) : r.authors;
  let authorsStr = '[falta: autor]';
  if (authors.length === 1) authorsStr = authors[0];
  else if (authors.length === 2) authorsStr = `${authors[0]}, & ${authors[1]}`;
  else if (authors.length > 2) {
    if (authors.length > 20) authors = [...authors.slice(0, 19), '…', authors[authors.length - 1]];
    authorsStr = `${authors.slice(0, -1).join(', ')}, & ${authors[authors.length - 1]}`;
  }
  authorsStr = authorsStr.replace(/\.?$/, '.');
  const year = r.year ? `(${r.year}).` : '(s. f.). [verificar año]';
  const title = r.title ? `${r.title.replace(/\.$/, '')}.` : '[falta: título].';
  let source = '[falta: fuente].';
  if (r.source) {
    const src = r.source.replace(/\.$/, '');
    const j = /^(.*?),\s*(\d+)\s*(\(\d+[^)]*\))?,?\s*(.*)$/.exec(src);
    source = j ? `*${j[1]}*, *${j[2]}*${j[3] || ''}${j[4] ? `, ${j[4]}` : ''}.` : `*${src}*.`;
  }
  const doi = r.doi ? ` https://doi.org/${r.doi}` : r.url ? ` ${r.url}` : '';
  return `${authorsStr} ${year} ${title} ${source}${doi}`.replace(/\.\./g, '.');
}
