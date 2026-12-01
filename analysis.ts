// Diagnóstico local (reglas deterministas). No usa IA ni estima autoría.
import {
  CONNECTORS, GENERIC_EXPRESSIONS, STOPWORDS, findPhrase, splitParagraphs, splitSentences, stem, words,
} from './text';

export type Severity = 'alta' | 'media' | 'baja';
export interface Issue {
  id: string;
  category: string;
  severity: Severity;
  start: number;
  end: number;
  excerpt: string;
  message: string;
  suggestion?: string;
  source: 'local' | 'ia';
}

let seq = 0;
const mk = (i: Omit<Issue, 'id' | 'source'>): Issue => ({ ...i, id: `l${++seq}`, source: 'local' });

export interface TextStats {
  words: number;
  sentences: number;
  paragraphs: number;
  avgSentence: number;
  longest: number;
  lexicalDiversity: number;
  readingMinutes: number;
}

export function stats(text: string): TextStats {
  const ws = words(text);
  const ss = splitSentences(text).filter((s) => words(s.text).length > 0);
  const lens = ss.map((s) => words(s.text).length);
  const uniq = new Set(ws.map((w) => w.word.toLowerCase()));
  return {
    words: ws.length,
    sentences: ss.length,
    paragraphs: splitParagraphs(text).length,
    avgSentence: lens.length ? Math.round((lens.reduce((a, b) => a + b, 0) / lens.length) * 10) / 10 : 0,
    longest: lens.length ? Math.max(...lens) : 0,
    lexicalDiversity: ws.length ? Math.round((uniq.size / ws.length) * 100) : 0,
    readingMinutes: Math.max(1, Math.round(ws.length / 200)),
  };
}

export function longSentences(text: string, limit = 40): Issue[] {
  return splitSentences(text)
    .map((s) => ({ s, n: words(s.text).length }))
    .filter(({ n }) => n > limit)
    .map(({ s, n }) =>
      mk({
        category: 'Frase extensa',
        severity: n > 60 ? 'alta' : 'media',
        start: s.start,
        end: s.end,
        excerpt: s.text,
        message: `Oración de ${n} palabras. Las oraciones muy largas dificultan la lectura.`,
        suggestion: 'Divide la oración en dos o tres ideas, o elimina incisos que no sean necesarios.',
      }),
    );
}

export function closeRepetitions(text: string, window = 25): { word: string; positions: number[]; length: number }[] {
  const ws = words(text).filter((w) => w.word.length > 3 && !STOPWORDS.has(w.word.toLowerCase()));
  const groups = new Map<string, { word: string; positions: number[]; length: number }>();
  for (let i = 0; i < ws.length; i++) {
    const st = stem(ws[i].word);
    for (let j = i + 1; j < Math.min(ws.length, i + window); j++) {
      if (stem(ws[j].word) === st) {
        const g = groups.get(st) || { word: ws[i].word.toLowerCase(), positions: [], length: 0 };
        for (const p of [ws[i], ws[j]]) if (!g.positions.includes(p.index)) g.positions.push(p.index);
        g.length = ws[i].word.length;
        groups.set(st, g);
      }
    }
  }
  return [...groups.values()].map((g) => ({ ...g, positions: g.positions.sort((a, b) => a - b) }));
}

export function wordFrequencies(text: string, top = 20) {
  const counts = new Map<string, { forms: Set<string>; count: number }>();
  for (const w of words(text)) {
    const lw = w.word.toLowerCase();
    if (lw.length <= 3 || STOPWORDS.has(lw)) continue;
    const st = stem(lw);
    const c = counts.get(st) || { forms: new Set<string>(), count: 0 };
    c.forms.add(lw);
    c.count++;
    counts.set(st, c);
  }
  return [...counts.entries()]
    .map(([s, c]) => ({ stem: s, forms: [...c.forms], count: c.count }))
    .filter((c) => c.count > 1)
    .sort((a, b) => b.count - a.count)
    .slice(0, top);
}

