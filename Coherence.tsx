import { useMemo, useState } from 'react';
import { Link2, Sparkles } from 'lucide-react';
import { Workspace } from '../components/Layout';
import { Editor } from '../components/Editor';
import { Comparator } from '../components/Comparator';
import { IssueList, aiIssues } from '../components/IssueList';
import { AINotice, Button, Card, Engine, ErrorBox, Hint } from '../components/ui';
import { coherenceIssues, paragraphLinks, type Issue } from '../engine/analysis';
import { CONNECTORS } from '../engine/text';
import { runAI } from '../lib/api';
import { useApp, useDraft } from '../store';
import { EXAMPLE_PARAGRAPH } from '../examples';

const CONNECTOR_GUIDE = [
  ['Adición', 'además, asimismo, de igual modo, a su vez'],
  ['Contraste', 'sin embargo, no obstante, en cambio, por el contrario'],
  ['Causa', 'dado que, puesto que, debido a que, ya que'],
  ['Consecuencia', 'por lo tanto, en consecuencia, de ahí que, por ello'],
  ['Ejemplificación', 'por ejemplo, en particular, concretamente'],
  ['Reformulación', 'es decir, en otras palabras, dicho de otro modo'],
  ['Cierre', 'en síntesis, en conclusión, en definitiva'],
];

export function CoherencePage() {
  const draft = useDraft('coherence');
  const { status, addHistory, toast } = useApp();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ai, setAi] = useState<{ source: string; summary: string; issues: Issue[]; result?: string } | null>(null);
  const links = useMemo(() => paragraphLinks(draft.text), [draft.text]);
  const local = useMemo(() => coherenceIssues(draft.text), [draft.text]);

  async function run() {
    setLoading(true); setError(null);
    try {
      const { data } = await runAI<{ summary: string; issues: never[]; result: string }>('coherence', { text: draft.text });
      setAi({ source: draft.text, summary: data.summary, issues: aiIssues(draft.text, data.issues), result: data.result });
    } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }

  return (
    <Workspace
      title="Coherencia y cohesión"
      description="Revisa la relación entre oraciones y párrafos: saltos de ideas, información repetida, continuidad temática y conectores."
      icon={<Link2 className="h-5 w-5" />}
      badges={<><Engine kind="local" /><Engine kind="ia" /></>}
      main={
        <>
          <AINotice />
          <Editor draft={draft} label="Texto (dos o más párrafos)" example={EXAMPLE_PARAGRAPH} />
          <div className="flex flex-wrap gap-2">
            <Button variant="ai" icon={<Sparkles className="h-4 w-4" />} disabled={!draft.text.trim() || !status?.ai} loading={loading} onClick={run}>Analizar coherencia con IA</Button>
          </div>
          <ErrorBox error={error} />
          <Card title="Continuidad entre párrafos" subtitle="Vocabulario clave compartido entre párrafos consecutivos (indicador local, no un juicio definitivo)" actions={<Engine kind="local" />}>
            {links.paragraphs.length < 2 ? (
              <p className="text-xs text-slate-500">Se necesitan al menos dos párrafos de más de ocho palabras.</p>
            ) : (
              <ol className="space-y-2">
                {links.paragraphs.map((p, i) => {
                  const link = links.pairs[i - 1];
                  const conn = CONNECTORS.find((c) => p.text.toLowerCase().startsWith(c));
                  return (
                    <li key={i}>
                      {link && (
                        <div className="my-1 flex items-center gap-2 pl-4 text-[11px]">
                          <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-100">
                            <div className={`h-full ${link.overlap < 4 ? 'bg-rose-400' : link.overlap < 10 ? 'bg-amber-400' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, link.overlap * 4)}%` }} />
                          </div>
                          <span className="text-slate-500">{link.overlap < 4 ? 'conexión débil' : link.overlap < 10 ? 'conexión moderada' : 'buena continuidad'}{link.shared.length ? ` · comparten: ${link.shared.slice(0, 4).join(', ')}` : ''}</span>
                        </div>
                      )}
                      <div className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
                        <span className="mr-2 text-xs font-semibold text-electric-600">¶{i + 1}</span>
                        {conn && <span className="mr-1 rounded bg-violet-50 px-1 text-xs text-violet-700">{conn}</span>}
                        <span className="font-serif text-slate-700">{p.text.slice(0, 220)}{p.text.length > 220 ? '…' : ''}</span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
          {ai?.result && (
            <Card title="Versión con mejor cohesión" subtitle="Propuesta de la IA" actions={<Engine kind="ia" />}>
              <Comparator original={ai.source} revised={ai.result} fileName="texto-coherente" onApply={(t) => { addHistory({ tool: 'Coherencia', action: 'Aplicar versión cohesionada', before: draft.text, after: t }); draft.commit(t); setAi(null); toast('Cambios aplicados.'); }} />
            </Card>
          )}
        </>
      }
      side={
        <>
          {ai && (
            <Card title="Problemas de coherencia" subtitle="Detectados por la IA" actions={<Engine kind="ia" />}>
              <p className="mb-3 rounded-xl bg-violet-50 p-3 text-xs text-violet-900">{ai.summary}</p>
              <IssueList issues={ai.issues} emptyText="La IA no encontró problemas de coherencia." />
            </Card>
          )}
          <Card title="Observaciones locales" actions={<Engine kind="local" />}>
            <IssueList issues={local} emptyText="No se detectaron saltos evidentes ni párrafos repetidos." />
          </Card>
          <Card title="Guía de conectores">
            <dl className="space-y-1.5 text-xs">
              {CONNECTOR_GUIDE.map(([k, v]) => <div key={k}><dt className="font-semibold text-navy-900">{k}</dt><dd className="text-slate-600">{v}</dd></div>)}
            </dl>
            <div className="mt-3"><Hint>Usa un conector solo cuando la relación lógica no sea evidente. Un exceso de conectores vuelve el texto mecánico.</Hint></div>
          </Card>
        </>
      }
    />
  );
}
