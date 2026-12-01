// Comparador de versiones a nivel de palabra con aceptación/rechazo por cambio.
import { diffWordsWithSpace } from 'diff';
import { CONNECTORS, levenshtein } from './text';

export type ChangeKind = 'valor numérico' | 'sustitución' | 'eliminación' | 'adición' | 'puntuación' | 'ortografía' | 'conector' | 'reorganización';
export type Decision = 'pendiente' | 'aceptado' | 'rechazado';

export interface Segment { type: 'same' | 'change'; text?: string; id?: number }
export interface Change { id: number; removed: string; added: string; kind: ChangeKind; decision: Decision }

const PUNCT_ONLY = /^[\s.,;:¿?¡!()"“”«»'—–-]*$/;
const isConnector = (s: string) => {
  const t = s.toLowerCase().replace(/[,.;:]/g, '').trim();
  return t.length > 1 && CONNECTORS.some((c) => t === c || t.startsWith(c + ' ') || t.endsWith(' ' + c));
};
const strip = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]/gu, '');

function classify(removed: string, added: string, allRemoved: string[], allAdded: string[]): ChangeKind {
  const r = removed.trim(), a = added.trim();
  if (PUNCT_ONLY.test(r) && PUNCT_ONLY.test(a)) return 'puntuación';
  const nums = (t: string) => (t.match(/\d+(?:[.,]\d+)?/g) || []).join('|');
  if (nums(r) !== nums(a)) return 'valor numérico';
  if (r && a && strip(r) === strip(a)) return r.replace(/[^\p{L}]/gu, '') === a.replace(/[^\p{L}]/gu, '') ? 'puntuación' : 'ortografía';
  if (r && a && r.split(/\s+/).length === 1 && a.split(/\s+/).length === 1 && levenshtein(r.toLowerCase(), a.toLowerCase()) <= 2) return 'ortografía';
  if (isConnector(r) || isConnector(a)) return 'conector';
  if (r.split(/\s+/).length >= 3 && allAdded.some((x) => x.includes(r))) return 'reorganización';
  if (a.split(/\s+/).length >= 3 && allRemoved.some((x) => x.includes(a))) return 'reorganización';
  if (!a) return 'eliminación';
  if (!r) return 'adición';
  return 'sustitución';
}

export function computeDiff(original: string, revised: string): { segments: Segment[]; changes: Change[] } {
  const parts = diffWordsWithSpace(original, revised);
  const segments: Segment[] = [];
  const raw: { removed: string; added: string }[] = [];
  let i = 0;
  while (i < parts.length) {
    const p = parts[i];
    if (!p.added && !p.removed) {
      // Absorber espacios aislados entre cambios para agrupar mejor
      if (/^\s+$/.test(p.value) && segments.length && segments[segments.length - 1].type === 'change' && parts[i + 1] && (parts[i + 1].added || parts[i + 1].removed)) {
        const last = raw[raw.length - 1];
        last.removed += p.value;
        last.added += p.value;
        i++;
        continue;
      }
      segments.push({ type: 'same', text: p.value });
      i++;
      continue;
    }
    let removed = '', added = '';
    while (i < parts.length && (parts[i].added || parts[i].removed)) {
      if (parts[i].removed) removed += parts[i].value;
      else added += parts[i].value;
      i++;
    }
    if (segments.length && segments[segments.length - 1].type === 'change') {
      const last = raw[raw.length - 1];
      last.removed += removed;
      last.added += added;
    } else {
      raw.push({ removed, added });
      segments.push({ type: 'change', id: raw.length - 1 });
    }
  }
  const allR = raw.map((r) => r.removed), allA = raw.map((r) => r.added);
  const changes = raw.map((r, id) => ({ id, ...r, kind: classify(r.removed, r.added, allR, allA), decision: 'pendiente' as Decision }));
  return { segments, changes };
}

/** Construye el texto final: pendientes y aceptados usan la versión nueva; rechazados conservan el original. */
export function buildText(segments: Segment[], changes: Change[], pendingAs: 'nuevo' | 'original' = 'nuevo') {
  return segments
    .map((s) => {
      if (s.type === 'same') return s.text;
      const c = changes[s.id!];
      if (c.decision === 'aceptado') return c.added;
      if (c.decision === 'rechazado') return c.removed;
      return pendingAs === 'nuevo' ? c.added : c.removed;
    })
    .join('');
}

/** Verifica que los números del original se conserven en la versión nueva. */
export function numberGuard(original: string, revised: string) {
  const grab = (t: string) => (t.match(/\d+(?:[.,]\d+)*/g) || []).map((n) => n.replace(',', '.'));
  const a = grab(original), b = grab(revised);
  const count = (arr: string[]) => arr.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map<string, number>());
  const ca = count(a), cb = count(b);
  const missing: string[] = [], added: string[] = [];
  for (const [k, v] of ca) if ((cb.get(k) || 0) < v) missing.push(k);
  for (const [k, v] of cb) if ((ca.get(k) || 0) < v) added.push(k);
  return { ok: !missing.length && !added.length, missing, added };
}
