import { useState } from 'react';
import { Wand2, Search, Eye, ListTree, AlignLeft, Feather, PenLine } from 'lucide-react';
import { Workspace } from '../components/Layout';
import { Editor } from '../components/Editor';
import { AnalysisSide, useLocalAnalysis } from '../components/AnalysisSide';
import { Comparator } from '../components/Comparator';
import { ParagraphMode } from '../components/ParagraphMode';
import { HighlightedText } from '../components/Highlight';
import { aiIssues, SEV_MARK } from '../components/IssueList';
import { AINotice, Button, Card, Chips, Engine, ErrorBox, Hint } from '../components/ui';
import { runAI } from '../lib/api';
import { useApp, useDraft } from '../store';
import { EXAMPLE_PARAGRAPH } from '../examples';
import type { Issue } from '../engine/analysis';

const STYLES = [
  { value: 'academico', label: 'Académico natural', hint: 'Lenguaje universitario, claro y profesional' },
  { value: 'cientifico', label: 'Científico formal', hint: 'Redacción técnica y precisa' },
  { value: 'universitario', label: 'Universitario', hint: 'Estudiante universitario bien preparado' },
  { value: 'directo', label: 'Claro y directo', hint: 'Elimina construcciones innecesariamente complicadas' },
  { value: 'tecnico', label: 'Técnico especializado', hint: 'Conserva terminología disciplinar' },
] as const;
type StyleId = (typeof STYLES)[number]['value'];

interface RewriteResult { result: string; changes?: { original: string; revised: string; reason: string }[]; warnings?: string[]; diagnosis?: { type: string; excerpt?: string; description: string }[] }