export function repeatedNgrams(text: string, n = 3, min = 2) {
  const ws = words(text);
  const map = new Map<string, { start: number; end: number }[]>();
  for (let i = 0; i + n <= ws.length; i++) {
    const gram = ws.slice(i, i + n).map((w) => w.word.toLowerCase());
    if (gram.every((g) => STOPWORDS.has(g))) continue;
    if (STOPWORDS.has(gram[0]) && STOPWORDS.has(gram[n - 1]) && gram.filter((g) => !STOPWORDS.has(g)).length < 1) continue;
    const key = gram.join(' ');
    const list = map.get(key) || [];
    list.push({ start: ws[i].index, end: ws[i + n - 1].index + ws[i + n - 1].word.length });
    map.set(key, list);
  }
  return [...map.entries()]
    .filter(([, p]) => p.length >= min)
    .map(([phrase, spans]) => ({ phrase, spans, count: spans.length }))
    .sort((a, b) => b.count - a.count);
}

export function repeatedStarts(text: string) {
  const map = new Map<string, { start: number; end: number; text: string }[]>();
  for (const s of splitSentences(text)) {
    const ws = words(s.text).slice(0, 2).map((w) => w.word.toLowerCase());
    if (ws.length < 2) continue;
    const key = ws.join(' ');
    const list = map.get(key) || [];
    list.push(s);
    map.set(key, list);
  }
  return [...map.entries()].filter(([, l]) => l.length >= 2).map(([start, sentences]) => ({ start, sentences }));
}

export function connectorUsage(text: string) {
  return CONNECTORS.map((c) => ({ connector: c, positions: findPhrase(text, c) }))
    .filter((c) => c.positions.length > 0)
    .sort((a, b) => b.positions.length - a.positions.length);
}

function connectorIssues(text: string): Issue[] {
  const out: Issue[] = [];
  for (const c of connectorUsage(text)) {
    const close = c.positions.some((p, k) => k > 0 && p - c.positions[k - 1] < 350);
    if (c.positions.length >= 3 || close || (c.positions.length >= 2 && c.connector.split(' ').length > 1)) {
      for (const p of c.positions.slice(1)) {
        out.push(mk({
          category: 'Conector repetido',
          severity: 'media',
          start: p,
          end: p + c.connector.length,
          excerpt: text.slice(p, p + c.connector.length),
          message: `"${c.connector}" aparece ${c.positions.length} veces.`,
          suggestion: 'Varía el conector o elimínalo si la relación entre ideas ya es evidente.',
        }));
      }
    }
  }
  // Oraciones que empiezan con conector en cadena
  const ss = splitSentences(text);
  let streak = 0;
  for (const s of ss) {
    const low = s.text.toLowerCase();
    const starts = CONNECTORS.some((c) => low.startsWith(c + ',') || low.startsWith(c + ' '));
    streak = starts ? streak + 1 : 0;
    if (streak >= 3) {
      out.push(mk({
        category: 'Conectores en cadena', severity: 'baja', start: s.start, end: s.start + Math.min(40, (/^[^,]+/.exec(s.text)?.[0] || s.text).length), excerpt: (/^[^,]+/.exec(s.text)?.[0] || s.text).slice(0, 40),
        message: 'Varias oraciones seguidas comienzan con un conector; puede sonar mecánico.',
        suggestion: 'Integra algunas transiciones dentro de la oración o elimina las que no sean necesarias.',
      }));
    }
  }
  return out;
}

function genericIssues(text: string): Issue[] {
  const out: Issue[] = [];
  for (const g of GENERIC_EXPRESSIONS) {
    for (const p of findPhrase(text, g)) {
      out.push(mk({
        category: 'Expresión genérica', severity: 'baja', start: p, end: p + g.length, excerpt: text.slice(p, p + g.length),
        message: `"${g}" aporta poca información o es una fórmula muy usada.`,
        suggestion: 'Sustitúyela por una formulación concreta o elimínala.',
      }));
    }
  }
  return out;
}

