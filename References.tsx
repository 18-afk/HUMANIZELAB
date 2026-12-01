import { useMemo, useState } from 'react';
import { BookOpen, Sparkles, Copy, AlertCircle } from 'lucide-react';
import { Workspace } from '../components/Layout';
import { Editor } from '../components/Editor';
import { AINotice, Badge, Button, Card, Engine, ErrorBox, Hint, Stat } from '../components/ui';
import { referenceReport, toAPA } from '../engine/references';
import { runAI } from '../lib/api';
import { useApp, useDraft } from '../store';
import { EXAMPLE_REFERENCES } from '../examples';

interface RefAI { summary: string; references: { original: string; apa: string; missing: string[]; notes?: string }[]; issues: { type: string; description: string }[] }

export function ReferencesPage() {
  const draft = useDraft('references');
  const { status, toast } = useApp();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ai, setAi] = useState<RefAI | null>(null);
  const r = useMemo(() => referenceReport(draft.text), [draft.text]);
  const copy = (t: string) => navigator.clipboard.writeText(t).then(() => toast('Copiado.'));

  async function run() {
    setLoading(true); setError(null);
    try { setAi((await runAI<RefAI>('references', { text: draft.text })).data); }
    catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }

  return (
    <Workspace
      title="Referencias bibliográficas"
      description="Identifica citas en el texto, compara con la lista de referencias, detecta datos incompletos y ayuda a dar formato APA 7."
      icon={<BookOpen className="h-5 w-5" />}
      badges={<><Engine kind="local" /><Engine kind="ia" /></>}
      main={
        <>
          <AINotice />
          <Editor draft={draft} label="Texto con citas + sección «Referencias»" example={EXAMPLE_REFERENCES} rows={10} />
          <Hint>Incluye el texto y, al final, un título «Referencias» o «Bibliografía» con una referencia por línea. HUMANIZE LAB no inventa DOI, autores, títulos ni revistas: los datos faltantes se marcan como [falta].</Hint>
          {draft.text.trim() && (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label="Citas en el texto" value={r.citations.length} />
                <Stat label="Referencias" value={r.references.length} />
                <Stat label="Citas sin referencia" value={r.citedNotInBib.length} />
                <Stat label="Referencias incompletas" value={r.incomplete.length} />
              </div>
              {!r.bibFound && <div className="flex gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900"><AlertCircle className="h-4 w-4" />No se encontró una sección titulada «Referencias» o «Bibliografía», así que no se puede comprobar la consistencia.</div>}
              <Card title="Referencias en formato APA 7 (propuesta)" subtitle="Generada solo con los datos presentes. Verifica cada referencia con la fuente original." actions={<Engine kind="local" />}>
                {r.references.length ? (
                  <ol className="space-y-3">
                    {r.references.map((ref, k) => {
                      const apa = toAPA(ref);
                      return (
                        <li key={k} className="rounded-xl border border-slate-200 p-3">
                          <p className="text-[11px] text-slate-500">Original</p>
                          <p className="font-serif text-xs text-slate-600">{ref.raw}</p>
                          <p className="mt-2 text-[11px] text-slate-500">Propuesta APA 7</p>
                          <p className="font-serif text-sm text-navy-900" dangerouslySetInnerHTML={{ __html: apa.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!).replace(/\*([^*]+)\*/g, '<i>$1</i>').replace(/\[(falta[^\]]*|verificar[^\]]*)\]/g, '<mark class="bg-amber-100 rounded px-1">[$1]</mark>') }} />
                          <div className="mt-2 flex flex-wrap items-center gap-1">
                            {ref.missing.map((m) => <Badge key={m} tone="amber">falta: {m}</Badge>)}
                            {ref.doi && <Badge tone="green">DOI presente</Badge>}
                            <Button size="sm" variant="ghost" className="ml-auto" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => copy(apa.replace(/\*/g, ''))}>Copiar</Button>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                ) : <p className="text-xs text-slate-500">No se encontraron referencias bajo el título «Referencias».</p>}
                <p className="mt-3 text-[11px] text-slate-500">HUMANIZE LAB no puede verificar que una referencia exista ni que sus datos sean correctos: compruébalos en la fuente original o en bases como Crossref, Scielo o Google Académico.</p>
              </Card>
              <div className="flex flex-wrap gap-2">
                <Button variant="ai" icon={<Sparkles className="h-4 w-4" />} disabled={!status?.ai} loading={loading} onClick={run}>Revisar referencias con IA</Button>
              </div>
              <ErrorBox error={error} />
              {ai && (
                <Card title="Revisión de la IA" actions={<Engine kind="ia" />}>
                  <p className="mb-3 rounded-xl bg-violet-50 p-3 text-xs text-violet-900">{ai.summary}</p>
                  <ul className="space-y-2">
                    {ai.references.map((x, k) => (
                      <li key={k} className="rounded-xl border border-slate-200 p-3 text-xs">
                        <p className="font-serif text-sm text-navy-900">{x.apa}</p>
                        {x.missing?.length > 0 && <div className="mt-1 flex flex-wrap gap-1">{x.missing.map((m) => <Badge key={m} tone="amber">{m}</Badge>)}</div>}
                        {x.notes && <p className="mt-1 text-slate-600">{x.notes}</p>}
                        <Button size="sm" variant="ghost" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => copy(x.apa)}>Copiar</Button>
                      </li>
                    ))}
                  </ul>
                  {ai.issues?.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-4 text-xs">{ai.issues.map((x, k) => <li key={k}><b>{x.type}:</b> {x.description}</li>)}</ul>}
                </Card>
              )}
            </>
          )}
        </>
      }
      side={
        <>
          <Card title="Citas sin referencia" subtitle="Autores citados que no aparecen en la bibliografía" actions={<Engine kind="local" />}>
            {r.citedNotInBib.length ? <ul className="space-y-1 text-xs">{r.citedNotInBib.map((c, k) => <li key={k} className="rounded-lg bg-rose-50 px-2 py-1 text-rose-800">{c.text}</li>)}</ul> : <p className="text-xs text-slate-500">{r.bibFound ? 'Todas las citas tienen referencia.' : '—'}</p>}
          </Card>
          <Card title="Referencias no citadas" subtitle="Aparecen en la lista pero no en el texto">
            {r.bibNotCited.length ? <ul className="space-y-1 text-xs">{r.bibNotCited.map((x, k) => <li key={k} className="rounded-lg bg-amber-50 px-2 py-1 text-amber-900">{x.authors[0] || x.raw.slice(0, 40)} ({x.year || 's. f.'})</li>)}</ul> : <p className="text-xs text-slate-500">Sin referencias huérfanas.</p>}
          </Card>
          {r.numeric && (
            <Card title="Citas numéricas [n]">
              <p className="text-xs">Citadas: {r.numeric.cited.join(', ')}</p>
              {r.numeric.missing.length > 0 && <p className="text-xs text-rose-700">Sin referencia en la lista: {r.numeric.missing.join(', ')}</p>}
              {r.numeric.uncited.length > 0 && <p className="text-xs text-amber-800">No citadas: {r.numeric.uncited.join(', ')}</p>}
            </Card>
          )}
          <Card title="Citas encontradas">
            {r.citations.length ? <div className="flex flex-wrap gap-1">{r.citations.map((c, k) => <Badge key={k} tone="blue">{c.text}</Badge>)}</div> : <p className="text-xs text-slate-500">No se detectaron citas con formato autor-año.</p>}
          </Card>
        </>
      }
    />
  );
}
