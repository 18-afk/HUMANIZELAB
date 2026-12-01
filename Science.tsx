import { useMemo, useState } from 'react';
import { FlaskConical, Sparkles, ShieldCheck } from 'lucide-react';
import { Workspace } from '../components/Layout';
import { Editor } from '../components/Editor';
import { HighlightedText } from '../components/Highlight';
import { AINotice, Badge, Button, Card, Engine, ErrorBox } from '../components/ui';
import { extractMeasures, substances, unitConsistency, variableMentions } from '../engine/science';
import { runAI } from '../lib/api';
import { useApp, useDraft } from '../store';
import { EXAMPLE_PARAGRAPH } from '../examples';

interface SciIssue { category: string; excerpt: string; observation: string; question: string }
interface SciResult { summary: string; issues: SciIssue[]; variables?: { independent: string[]; dependent: string[]; note?: string } }

const KIND_COLOR: Record<string, string> = {
  Temperatura: 'bg-rose-100', Concentración: 'bg-violet-100', Volumen: 'bg-electric-100', Masa: 'bg-electric-100', Tiempo: 'bg-amber-100',
  'pH / presión': 'bg-emerald-100', 'Velocidad / energía': 'bg-slate-200', Porcentaje: 'bg-amber-100', Estadística: 'bg-violet-100',
};

export function SciencePage() {
  const draft = useDraft('science');
  const { status } = useApp();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ai, setAi] = useState<SciResult | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const measures = useMemo(() => extractMeasures(draft.text), [draft.text]);
  const notes = useMemo(() => unitConsistency(draft.text, measures), [draft.text, measures]);
  const subs = useMemo(() => substances(draft.text), [draft.text]);
  const vars = useMemo(() => variableMentions(draft.text), [draft.text]);

  async function run() {
    setLoading(true); setError(null);
    try { setAi((await runAI<SciResult>('scientific', { text: draft.text })).data); }
    catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }

  return (
    <Workspace
      title="Revisión científica"
      description="Identifica valores, unidades, concentraciones, temperaturas, condiciones experimentales y variables para que los verifiques."
      icon={<FlaskConical className="h-5 w-5" />}
      badges={<><Engine kind="local" /><Engine kind="ia" /></>}
      main={
        <>
          <div className="flex gap-2 rounded-xl border border-electric-100 bg-electric-50 px-3 py-2 text-xs text-navy-800">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-electric-600" aria-hidden />
            <p><b>Regla fundamental:</b> este módulo nunca modifica valores numéricos, resultados, concentraciones, unidades, temperaturas, tiempos ni condiciones de laboratorio. Solo señala posibles inconsistencias y te pide revisarlas.</p>
          </div>
          <AINotice />
          <Editor draft={draft} label="Texto científico" example={EXAMPLE_PARAGRAPH} rows={8} />
          <div className="flex flex-wrap gap-2">
            <Button variant="ai" icon={<Sparkles className="h-4 w-4" />} disabled={!draft.text.trim() || !status?.ai} loading={loading} onClick={run}>Revisar rigor científico con IA</Button>
          </div>
          <ErrorBox error={error} />
          {draft.text.trim() && (
            <Card title="Valores detectados en el texto" subtitle="Verifica cada valor con tus datos originales" actions={<Engine kind="local" />}>
              {measures.length ? (
                <>
                  <HighlightedText className="mb-4 max-h-64 overflow-auto rounded-xl bg-slate-50 p-3" text={draft.text} marks={measures.map((m, i) => ({ id: `m${i}`, start: m.start, end: m.end, className: KIND_COLOR[m.kind] || 'bg-slate-100', title: m.kind }))} activeId={active} onSelect={setActive} />
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="text-slate-500"><tr><th className="py-1 pr-2">Tipo</th><th className="py-1 pr-2">Valor</th><th className="py-1">Contexto</th></tr></thead>
                      <tbody className="divide-y divide-slate-100">
                        {measures.map((m, i) => (
                          <tr key={i} onClick={() => setActive(`m${i}`)} className={`cursor-pointer ${active === `m${i}` ? 'bg-electric-50' : 'hover:bg-slate-50'}`}>
                            <td className="py-1.5 pr-2"><span className={`rounded px-1.5 py-0.5 ${KIND_COLOR[m.kind]}`}>{m.kind}</span></td>
                            <td className="whitespace-nowrap py-1.5 pr-2 font-mono font-semibold">{m.text}</td>
                            <td className="py-1.5 font-serif text-slate-600">{m.sentence.slice(0, 140)}{m.sentence.length > 140 ? '…' : ''}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : <p className="text-xs text-slate-500">No se detectaron magnitudes con unidades.</p>}
            </Card>
          )}
          {ai && (
            <Card title="Observaciones de rigor científico" subtitle="Preguntas para que verifiques; no son correcciones" actions={<Engine kind="ia" />}>
              <p className="mb-3 rounded-xl bg-violet-50 p-3 text-xs text-violet-900">{ai.summary}</p>
              <ul className="space-y-2">
                {ai.issues.map((x, k) => (
                  <li key={k} className="rounded-xl border border-slate-200 p-3 text-xs">
                    <Badge tone="violet">{x.category}</Badge>
                    {x.excerpt && <p className="mt-1 font-serif italic text-slate-600">“{x.excerpt}”</p>}
                    <p className="mt-1 text-slate-800">{x.observation}</p>
                    <p className="mt-1 font-medium text-electric-700">¿{x.question.replace(/^¿|\?$/g, '')}?</p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      }
      side={
        <>
          <Card title="Unidades y formato" actions={<Engine kind="local" />}>
            {notes.length ? (
              <ul className="space-y-2">
                {notes.map((n, k) => (
                  <li key={k} className={`rounded-xl p-2.5 text-xs ${n.level === 'aviso' ? 'bg-amber-50 text-amber-900' : 'bg-slate-50 text-slate-700'}`}>
                    <p className="font-semibold">{n.title}</p><p>{n.detail}</p>
                    {n.items && <p className="mt-1 font-mono">{n.items.join(' · ')}</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="text-xs text-slate-500">{draft.text.trim() ? 'No se encontraron inconsistencias de formato en las unidades.' : 'Pega un texto para revisarlo.'}</p>}
          </Card>
          <Card title="Sustancias y términos técnicos" subtitle="Detección aproximada">
            {subs.length ? <div className="flex flex-wrap gap-1">{subs.map((s) => <Badge key={s} tone="blue">{s}</Badge>)}</div> : <p className="text-xs text-slate-500">Sin sustancias detectadas.</p>}
          </Card>
          <Card title="Variables">
            {ai?.variables ? (
              <div className="space-y-1 text-xs">
                <p><b>Independientes:</b> {ai.variables.independent.join(', ') || 'no identificadas'}</p>
                <p><b>Dependientes:</b> {ai.variables.dependent.join(', ') || 'no identificadas'}</p>
                {ai.variables.note && <p className="text-slate-500">{ai.variables.note}</p>}
              </div>
            ) : vars.length ? (
              <ul className="list-disc space-y-1 pl-4 text-xs">{vars.map((v, k) => <li key={k}>{v}</li>)}</ul>
            ) : <p className="text-xs text-slate-500">El texto no declara variables explícitamente. La IA puede intentar identificarlas.</p>}
          </Card>
        </>
      }
    />
  );
}
