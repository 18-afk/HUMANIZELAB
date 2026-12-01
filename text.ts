// Utilidades básicas de procesamiento de texto en español (sin IA).

export const STOPWORDS = new Set(
  `a al algo algunas algunos ante antes como con contra cual cuales cuando de del desde donde durante e el ella ellas ello ellos en entre era eran es esa esas ese eso esos esta estaba estado estan están estar este esto estos fue fueron ha han hasta hay la las le les lo los mas más me mi mis mucho muy nada ni no nos nosotros o os otra otras otro otros para pero poco por porque que qué quien se sea ser si sí sido sin sobre son su sus también tan tanto te tiene tienen todo todos tu tus un una uno unos unas y ya yo cada cual dicha dicho dichos dichas misma mismo mismos mismas puede pueden será serán sus éste ésta así bien según tras mediante cuyo cuya`.split(/\s+/),
);

export const CONNECTORS = [
  'además', 'asimismo', 'así mismo', 'por otro lado', 'por otra parte', 'por lo tanto', 'por tanto', 'por consiguiente',
  'en consecuencia', 'sin embargo', 'no obstante', 'en cambio', 'por el contrario', 'es decir', 'o sea', 'en otras palabras',
  'en primer lugar', 'en segundo lugar', 'finalmente', 'por último', 'en conclusión', 'en resumen', 'en síntesis',
  'de igual manera', 'de igual forma', 'del mismo modo', 'de esta manera', 'de este modo', 'de esta forma', 'por ende',
  'cabe destacar', 'cabe mencionar', 'cabe señalar', 'es importante destacar', 'es importante mencionar', 'es importante señalar',
  'en este sentido', 'en este contexto', 'en efecto', 'por ejemplo', 'igualmente', 'también', 'aunque', 'mientras que',
  'dado que', 'puesto que', 'ya que', 'debido a', 'a pesar de', 'con respecto a', 'en relación con', 'en cuanto a',
  'así pues', 'entonces', 'posteriormente', 'a continuación', 'en definitiva', 'de hecho', 'en particular', 'concretamente',
];

export const GENERIC_EXPRESSIONS = [
  'hoy en día', 'en la actualidad', 'a lo largo de la historia', 'desde tiempos inmemoriales', 'juega un papel fundamental',
  'juega un papel importante', 'desempeña un papel crucial', 'es de vital importancia', 'cabe destacar que', 'es importante destacar que',
  'es importante mencionar que', 'en el mundo actual', 'en el ámbito de', 'a nivel de', 'en base a', 'de cara a', 'en lo que respecta a',
  'un sinfín de', 'una amplia gama de', 'una gran variedad de', 'diversos aspectos', 'sin lugar a dudas', 'en este sentido',
  'cada vez más', 'resulta fundamental', 'es fundamental', 'es crucial', 'aspecto clave', 'en términos generales', 'por así decirlo',
  'en el presente trabajo se pretende', 'el objetivo de este trabajo es dar a conocer', 'fascinante', 'apasionante', 'panorama',
];

export interface Span { start: number; end: number; text: string }

export function splitParagraphs(text: string): Span[] {
  const out: Span[] = [];
  const re = /[^\n]+(?:\n(?!\s*\n)[^\n]+)*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m[0].trim()) out.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
  }
  return out;
}

const ABBR = /(?:\b(?:et al|etc|p|pp|vol|núm|no|fig|tab|ed|eds|dr|dra|sr|sra|aprox|cap|ej|vs|i\.e|e\.g|min|máx|mín)|\b[A-Z])\.$/i;

export function splitSentences(text: string): Span[] {
  const out: Span[] = [];
  let start = 0;
  const push = (end: number) => {
    const raw = text.slice(start, end);
    const lead = raw.length - raw.trimStart().length;
    const t = raw.trim();
    if (t) out.push({ start: start + lead, end: start + lead + t.length, text: t });
    start = end;
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\n' && (text[i + 1] === '\n' || /^#|^\s*[-*]|^\s*\d+[.)]\s|^\|/.test(text.slice(i + 1, i + 6)))) {
      push(i + 1);
      continue;
    }
    if (ch === '.' || ch === '?' || ch === '!' || ch === '…') {
      if (ch === '.' && /\d/.test(text[i - 1] || '') && /\d/.test(text[i + 1] || '')) continue; // 3.5
      const next = text.slice(i + 1, i + 3);
      if (!/^(\s|$)/.test(next) && !/^["”»)\]]/.test(next)) continue;
      if (ch === '.' && ABBR.test(text.slice(Math.max(0, i - 6), i + 1))) continue;
      let j = i + 1;
      while (/["”»)\]]/.test(text[j] || '')) j++;
      push(j);
    }
  }
  push(text.length);
  return out;
}

export function words(text: string): { word: string; index: number }[] {
  const out: { word: string; index: number }[] = [];
  const re = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:-[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push({ word: m[0], index: m.index });
  return out;
}

export function normalize(w: string) {
  return w.toLowerCase();
}

/** Raíz aproximada para agrupar variantes (plural, género). */
export function stem(w: string) {
  let s = w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (s.length > 5) s = s.replace(/(mente|ciones|cion|idades|idad|amientos|amiento|imientos|imiento)$/, '');
  if (s.length > 4) s = s.replace(/(es|s)$/, '');
  if (s.length > 4) s = s.replace(/[aoe]$/, '');
  return s;
}

export function countWords(text: string) {
  return words(text).length;
}

export function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function findPhrase(text: string, phrase: string): number[] {
  const out: number[] = [];
  const re = new RegExp(`(?<![\\p{L}])${escapeRegExp(phrase)}(?![\\p{L}])`, 'giu');
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push(m.index);
  return out;
}

export function levenshtein(a: string, b: string) {
  if (a === b) return 0;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

export function stripMarkup(text: string) {
  return text.replace(/^#{1,6}\s+/gm, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1');
}
