import { useMemo, useState } from 'react';
import { Repeat } from 'lucide-react';
import { Workspace } from '../components/Layout';
import { Editor } from '../components/Editor';
import { HighlightedText, type Mark } from '../components/Highlight';
import { Badge, Card, Engine, Hint } from '../components/ui';
import { closeRepetitions, connectorUsage, repeatedNgrams, repeatedStarts, wordFrequencies } from '../engine/analysis';
import { stem, words } from '../engine/text';
import { useDraft } from '../store';
import { EXAMPLE_PARAGRAPH } from '../examples';

type Sel = { kind: 'word' | 'phrase' | 'start' | 'connector' | 'close'; key: string } | null;

export function RepetitionsPage() {
  const draft = useDraft('repetitions');
  const [sel, setSel] = useState<Sel>(null);
  const t = draft.text;
  const freq = useMemo(() => wordFrequencies(t, 25), [t]);
  const close = useMemo(() => closeRepetitions(t, 25), [t]);
  const ngrams = useMemo(() => [...repeatedNgrams(t, 4), ...repeatedNgrams(t, 3)].filter((g, i, arr) => arr.findIndex((x) => x.phrase.includes(g.phrase)) === i).slice(0, 15), [t]);
  const starts = useMemo(() => repeatedStarts(t), [t]);
  const conns = useMemo(() => connectorUsage(t), [t]);

  const marks: Mark[] = useMemo(() => {
    if (!sel) return close.flatMap((c) => c.positions.map((p, k) => {
      const w = words(t.slice(p, p + 40))[0]?.word || '';
      return { id: `c${p}-${k}`, start: p, end: p + w.length, className: 'bg-amber-100', title: `Repetición cercana: ${c.word}` };
    }));
    if (sel.kind === 'word') return words(t).filter((w) => stem(w.word) === sel.key).map((w) => ({ id: `w${w.index}`, start: w.index, end: w.index + w.word.length, className: 'bg-electric-100' }));
    if (sel.kind === 'phrase') return (ngrams.find((g) => g.phrase === sel.key)?.spans || []).map((sp) => ({ id: `p${sp.start}`, start: sp.start, end: sp.end, className: 'bg-violet-100' }));
    if (sel.kind === 'start') return (starts.find((s) => s.start === sel.key)?.sentences || []).map((s) => ({ id: `s${s.start}`, start: s.start, end: s.start + sel.key.length + 1, className: 'bg-amber-100' }));
    if (sel.kind === 'connector') return (conns.find((c) => c.connector === sel.key)?.positions || []).map((p) => ({ id: `k${p}`, start: p, end: p + sel.key.length, className: 'bg-violet-100' }));
    return [];
  }, [sel, t, close, ngrams, starts, conns]);

  const item = (active: boolean) => `flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs ${active ? 'bg-electric-50 text-electric-700' : 'hover:bg-slate-50'}`;

  return (
    <Workspace
      title="Detectar repeticiones"
      description="Encuentra palabras, frases, inicios de oración y conectores que se repiten. Haz clic en un elemento para resaltarlo en el texto."
      icon={<Repeat className="h-5 w-5" />}
      badges={<Engine kind="local" />}
      main={
        <>
          <Editor draft={draft} label="Texto" example={EXAMPLE_PARAGRAPH} rows={8} />
          {t.trim() && (
            <Card title="Texto resaltado" subtitle={sel ? `Mostrando: "${sel.key}"` : 'Mostrando repeticiones cercanas (misma palabra en menos de 25 palabras)'} actions={sel && <button className="text-xs text-electric-600" onClick={() => setSel(null)}>Ver repeticiones cercanas</button>}>
              <HighlightedText text={t} marks={marks} />
            </Card>
          )}
        </>
      }
      side={
        <>
          <Card title="Palabras más frecuentes" subtitle="Agrupa variantes (singular/plural, género)" actions={<Engine kind="local" />}>
            {freq.length ? (
              <ul className="space-y-0.5">
                {freq.map((f) => (
                  <li key={f.stem}><button className={item(sel?.key === f.stem)} onClick={() => setSel({ kind: 'word', key: f.stem })}>
                    <span className="truncate">{f.forms.join(', ')}</span><Badge tone={f.count > 4 ? 'red' : f.count > 2 ? 'amber' : 'slate'}>{f.count}</Badge>
                  </button></li>
                ))}
              </ul>
            ) : <p className="text-xs text-slate-500">Sin palabras repetidas relevantes.</p>}
          </Card>
          <Card title="Frases repetidas">
            {ngrams.length ? ngrams.map((g) => (
              <button key={g.phrase} className={item(sel?.key === g.phrase)} onClick={() => setSel({ kind: 'phrase', key: g.phrase })}><span className="font-serif italic">“{g.phrase}”</span><Badge>{g.count}</Badge></button>
            )) : <p className="text-xs text-slate-500">No hay frases de 3 o más palabras repetidas.</p>}
          </Card>
          <Card title="Estructuras repetidas" subtitle="Oraciones que comienzan igual">
            {starts.length ? starts.map((s) => (
              <button key={s.start} className={item(sel?.key === s.start)} onClick={() => setSel({ kind: 'start', key: s.start })}><span>“{s.start}…”</span><Badge tone="amber">{s.sentences.length}</Badge></button>
            )) : <p className="text-xs text-slate-500">Los inicios de oración son variados.</p>}
          </Card>
          <Card title="Uso de conectores">
            {conns.length ? conns.map((c) => (
              <button key={c.connector} className={item(sel?.key === c.connector)} onClick={() => setSel({ kind: 'connector', key: c.connector })}><span>{c.connector}</span><Badge tone={c.positions.length > 2 ? 'red' : 'slate'}>{c.positions.length}</Badge></button>
            )) : <p className="text-xs text-slate-500">No se detectaron conectores.</p>}
            <div className="mt-2"><Hint>Más de dos usos del mismo conector en un texto breve suele percibirse como artificial.</Hint></div>
          </Card>
        </>
      }
    />
  );
}