const VAGUE = ['diversos estudios', 'estudios han demostrado', 'han demostrado que', 'investigaciones han demostrado', 'algunos autores', 'muchos autores', 'diversos autores', 'varios estudios', 'algunos estudios', 'muchos estudios', 'se sabe que', 'se ha demostrado', 'está demostrado', 'es bien sabido', 'numerosas investigaciones', 'la literatura señala', 'según expertos', 'los expertos', 'las investigaciones demuestran', 'estudios recientes', 'diversas investigaciones', 'está comprobado', 'la mayoría de los'];
const CITATION_RE = /\([^()]*\b(1[89]\d{2}|20\d{2}|s\.\s?f\.)[a-z]?\b[^()]*\)|\[\d+(?:[-–,]\s?\d+)*\]/;

function citationNeeded(text: string): Issue[] {
  const out: Issue[] = [];
  for (const s of splitSentences(text)) {
    const low = s.text.toLowerCase();
    const vague = VAGUE.find((v) => low.includes(v));
    const statistic = /\b\d+(?:[.,]\d+)?\s?%/.test(s.text) && /(població|personas|pacientes|casos|mundial|país|estudiantes|mujeres|hombres)/i.test(s.text);
    if ((vague || statistic) && !CITATION_RE.test(s.text)) {
      out.push(mk({
        category: 'Requiere respaldo', severity: 'alta', start: s.start, end: s.end, excerpt: s.text,
        message: vague ? `La afirmación ("${vague}") alude a fuentes que no se citan.` : 'Se presenta un dato estadístico sin cita.',
        suggestion: 'Agrega la cita correspondiente (Autor, año) o matiza la afirmación.',
      }));
    }
  }
  return out;
}

const AMBIGUOUS = ['cosas', 'algo', 'bastante', 'etcétera', 'etc.', 'entre otros', 'cierto', 'ciertos', 'ciertas', 'de alguna manera', 'de cierta forma', 'muy', 'mucho', 'un poco', 'aspectos', 'temas', 'tema'];
function ambiguity(text: string): Issue[] {
  const out: Issue[] = [];
  for (const a of AMBIGUOUS) {
    for (const p of findPhrase(text, a)) {
      out.push(mk({
        category: 'Posible ambigüedad', severity: 'baja', start: p, end: p + a.length, excerpt: text.slice(p, p + a.length),
        message: `"${a}" es impreciso en un texto académico.`,
        suggestion: 'Especifica a qué te refieres (cantidad, elemento o concepto concreto).',
      }));
    }
  }
  // "Esto/Esta/Este" al inicio sin sustantivo
  const re = /(?:^|[.!?]\s+)(Esto|Ello|Lo anterior)\s/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const p = m.index + m[0].indexOf(m[1]);
    out.push(mk({
      category: 'Referencia ambigua', severity: 'baja', start: p, end: p + m[1].length, excerpt: m[1],
      message: `"${m[1]}" puede no dejar claro a qué idea anterior se refiere.`,
      suggestion: 'Nombra explícitamente el elemento al que remites (p. ej., "Este resultado...").',
    }));
  }
  return out;
}

