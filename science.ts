// Revisión científica local: extrae valores para que el autor los verifique. Nunca los modifica.
import { splitSentences } from './text';

export interface Measure { start: number; end: number; text: string; kind: string; value: string; unit: string; sentence: string }

const UNIT_GROUPS: { kind: string; re: RegExp }[] = [
  { kind: 'Temperatura', re: /(-?\d+(?:[.,]\d+)?)\s?(°\s?C|ºC|º C|° C|°F|ºF|K\b|grados(?: centígrados| Celsius)?)/gi },
  { kind: 'Concentración', re: /(\d+(?:[.,]\d+)?)\s?(mol\/L|mmol\/L|µmol\/L|umol\/L|mg\/mL|mg\/ml|g\/L|g\/l|mg\/L|mg\/l|µg\/mL|ug\/mL|ppm|ppb|M\b|mM\b|µM|uM|nM|% ?[pv]\/[pv]|N\b)/g },
  { kind: 'Volumen', re: /(\d+(?:[.,]\d+)?)\s?(mL|ml|µL|uL|μL|L\b|l\b|dL|cm3|cm³)/g },
  { kind: 'Masa', re: /(\d+(?:[.,]\d+)?)\s?(mg|µg|ug|g\b|kg|ng)\b/g },
  { kind: 'Tiempo', re: /(\d+(?:[.,]\d+)?)\s?(h\b|horas?|min\b|minutos?|s\b|segundos?|días?|semanas?|meses|años?)/g },
  { kind: 'pH / presión', re: /(pH\s?=?\s?\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s?(?:atm|kPa|Pa|bar|mmHg|psi)\b)()/g },
  { kind: 'Velocidad / energía', re: /(\d+(?:[.,]\d+)?)\s?(rpm|g\b(?= de centrifug)|×\s?g|x\s?g|nm|µm|um|mm|cm|kJ|J\b|kcal|W\b|V\b|Hz|kHz)/g },
  { kind: 'Porcentaje', re: /(\d+(?:[.,]\d+)?)\s?(%)/g },
  { kind: 'Estadística', re: /(p\s?[<>=≤≥]\s?0?[.,]\d+|r\s?=\s?-?0?[.,]\d+|R2\s?=\s?0?[.,]\d+|R²\s?=\s?0?[.,]\d+|n\s?=\s?\d+|IC\s?95\s?%|DE\s?=?\s?\d+[.,]?\d*)()/g },
];

export function extractMeasures(text: string): Measure[] {
  const sentences = splitSentences(text);
  const sentenceAt = (i: number) => sentences.find((s) => i >= s.start && i <= s.end)?.text || '';
  const out: Measure[] = [];
  const taken: [number, number][] = [];
  for (const g of UNIT_GROUPS) {
    g.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = g.re.exec(text))) {
      const s = m.index, e = m.index + m[0].length;
      if (taken.some(([a, b]) => s < b && e > a)) continue;
      taken.push([s, e]);
      out.push({ start: s, end: e, text: m[0], kind: g.kind, value: m[1], unit: m[2] || '', sentence: sentenceAt(s) });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

export interface SciNote { title: string; detail: string; items?: string[]; level: 'aviso' | 'info' }

export function unitConsistency(text: string, measures = extractMeasures(text)): SciNote[] {
  const notes: SciNote[] = [];
  const has = (re: RegExp) => re.test(text);
  if (has(/\d\s?ºC|\d\s?º C/) && has(/\d\s?°\s?C/)) notes.push({ level: 'aviso', title: 'Símbolo de grado inconsistente', detail: 'Se usan "º" (ordinal) y "°" (grado). El símbolo correcto es "°" con espacio: "25 °C".' });
  else if (has(/\dºC|\d ºC/)) notes.push({ level: 'aviso', title: 'Símbolo de grado', detail: 'Se usa "º" (indicador ordinal). Para temperatura el SI recomienda "°C" separado del número: "25 °C".' });
  if (has(/\d\s?ml\b/) && has(/\d\s?mL\b/)) notes.push({ level: 'aviso', title: 'Mililitros escritos de dos formas', detail: 'Aparecen "ml" y "mL". Unifica (se recomienda "mL").' });
  if (has(/\d°C|\d\s?%\s/) && has(/\d °C/)) notes.push({ level: 'info', title: 'Espacio entre número y unidad', detail: 'Algunos valores tienen espacio antes de la unidad y otros no. El SI recomienda separar con un espacio (excepto en ángulos).' });
  const decComma = (text.match(/\d,\d{1,2}(?!\d)/g) || []).length;
  const decDot = (text.match(/\d\.\d{1,2}(?!\d)/g) || []).length;
  if (decComma && decDot) notes.push({ level: 'aviso', title: 'Separador decimal mixto', detail: `Se encontraron decimales con coma (${decComma}) y con punto (${decDot}). Usa un solo criterio según la norma de tu institución.` });
  if (/\bug\/|\bumol|\buL\b|\buM\b/.test(text)) notes.push({ level: 'info', title: 'Prefijo micro escrito como "u"', detail: 'Se recomienda usar "µ" (p. ej., µg/mL, µL).' });
  const pValues = measures.filter((m) => /^p\s?[<>=]/.test(m.value));
  if (pValues.length) notes.push({ level: 'info', title: 'Valores p detectados', detail: 'Verifica que se indique la prueba estadística utilizada y el nivel de significancia.', items: pValues.map((p) => p.text) });
  // Mismo tipo de magnitud con valores distintos en la misma frase clave
  const temps = measures.filter((m) => m.kind === 'Temperatura');
  const uniqTemps = [...new Set(temps.map((t) => t.text.replace(/\s/g, '')))];
  if (uniqTemps.length > 1) notes.push({ level: 'info', title: 'Temperaturas distintas en el texto', detail: 'Comprueba que cada temperatura corresponda a la condición experimental correcta.', items: uniqTemps });
  return notes;
}

const VARIABLE_HINTS = /variable(?:s)? (?:independiente|dependiente|de control|interviniente)s?[^.]*\./gi;
export function variableMentions(text: string) {
  return text.match(VARIABLE_HINTS) || [];
}

const SUBSTANCE_RE = /\b(?:[A-Z][a-z]?\d*){2,}(?:\([a-z]+\))?|\b(?:cloruro|sulfato|nitrato|hidróxido|ácido|carbonato|fosfato|acetato|óxido|etanol|metanol|glucosa|sacarosa|agar|peróxido)\s+(?:de\s+)?[a-záéíóú]*/g;
export function substances(text: string) {
  const set = new Set<string>();
  for (const m of text.match(SUBSTANCE_RE) || []) if (m.length > 2 && !/^[A-Z]{2,}$/.test(m)) set.add(m.trim());
  return [...set].slice(0, 40);
}

export const OBJECTIVE_RE = /(objetivo (?:general|específico)?s?[^.]*\.)/gi;
