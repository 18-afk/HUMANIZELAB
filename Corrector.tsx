import { useMemo, useState } from 'react';
import { SpellCheck, Wrench, Sparkles } from 'lucide-react';
import { Workspace } from '../components/Layout';
import { Editor } from '../components/Editor';
import { Comparator } from '../components/Comparator';
import { IssueList } from '../components/IssueList';
import { AINotice, Badge, Button, Card, Engine, ErrorBox, Hint } from '../components/ui';
import { autoFix, commonErrors, punctuationIssues } from '../engine/analysis';
import { runAI } from '../lib/api';
import { useApp, useDraft } from '../store';

const EXAMPLE = `En base a los resultados obtenidos , se puede afirmar que hubieron diferencias significativas entre los grupos.Los datos fueron analizados con el programa SPSS.

sin embargo,la muestra fue pequeña y es necesario necesario ampliar el estudio. Que factores influyen en la respuesta? A nivel de la población, los resultados son coherentes de acuerdo a lo esperado.`;

interface Correction { original: string; corrected: string; type: string; explanation: string }

export function CorrectorPage() {
  const draft = useDraft('corrector');
  const { status, addHistory, toast } = useApp();
  const [cmp, setCmp] = useState<{ source: string; revised: string; corrections?: Correction[]; by: 'local' | 'ia' } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const issues = useMemo(() => [...commonErrors(draft.text), ...punctuationIssues(draft.text)].sort((a, b) => a.start - b.start), [draft.text]);

  function local() {
    const fixed = autoFix(draft.text);
    if (fixed === draft.text) return toast('Las reglas locales no encontraron correcciones automáticas seguras.', 'info');
    setCmp({ source: draft.text, revised: fixed, by: 'local' });
  }
  async function ia() {
    setLoading(true); setError(null);
    try {
      const { data } = await runAI<{ result: string; corrections: Correction[] }>('grammar', { text: draft.text });
      setCmp({ source: draft.text, revised: data.result, corrections: data.corrections, by: 'ia' });
    } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }
  function apply(t: string) {
    addHistory({ tool: 'Corrector', action: cmp?.by === 'ia' ? 'Corrección con IA' : 'Corrección local', before: draft.text, after: t });
    draft.commit(t); setCmp(null); toast('Correcciones aplicadas.');
  }

  return (
    <Workspace
      title="Revisar ortografía y gramática"
      description="Detecta errores de puntuación, espacios, mayúsculas, palabras duplicadas y usos desaconsejados por la RAE. La revisión completa de ortografía y concordancia requiere la IA."
      icon={<SpellCheck className="h-5 w-5" />}
      badges={<><Engine kind="local" /><Engine kind="ia" /></>}
      main={
        <>
          <AINotice />
          <Editor draft={draft} label="Texto a revisar" example={EXAMPLE} />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon={<Wrench className="h-4 w-4" />} disabled={!draft.text.trim()} onClick={local}>Corrección automática local</Button>
            <Button variant="ai" icon={<Sparkles className="h-4 w-4" />} disabled={!draft.text.trim() || !status?.ai} loading={loading} onClick={ia}>Revisión completa con IA</Button>
          </div>
          <Hint>La corrección local solo aplica cambios inequívocos (espacios, signos duplicados, mayúsculas iniciales, "hubieron", "en base a"…). No sustituye una revisión ortográfica completa. El editor también usa el corrector ortográfico de tu navegador (subrayado rojo).</Hint>
          <ErrorBox error={error} />
          {cmp && (
            <Card title="Comparador" subtitle={cmp.by === 'ia' ? 'Correcciones propuestas por la IA' : 'Correcciones de reglas locales'} actions={<Engine kind={cmp.by} />}>
              <Comparator original={cmp.source} revised={cmp.revised} onApply={apply} fileName="texto-corregido" reasons={cmp.corrections?.map((c) => ({ original: c.original, revised: c.corrected, reason: `${c.type}: ${c.explanation}` }))} />
            </Card>
          )}
        </>
      }
      side={
        <>
          <Card title="Problemas encontrados" subtitle="Reglas locales de puntuación y uso" actions={<Engine kind="local" />}>
            {draft.text.trim() ? <IssueList issues={issues} /> : <p className="text-xs text-slate-500">Pega un texto para revisarlo.</p>}
          </Card>
          {cmp?.corrections && (
            <Card title="Correcciones de la IA" actions={<Engine kind="ia" />}>
              <ul className="space-y-2">
                {cmp.corrections.map((c, k) => (
                  <li key={k} className="rounded-xl border border-slate-200 p-2 text-xs">
                    <Badge tone="violet">{c.type}</Badge>
                    <p className="mt-1 font-serif"><span className="text-rose-700 line-through">{c.original}</span> → <span className="text-emerald-700">{c.corrected}</span></p>
                    <p className="mt-1 text-slate-600">{c.explanation}</p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      }
    />
  );
}
