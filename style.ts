// Perfil de estilo personal calculado localmente a partir de muestras del autor.
import { CONNECTORS, STOPWORDS, findPhrase, splitSentences, words } from './text';

export interface StyleProfile {
  sampleWords: number;
  avgSentence: number;
  sentenceRange: [number, number];
  formality: 'alta' | 'media' | 'baja';
  technicality: 'alta' | 'media' | 'baja';
  directness: 'directa' | 'equilibrada' | 'compleja';
  person: string;
  impersonalSe: number;
  passive: number;
  lexicalDiversity: number;
  topConnectors: string[];
  vocabulary: string[];
  aiDescription?: string;
  updatedAt: string;
}

const INFORMAL = /\b(súper|super|un montón|bastante|cosa|cosas|o sea|pues|igual|chido|genial|onda|bueno,)\b/gi;
const FIRST_SING = /\b(yo|mi|mis|me|considero|creo|pienso|realicé|analicé)\b/gi;
const FIRST_PLUR = /\b(nosotros|nuestro|nuestra|nuestros|realizamos|analizamos|observamos|consideramos|proponemos)\b/gi;

export function buildProfile(samples: string): StyleProfile {
  const ss = splitSentences(samples).map((s) => words(s.text).length).filter((n) => n > 2);
  const ws = words(samples);
  const n = ws.length || 1;
  const avg = ss.length ? ss.reduce((a, b) => a + b, 0) / ss.length : 0;
  const sorted = [...ss].sort((a, b) => a - b);
  const p = (q: number) => sorted[Math.floor((sorted.length - 1) * q)] || 0;
  const long = ws.filter((w) => w.word.length >= 10).length / n;
  const subord = (samples.match(/\b(que|cual|cuales|cuyo|cuya|donde|mientras|aunque|puesto que|dado que)\b/gi) || []).length / Math.max(1, ss.length);
  const informal = (samples.match(INFORMAL) || []).length / n;
  const fs = (samples.match(FIRST_SING) || []).length;
  const fp = (samples.match(FIRST_PLUR) || []).length;
  const seImp = (samples.match(/\bse\s+\w+(?:a|ó|ió|an|aron|e|en)\b/gi) || []).length;
  const passive = (samples.match(/\b(fue|fueron|es|son|ha sido|han sido)\s+\w+(?:ado|ada|ados|adas|ido|ida|idos|idas)\b/gi) || []).length;
  const freq = new Map<string, number>();
  for (const w of ws) {
    const lw = w.word.toLowerCase();
    if (lw.length > 5 && !STOPWORDS.has(lw)) freq.set(lw, (freq.get(lw) || 0) + 1);
  }
  const vocabulary = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([w]) => w);
  const topConnectors = CONNECTORS.map((c) => ({ c, k: findPhrase(samples, c).length })).filter((x) => x.k).sort((a, b) => b.k - a.k).slice(0, 8).map((x) => x.c);
  return {
    sampleWords: ws.length,
    avgSentence: Math.round(avg * 10) / 10,
    sentenceRange: [p(0.2), p(0.8)],
    formality: informal > 0.004 ? 'baja' : fs / n > 0.01 ? 'media' : 'alta',
    technicality: long > 0.14 ? 'alta' : long > 0.08 ? 'media' : 'baja',
    directness: avg < 20 && subord < 1.2 ? 'directa' : avg > 32 || subord > 2.2 ? 'compleja' : 'equilibrada',
    person: fs > fp && fs > seImp ? 'primera persona del singular' : fp > seImp ? 'primera persona del plural' : 'impersonal (uso de "se")',
    impersonalSe: seImp,
    passive,
    lexicalDiversity: Math.round((new Set(ws.map((w) => w.word.toLowerCase())).size / n) * 100),
    topConnectors,
    vocabulary,
    updatedAt: new Date().toISOString(),
  };
}

export function profileToPrompt(p: StyleProfile | null): string {
  if (!p) return '';
  const lines = [
    `- Longitud habitual de oración: ${p.avgSentence} palabras (rango típico ${p.sentenceRange[0]}–${p.sentenceRange[1]}).`,
    `- Formalidad: ${p.formality}. Tecnicismo: ${p.technicality}. Construcción: ${p.directness}.`,
    `- Persona gramatical preferida: ${p.person}.`,
    p.topConnectors.length ? `- Conectores que suele usar: ${p.topConnectors.join(', ')}.` : '',
    p.vocabulary.length ? `- Vocabulario característico: ${p.vocabulary.slice(0, 10).join(', ')}.` : '',
    p.aiDescription ? `- Descripción: ${p.aiDescription}` : '',
  ];
  return lines.filter(Boolean).join('\n');
}