export function RewritePage({ task }: { task: 'humanize' | 'improve' }) {
  const isH = task === 'humanize';
  const draft = useDraft(isH ? 'humanize' : 'improve');
  const { status, profilePrompt, profile, useProfile, addHistory, toast } = useApp();
  const [style, setStyle] = useState<StyleId>('academico');
  const [mode, setMode] = useState<'texto' | 'parrafos'>('texto');
  const [view, setView] = useState<'editar' | 'resaltado'>('editar');
  const [loading, setLoading] = useState<'analyze' | 'rewrite' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ai, setAi] = useState<{ summary?: string; issues: Issue[] } | null>(null);
  const [result, setResult] = useState<{ source: string; data: RewriteResult } | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const { issues } = useLocalAnalysis(draft.text);

  async function analyzeAI() {
    setLoading('analyze'); setError(null);
    try {
      const { data } = await runAI<{ summary: string; observations: never[] }>('analyze', { text: draft.text });
      setAi({ summary: data.summary, issues: aiIssues(draft.text, data.observations) });
      toast('Análisis con IA completado.');
    } catch (e) { setError((e as Error).message); } finally { setLoading(null); }
  }

  async function rewrite() {
    setLoading('rewrite'); setError(null);
    try {
      const { data, truncated } = await runAI<RewriteResult>(task, { text: draft.text, style, profile: profilePrompt });
      if (!data.result) throw new Error('La IA no devolvió un texto.');
      setResult({ source: draft.text, data });
      if (data.diagnosis?.length) setAi({ issues: aiIssues(draft.text, data.diagnosis) });
      if (truncated) toast('La respuesta se cortó por longitud. Trabaja por párrafos para textos largos.', 'info');
      toast('Propuesta lista. Revisa los cambios en el comparador.');
    } catch (e) { setError((e as Error).message); } finally { setLoading(null); }
  }

  function apply(text: string) {
    addHistory({ tool: isH ? 'Humanizador' : 'Mejorar redacción', action: 'Aplicar cambios', before: draft.text, after: text });
    draft.commit(text);
    setResult(null);
    toast('Cambios aplicados. Puedes deshacer desde el editor.');
  }

  const marks = [...issues, ...(ai?.issues || [])].map((i) => ({ id: i.id, start: i.start, end: i.end, className: SEV_MARK[i.severity], title: `${i.category}: ${i.message}` }));

  return (
    <Workspace
      title={isH ? 'Humanizador' : 'Mejorar redacción'}
      description={isH
        ? 'Transforma tu texto para lograr una redacción más natural, fluida y académica, sin alterar el significado, los datos ni las referencias.'
        : 'Mejora claridad, precisión y fluidez con cambios mínimos y justificados.'}
      icon={isH ? <Feather className="h-5 w-5" /> : <PenLine className="h-5 w-5" />}
      badges={<><Engine kind="local" /><Engine kind="ia" /></>}
      main={
        <>
          <AINotice />
          <Card>
            <div className="space-y-3">
              <div>
                <p className="mb-2 text-xs font-semibold text-slate-600">Estilo de redacción</p>
                <Chips label="Estilo" value={style} onChange={setStyle} options={STYLES as unknown as { value: StyleId; label: string; hint: string }[]} />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Chips label="Modo" value={mode} onChange={setMode} options={[{ value: 'texto', label: 'Texto completo' }, { value: 'parrafos', label: 'Párrafo por párrafo' }]} />
                {profile && <span className="text-xs text-slate-500">{useProfile ? '✓ Se aplicará tu perfil "Mi estilo"' : 'Perfil "Mi estilo" desactivado'}</span>}
              </div>
              <Hint>Paso 1: pega tu texto. Paso 2: revisa el diagnóstico a la derecha. Paso 3: genera la propuesta y acepta o rechaza cada cambio.</Hint>
            </div>
          </Card>

          {mode === 'texto' ? (
            <>
              <div className="flex gap-1">
                <Button size="sm" variant={view === 'editar' ? 'primary' : 'ghost'} icon={<AlignLeft className="h-3.5 w-3.5" />} onClick={() => setView('editar')}>Editar</Button>
                <Button size="sm" variant={view === 'resaltado' ? 'primary' : 'ghost'} icon={<Eye className="h-3.5 w-3.5" />} onClick={() => setView('resaltado')} disabled={!draft.text}>Ver problemas resaltados</Button>
              </div>
              {view === 'editar' ? (
                <Editor draft={draft} label="Texto original" example={EXAMPLE_PARAGRAPH} />
              ) : (
                <Card title="Texto con observaciones" subtitle="Haz clic en un fragmento para ver la observación">
                  <HighlightedText text={draft.text} marks={marks} activeId={active} onSelect={setActive} />
                </Card>
              )}
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" icon={<Search className="h-4 w-4" />} disabled={!draft.text.trim() || !status?.ai} loading={loading === 'analyze'} onClick={analyzeAI}>Análisis profundo con IA</Button>
                <Button variant="ai" icon={<Wand2 className="h-4 w-4" />} disabled={!draft.text.trim() || !status?.ai} loading={loading === 'rewrite'} onClick={rewrite}>
                  {isH ? 'Humanizar texto' : 'Mejorar redacción'}
                </Button>
                {loading && <span className="self-center text-xs text-slate-500">Procesando con {status?.model}… puede tardar unos segundos.</span>}
              </div>
              <ErrorBox error={error} />
              {result && (
                <Card title="Comparador de versiones" subtitle="Acepta o rechaza cada modificación. Nada se aplica hasta que pulses «Aplicar al texto».">
                  {!!result.data.warnings?.length && (
                    <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      <b>Revisa:</b>
                      <ul className="mt-1 list-disc pl-5">{result.data.warnings.map((w, k) => <li key={k}>{w}</li>)}</ul>
                    </div>
                  )}
                  <Comparator original={result.source} revised={result.data.result} onApply={apply} reasons={result.data.changes} fileName={isH ? 'texto-humanizado' : 'texto-mejorado'} />
                </Card>
              )}
            </>
          ) : (
            <>
              <Editor draft={draft} label="Texto completo" example={EXAMPLE_PARAGRAPH} rows={6} />
              <Card title="Trabajo por párrafos" subtitle="Mejora cada párrafo por separado y conserva tu estilo personal" actions={<ListTree className="h-4 w-4 text-slate-400" />}>
                <ParagraphMode text={draft.text} onApply={(t) => apply(t)} task={task} style={style} />
              </Card>
            </>
          )}
        </>
      }
      side={
        <>
          <AnalysisSide text={draft.text} aiIssues={ai?.issues} aiSummary={ai?.summary} activeId={active} onSelect={(id) => { setActive(id); setView('resaltado'); }} />
          {result?.data.changes && result.data.changes.length > 0 && (
            <Card title="Cambios sugeridos" subtitle="Explicación de la IA" actions={<Engine kind="ia" />}>
              <ul className="space-y-2">
                {result.data.changes.map((c, k) => (
                  <li key={k} className="rounded-xl border border-slate-200 p-2 text-xs">
                    <p className="font-serif text-rose-700 line-through">{c.original}</p>
                    <p className="font-serif text-emerald-700">{c.revised}</p>
                    <p className="mt-1 text-slate-600">{c.reason}</p>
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