export function punctuationIssues(text: string): Issue[] {
  const out: Issue[] = [];
  const rules: { re: RegExp; cat: string; msg: string; sug: string; sev?: Severity }[] = [
    { re: /[ \t]{2,}/g, cat: 'Espacios', msg: 'Hay espacios dobles.', sug: 'Deja un solo espacio.' },
    { re: /\s+[,.;:](?!\d)/g, cat: 'Puntuación', msg: 'Espacio antes de un signo de puntuación.', sug: 'Elimina el espacio antes del signo.' },
    { re: /[,;:](?=[A-Za-zÁÉÍÓÚáéíóúñÑ])/g, cat: 'Puntuación', msg: 'Falta espacio después del signo.', sug: 'Agrega un espacio después de la coma, el punto y coma o los dos puntos.' },
    { re: /\.(?=[A-ZÁÉÍÓÚÑ][a-záéíóúñ])/g, cat: 'Puntuación', msg: 'Falta espacio después del punto.', sug: 'Agrega un espacio después del punto.' },
    { re: /,{2,}|\.{4,}|;{2,}/g, cat: 'Puntuación', msg: 'Signo de puntuación duplicado.', sug: 'Deja un solo signo.' },
    { re: /\b(\p{L}+)\s+\1\b/giu, cat: 'Palabra duplicada', msg: 'Palabra repetida de forma consecutiva.', sug: 'Elimina la repetición.', sev: 'media' },
    { re: /(?:^|[.!?]\s+)([a-záéíóúñ])/g, cat: 'Mayúsculas', msg: 'La oración comienza con minúscula.', sug: 'Escribe la primera letra con mayúscula.' },
    { re: /(?<![¿\w])[A-ZÁÉÍÓÚa-záéíóúñ][^.!?¿¡\n]{2,80}\?/g, cat: 'Signos de apertura', msg: 'Pregunta sin signo de apertura "¿".', sug: 'En español se usan signos de apertura y cierre: ¿...?', sev: 'media' },
    { re: /\b(sujeto|verbo)\b,\s/g, cat: 'Puntuación', msg: '', sug: '' },
  ];
  for (const r of rules) {
    if (!r.msg) continue;
    let m: RegExpExecArray | null;
    r.re.lastIndex = 0;
    while ((m = r.re.exec(text))) {
      let start = m.index;
      let excerpt = m[0];
      if (r.cat === 'Mayúsculas') { start = m.index + m[0].length - 1; excerpt = m[1]; }
      if (r.cat === 'Signos de apertura') {
        // comprobar si el ¿ está antes dentro de la misma oración
        const before = text.slice(Math.max(0, m.index - 200), m.index + m[0].length);
        const lastStop = Math.max(before.lastIndexOf('.'), before.lastIndexOf('?', before.length - 2), before.lastIndexOf('\n'));
        if (before.slice(lastStop + 1).includes('¿')) continue;
      }
      if (r.cat === 'Palabra duplicada' && /^(nos|la|lo)$/i.test(m[1])) continue;
      out.push(mk({ category: r.cat, severity: r.sev || 'baja', start, end: start + excerpt.length, excerpt, message: r.msg, suggestion: r.sug }));
      if (m[0].length === 0) r.re.lastIndex++;
    }
  }
  // Paréntesis y comillas desbalanceados por párrafo
  for (const p of splitParagraphs(text)) {
    const open = (p.text.match(/\(/g) || []).length;
    const close = (p.text.match(/\)/g) || []).length;
    if (open !== close) out.push(mk({ category: 'Paréntesis', severity: 'media', start: p.start, end: Math.min(p.end, p.start + 60), excerpt: p.text.slice(0, 60), message: `Paréntesis desbalanceados en el párrafo (${open} abiertos, ${close} cerrados).`, suggestion: 'Revisa que cada paréntesis tenga su cierre.' }));
    const q = (p.text.match(/"/g) || []).length;
    if (q % 2) out.push(mk({ category: 'Comillas', severity: 'baja', start: p.start, end: Math.min(p.end, p.start + 60), excerpt: p.text.slice(0, 60), message: 'Número impar de comillas en el párrafo.', suggestion: 'Verifica que todas las comillas estén cerradas.' }));
  }
  return out;
}

// Errores frecuentes del español académico (lista acotada, verificable)
const COMMON_ERRORS: [RegExp, string, string][] = [
  [/\ben base a\b/gi, 'con base en / basándose en', 'Locución desaconsejada por la RAE.'],
  [/\ba nivel de\b/gi, 'en / en cuanto a', '"A nivel de" solo es correcto con sentido de altura o jerarquía.'],
  [/\bhubieron\b/gi, 'hubo', '"Haber" impersonal no se usa en plural.'],
  [/\bhabían (\w+s)\b/gi, 'había', '"Haber" impersonal no se usa en plural (revisa si es impersonal).'],
  [/\bde acuerdo a\b/gi, 'de acuerdo con', 'Forma preferida: "de acuerdo con".'],
  [/\bdebe de\b/gi, 'debe (obligación)', '"Deber de" indica probabilidad; para obligación usa "deber".'],
  [/\bsin embargo\s+(?!,)/g, 'sin embargo,', 'Normalmente va seguido de coma.'],
  [/\bo sea\b/gi, 'es decir', 'Registro coloquial; en textos académicos se prefiere "es decir".'],
  [/\bmientras que\b(?=\s+[a-z])/gi, 'mientras que', ''],
  [/\bapartir\b/gi, 'a partir', 'Se escribe separado.'],
  [/\badecuan\b/gi, 'adecuan / adecúan (ambas válidas)', ''],
  [/\bsolo\s+y\s+exclusivamente\b/gi, 'exclusivamente', 'Redundancia.'],
  [/\bsubir arriba|bajar abajo|volver a repetir|lapso de tiempo|completamente lleno\b/gi, '(redundancia)', 'Expresión redundante.'],
  [/\bpor contra\b/gi, 'en cambio / por el contrario', 'Galicismo desaconsejado.'],
  [/\bdatos? (?:fue|fueron) (?:analizados|recolectados)\b/gi, '', ''],
  [/\b(?:mas sin embargo|pero sin embargo)\b/gi, 'sin embargo', 'Redundancia de conectores adversativos.'],
  [/\bcomo (?:dijo|menciona) anteriormente\b/gi, 'como se mencionó', ''],
  [/\bla misma\b(?=[^.]{0,20}\b(?:presenta|permite|tiene|es)\b)/gi, 'esta / dicha', 'Uso anafórico de "el mismo/la misma" desaconsejado por la RAE.'],
  [/\b(?:el|los) mismos?\b(?=\s+(?:presenta|permite|tiene|es|son|presentan|permiten|podría|puede|pueden|podrían)\b)/gi, 'este / dicho', 'Uso anafórico de "el mismo" desaconsejado por la RAE.'],
];

export function commonErrors(text: string): Issue[] {
  const out: Issue[] = [];
  for (const [re, sug, msg] of COMMON_ERRORS) {
    if (!msg) continue;
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      out.push(mk({ category: 'Uso normativo', severity: 'media', start: m.index, end: m.index + m[0].length, excerpt: m[0], message: msg, suggestion: sug ? `Sugerencia: ${sug}` : undefined }));
    }
  }
  return out;
}

function structureRepetition(text: string): Issue[] {
  return repeatedStarts(text).flatMap((r) =>
    r.sentences.slice(1).map((s) =>
      mk({
        category: 'Estructura repetida', severity: 'baja', start: s.start, end: s.start + r.start.length + 1, excerpt: s.text.slice(0, r.start.length + 1),
        message: `${r.sentences.length} oraciones comienzan con "${r.start}".`,
        suggestion: 'Alterna el inicio de las oraciones (sujeto, complemento, subordinada).',
      }),
    ),
  );
}

function repetitionIssues(text: string): Issue[] {
  return closeRepetitions(text, 20).flatMap((r) =>
    r.positions.slice(1).map((p) => {
      const w = words(text.slice(p, p + 40))[0]?.word || r.word;
      return mk({
        category: 'Palabra repetida', severity: 'baja', start: p, end: p + w.length, excerpt: w,
        message: `"${r.word}" se repite muy cerca (${r.positions.length} veces en poco espacio).`,
        suggestion: 'Usa un sinónimo preciso, un pronombre o reorganiza la oración.',
      });
    }),
  );
}

export function analyze(text: string): Issue[] {
  const all = [
    ...longSentences(text),
    ...citationNeeded(text),
    ...commonErrors(text),
    ...punctuationIssues(text),
    ...connectorIssues(text),
    ...repetitionIssues(text),
    ...structureRepetition(text),
    ...genericIssues(text),
    ...ambiguity(text),
  ];
  const order: Record<Severity, number> = { alta: 0, media: 1, baja: 2 };
  return all.sort((a, b) => order[a.severity] - order[b.severity] || a.start - b.start);
}

/** Correcciones locales seguras: solo formato y errores inequívocos. */
export function autoFix(text: string): string {
  return text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+([,.;:])(?!\d)/g, '$1')
    .replace(/([,;:])(?=[A-Za-zÁÉÍÓÚáéíóúñÑ])/g, '$1 ')
    .replace(/\.(?=[A-ZÁÉÍÓÚÑ][a-záéíóúñ])/g, '. ')
    .replace(/,{2,}/g, ',')
    .replace(/;{2,}/g, ';')
    .replace(/\b(\p{L}{3,})\s+\1\b/giu, '$1')
    .replace(/((?:^|[.!?]\s+))([a-záéíóúñ])/g, (_m, p: string, c: string) => p + c.toUpperCase())
    .replace(/\bhubieron\b/g, 'hubo')
    .replace(/\bapartir\b/g, 'a partir')
    .replace(/\b(?:mas|pero) sin embargo\b/g, 'sin embargo')
    .replace(/\bde acuerdo a\b/g, 'de acuerdo con')
    .replace(/\ben base a\b/g, 'con base en')
    .replace(/\bEn base a\b/g, 'Con base en');
}

