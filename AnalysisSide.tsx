import { useDeferredValue, useMemo, useState } from 'react';
import { analyze, stats, type Issue } from '../engine/analysis';
import { Card, Engine, Stat } from './ui';
import { IssueList } from './IssueList';

/** Panel derecho reutilizable: diagnóstico local + observaciones de IA + estadísticas. */
export function useLocalAnalysis(text: string) {
  const deferred = useDeferredValue(text);
  return useMemo(() => ({ issues: deferred.trim() ? analyze(deferred) : [], stats: stats(deferred) }), [deferred]);
}

export function AnalysisSide({ text, aiIssues, aiSummary, activeId, onSelect, extra }: { text: string; aiIssues?: Issue[]; aiSummary?: string; activeId?: string | null; onSelect?: (id: string) => void; extra?: React.ReactNode }) {
  const { issues, stats: st } = useLocalAnalysis(text);
  const [tab, setTab] = useState<'obs' | 'ia' | 'stats'>('obs');
  const tabs = [
    { id: 'obs', label: `Observaciones (${issues.length})` },
    ...(aiIssues ? [{ id: 'ia', label: `IA (${aiIssues.length})` }] : []),
    { id: 'stats', label: 'Estadísticas' },
  ] as const;
  return (
    <>
      {extra}
      <Card title="Análisis" subtitle="Problemas encontrados y recomendaciones" actions={tab === 'ia' ? <Engine kind="ia" /> : <Engine kind="local" />}>
        <div role="tablist" className="mb-3 flex gap-1 rounded-xl bg-slate-100 p-1">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id as 'obs' | 'ia' | 'stats')} className={`flex-1 rounded-lg px-2 py-1 text-xs font-medium ${tab === t.id ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500'}`}>
              {t.label}
            </button>
          ))}
        </div>
        {tab === 'obs' && (text.trim() ? <IssueList issues={issues} activeId={activeId} onSelect={onSelect} /> : <p className="text-xs text-slate-500">Escribe o pega un texto para ver el diagnóstico automático.</p>)}
        {tab === 'ia' && aiIssues && (
          <div className="space-y-3">
            {aiSummary && <p className="rounded-xl bg-violet-50 p-3 text-xs text-violet-900">{aiSummary}</p>}
            <IssueList issues={aiIssues} activeId={activeId} onSelect={onSelect} emptyText="La IA no reportó observaciones." />
          </div>
        )}
        {tab === 'stats' && (
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Palabras" value={st.words} />
            <Stat label="Oraciones" value={st.sentences} />
            <Stat label="Párrafos" value={st.paragraphs} />
            <Stat label="Palabras/oración" value={st.avgSentence} hint="Promedio. En textos académicos suele estar entre 15 y 30." />
            <Stat label="Oración más larga" value={st.longest} />
            <Stat label="Variedad léxica" value={`${st.lexicalDiversity} %`} hint="Palabras distintas / total." />
          </div>
        )}
        <p className="mt-3 text-[11px] text-slate-400">El diagnóstico local usa reglas lingüísticas verificables. HUMANIZE LAB no estima si un texto fue escrito por IA.</p>
      </Card>
    </>
  );
}
