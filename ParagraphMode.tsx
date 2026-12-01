import { useMemo, useState } from 'react';
import { Check, X, Wand2, RotateCcw } from 'lucide-react';
import { splitParagraphs } from '../engine/text';
import { analyze } from '../engine/analysis';
import { computeDiff, numberGuard } from '../engine/diff';
import { runAI, type AITask } from '../lib/api';
import { useApp } from '../store';
import { Badge, Button, Engine } from './ui';

interface Proposal { result: string; changes: { original: string; revised: string; reason: string }[]; warnings: string[]; diagnosis: { type: string; description: string }[] }
type State = { status: 'idle' | 'loading' | 'done' | 'error'; proposal?: Proposal; error?: string; decision?: 'aceptado' | 'rechazado' };

function InlineDiff({ a, b }: { a: string; b: string }) {
  const { segments, changes } = useMemo(() => computeDiff(a, b), [a, b]);
  return (
    <p className="whitespace-pre-wrap font-serif text-[15px] leading-relaxed">
      {segments.map((s, i) =>
        s.type === 'same' ? <span key={i}>{s.text}</span> : (
          <span key={i}>
            {changes[s.id!].removed && <del className="rounded bg-rose-100 text-rose-700">{changes[s.id!].removed}</del>}
            {changes[s.id!].added && <ins className="rounded bg-emerald-100 text-emerald-900 no-underline">{changes[s.id!].added}</ins>}
          </span>
        ),
      )}
    </p>
  );
}

/** Trabajo párrafo por párrafo: original, diagnóstico, propuesta, explicación y decisión. */
export function ParagraphMode({ text, onApply, task, style }: { text: string; onApply: (t: string) => void; task: AITask; style: string }) {
  const { status, profilePrompt, toast } = useApp();
  const paragraphs = useMemo(() => splitParagraphs(text), [text]);
  const [states, setStates] = useState<Record<number, State>>({});
  const setS = (i: number, s: State) => setStates((x) => ({ ...x, [i]: s }));

  async function propose(i: number) {
    const p = paragraphs[i];
    setS(i, { status: 'loading' });
    try {
      const { data } = await runAI<Proposal>(task, { text: p.text, style, profile: profilePrompt, extra: `Es el párrafo ${i + 1} de ${paragraphs.length}. Párrafo anterior: ${paragraphs[i - 1]?.text.slice(0, 400) || '(ninguno)'}` });
      setS(i, { status: 'done', proposal: { result: data.result || p.text, changes: data.changes || [], warnings: data.warnings || [], diagnosis: data.diagnosis || [] } });
    } catch (e) {
      setS(i, { status: 'error', error: (e as Error).message });
    }
  }

  function applyAccepted() {
    let out = '';
    let last = 0;
    paragraphs.forEach((p, i) => {
      const st = states[i];
      out += text.slice(last, p.start) + (st?.decision === 'aceptado' && st.proposal ? st.proposal.result : p.text);
      last = p.end;
    });
    out += text.slice(last);
    onApply(out);
    setStates({});
    toast('Párrafos aceptados aplicados al texto.');
  }

  const accepted = Object.values(states).filter((s) => s.decision === 'aceptado').length;
  if (!paragraphs.length) return <p className="text-sm text-slate-500">Pega un texto con uno o más párrafos para trabajar por partes.</p>;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 shadow-card">
        <span className="text-sm text-slate-600">{paragraphs.length} párrafos · {accepted} aceptados</span>
        <Button className="ml-auto" variant="primary" disabled={!accepted} onClick={applyAccepted} icon={<Check className="h-4 w-4" />}>Aplicar párrafos aceptados</Button>
      </div>
      {paragraphs.map((p, i) => {
        const st = states[i] || { status: 'idle' };
        const local = analyze(p.text).slice(0, 5);
        const guard = st.proposal ? numberGuard(p.text, st.proposal.result) : null;
        return (
          <article key={`${i}-${p.start}`} className={`rounded-2xl border bg-white p-4 shadow-card ${st.decision === 'aceptado' ? 'border-emerald-300' : st.decision === 'rechazado' ? 'border-slate-200 opacity-80' : 'border-slate-200'}`}>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-navy-800 px-2 py-0.5 text-xs font-semibold text-white">Párrafo {i + 1}</span>
              {st.decision && <Badge tone={st.decision === 'aceptado' ? 'green' : 'red'}>{st.decision}</Badge>}
            </div>
            <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">1. Texto original</h3>
            <p className="mb-3 whitespace-pre-wrap font-serif text-[15px] leading-relaxed text-slate-800">{p.text}</p>

            <h3 className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">2. Diagnóstico <Engine kind="local" /></h3>
            {local.length ? (
              <ul className="mb-3 space-y-1">
                {local.map((x) => <li key={x.id} className="text-xs text-slate-700"><b>{x.category}:</b> {x.message}</li>)}
                {st.proposal?.diagnosis.map((d, k) => <li key={`d${k}`} className="text-xs text-violet-800"><b>{d.type} (IA):</b> {d.description}</li>)}
              </ul>
            ) : <p className="mb-3 text-xs text-slate-500">Sin problemas detectados por las reglas locales.</p>}

            {st.status === 'idle' && (
              <Button variant="ai" size="sm" disabled={!status?.ai} title={status?.ai ? '' : 'Requiere configurar la API'} onClick={() => propose(i)} icon={<Wand2 className="h-3.5 w-3.5" />}>Proponer mejora</Button>
            )}
            {st.status === 'loading' && <Button variant="ai" size="sm" loading>Generando propuesta…</Button>}
            {st.status === 'error' && <div className="flex flex-wrap items-center gap-2 text-xs text-rose-700">{st.error}<Button size="sm" onClick={() => propose(i)}>Reintentar</Button></div>}
            {st.status === 'done' && st.proposal && (
              <>
                <h3 className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">3. Propuesta mejorada</h3>
                <div className="mb-3 rounded-xl bg-slate-50 p-3"><InlineDiff a={p.text} b={st.proposal.result} /></div>
                {guard && !guard.ok && <p className="mb-2 rounded-lg bg-rose-50 px-2 py-1 text-xs text-rose-800">Atención: cambian valores numéricos ({[...guard.missing, ...guard.added].join(', ')}). Revisa antes de aceptar.</p>}
                <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">4. Explicación de los cambios</h3>
                <ul className="mb-3 list-disc space-y-1 pl-5 text-xs text-slate-700">
                  {st.proposal.changes.length ? st.proposal.changes.map((c, k) => <li key={k}><span className="font-serif italic">“{c.original}” → “{c.revised}”</span>: {c.reason}</li>) : <li>La IA no detalló cambios.</li>}
                  {st.proposal.warnings.map((w, k) => <li key={`w${k}`} className="text-amber-800">⚠ {w}</li>)}
                </ul>
                <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">5. Decisión</h3>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant={st.decision === 'aceptado' ? 'success' : 'secondary'} icon={<Check className="h-3.5 w-3.5" />} onClick={() => setS(i, { ...st, decision: 'aceptado' })}>Aceptar</Button>
                  <Button size="sm" variant={st.decision === 'rechazado' ? 'danger' : 'secondary'} icon={<X className="h-3.5 w-3.5" />} onClick={() => setS(i, { ...st, decision: 'rechazado' })}>Rechazar</Button>
                  <Button size="sm" variant="ghost" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => propose(i)}>Otra propuesta</Button>
                </div>
              </>
            )}
          </article>
        );
      })}
    </div>
  );
}