// ---------- Coherencia local ----------
function contentSet(t: string) {
  return new Set(words(t).filter((w) => w.word.length > 3 && !STOPWORDS.has(w.word.toLowerCase())).map((w) => stem(w.word)));
}
export function paragraphLinks(text: string) {
  const ps = splitParagraphs(text).filter((p) => !/^#/.test(p.text.trim()) && words(p.text).length > 8);
  const sets = ps.map((p) => contentSet(p.text));
  const pairs = [] as { from: number; to: number; overlap: number; shared: string[] }[];
  for (let i = 1; i < ps.length; i++) {
    const a = sets[i - 1], b = sets[i];
    const shared = [...a].filter((x) => b.has(x));
    const union = new Set([...a, ...b]).size || 1;
    pairs.push({ from: i - 1, to: i, overlap: Math.round((shared.length / union) * 100), shared: shared.slice(0, 8) });
  }
  const duplicates = [] as { a: number; b: number; overlap: number }[];
  for (let i = 0; i < ps.length; i++)
    for (let j = i + 1; j < ps.length; j++) {
      const shared = [...sets[i]].filter((x) => sets[j].has(x)).length;
      const ov = Math.round((shared / (Math.min(sets[i].size, sets[j].size) || 1)) * 100);
      if (ov >= 60 && sets[i].size > 6) duplicates.push({ a: i, b: j, overlap: ov });
    }
  return { paragraphs: ps, pairs, duplicates };
}

export function coherenceIssues(text: string): Issue[] {
  const { paragraphs, pairs, duplicates } = paragraphLinks(text);
  const out: Issue[] = [];
  for (const p of pairs) {
    if (p.overlap < 4) {
      const t = paragraphs[p.to];
      const startsWithConnector = CONNECTORS.some((c) => t.text.toLowerCase().startsWith(c));
      if (!startsWithConnector)
        out.push(mk({
          category: 'Posible salto de idea', severity: 'media', start: t.start, end: Math.min(t.end, t.start + 80), excerpt: t.text.slice(0, 80),
          message: `El párrafo ${p.to + 1} casi no comparte vocabulario con el anterior y no tiene transición explícita.`,
          suggestion: 'Agrega una oración puente que conecte ambas ideas, o revisa si el párrafo está en el lugar adecuado.',
        }));
    }
  }
  for (const d of duplicates) {
    const t = paragraphs[d.b];
    out.push(mk({
      category: 'Información repetida', severity: 'media', start: t.start, end: Math.min(t.end, t.start + 80), excerpt: t.text.slice(0, 80),
      message: `Los párrafos ${d.a + 1} y ${d.b + 1} comparten gran parte de su vocabulario clave (${d.overlap} %). Podrían repetir la misma idea.`,
      suggestion: 'Fusiona ambos párrafos o elimina lo que se repite.',
    }));
  }
  return out;
}
