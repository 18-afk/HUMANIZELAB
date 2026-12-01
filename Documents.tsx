import { useMemo, useRef, useState } from 'react';
import { FileStack, Upload, Wand2, FileText, Pencil, Eye, Layers } from 'lucide-react';
import { Workspace } from '../components/Layout';
import { Comparator } from '../components/Comparator';
import { IssueList } from '../components/IssueList';
import { Preview } from '../components/Preview';
import { ExportMenu } from '../components/ExportMenu';
import { AINotice, Badge, Button, Card, Chips, Empty, Engine, ErrorBox, Hint } from '../components/ui';
import { detectSections, replaceSectionBody, sectionBody } from '../engine/sections';
import { analyze } from '../engine/analysis';
import { countWords } from '../engine/text';
import { importFile, MAX_FILE_MB } from '../lib/importers';
import { runAI } from '../lib/api';
import { useApp, useDraft } from '../store';
import { EXAMPLE_DOCUMENT } from '../examples';

type DocTask = 'improve' | 'humanize' | 'grammar';

export function DocumentsPage() {
  const doc = useDraft('document');
  const { status, profilePrompt, toast, addHistory } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState<string>(() => localStorage.getItem('hl:docname') || 'documento');
  const [loadingFile, setLoadingFile] = useState(false);
  const [selId, setSelId] = useState<string | null>(null);
  const [task, setTask] = useState<DocTask>('improve');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proposal, setProposal] = useState<{ sectionId: string; source: string; revised: string; reasons?: { original: string; revised: string; reason: string }[] } | null>(null);
  const [view, setView] = useState<'vista' | 'editar'>('vista');

  const sections = useMemo(() => detectSections(doc.text), [doc.text]);
  const sel = sections.find((s) => s.id === selId) || null;
  const body = sel ? sectionBody(doc.text, sel) : '';
  const issues = useMemo(() => (body ? analyze(body) : []), [body]);
  const limit = status?.maxChars || 20000;

  async function onFile(f?: File) {
    if (!f) return;
    setLoadingFile(true);
    try {
      const { text, warnings } = await importFile(f);
      if (!text.trim()) throw new Error(warnings[0] || 'No se pudo extraer texto del archivo.');
      doc.commit(text);
      const base = f.name.replace(/\.[^.]+$/, '');
      setName(base);
      try { localStorage.setItem('hl:docname', base); } catch { /* */ }
      setSelId(null); setProposal(null);
      toast(`Documento cargado: ${countWords(text).toLocaleString('es')} palabras.`);
      warnings.forEach((w) => toast(w, 'info'));
    } catch (e) { toast((e as Error).message, 'error'); }
    finally { setLoadingFile(false); if (fileRef.current) fileRef.current.value = ''; }
  }

  async function improveSection() {
    if (!sel) return;
    setBusy(true); setError(null);
    try {
      const { data } = await runAI<{ result: string; changes?: { original: string; revised: string; reason: string }[]; corrections?: { original: string; corrected: string; explanation: string }[] }>(task, {
        text: body, style: 'academico', profile: profilePrompt,
        extra: `Sección del documento: "${sel.title}" (${sel.kind}). Conserva subtítulos, tablas, listas y numeración tal como están.`,
      });
      setProposal({ sectionId: sel.id, source: body, revised: data.result, reasons: data.changes || data.corrections?.map((c) => ({ original: c.original, revised: c.corrected, reason: c.explanation })) });
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  function applyToSection(newBody: string) {
    const s = sections.find((x) => x.id === proposal?.sectionId);
    if (!s) return;
    const next = replaceSectionBody(doc.text, s, newBody);
    addHistory({ tool: 'Documentos', action: `Sección «${s.title}»`, before: doc.text, after: next });
    doc.commit(next);
    setProposal(null);
    toast(`Sección «${s.title}» actualizada. El resto del documento no se modificó.`);
  }

  const upload = (
    <>
      <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,.md" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      <Button variant="primary" loading={loadingFile} icon={<Upload className="h-4 w-4" />} onClick={() => fileRef.current?.click()}>Subir documento</Button>
    </>
  );

  if (!doc.text.trim()) {
    return (
      <Workspace title="Documentos completos" description="Sube un PDF, DOCX o TXT. HUMANIZE LAB detecta las secciones y te permite trabajar en una sin alterar el resto." icon={<FileStack className="h-5 w-5" />} badges={<Engine kind="local" />}
        main={
          <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onFile(e.dataTransfer.files[0]); }} className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-10 text-center">
            <Upload className="mx-auto mb-3 h-10 w-10 text-electric-500" />
            <p className="font-semibold text-navy-900">Arrastra tu documento aquí</p>
            <p className="mb-4 text-sm text-slate-500">PDF, DOCX o TXT · máximo {MAX_FILE_MB} MB · el archivo se procesa en tu navegador</p>
            <div className="flex flex-wrap justify-center gap-2">
              {upload}
              <Button icon={<FileText className="h-4 w-4" />} onClick={() => { doc.commit(EXAMPLE_DOCUMENT); setName('ejemplo'); }}>Probar con un ejemplo</Button>
            </div>
          </div>
        }
      />
    );
  }

  return (
    <Workspace
      title="Documentos completos"
      description="Selecciona una sección para analizarla o mejorarla. Solo se envía a la IA la sección elegida; el resto del documento queda intacto."
      icon={<FileStack className="h-5 w-5" />}
      badges={<><Engine kind="local" /><Engine kind="ia" /></>}
      main={
        <>
          <AINotice />
          <Card title={<span className="flex items-center gap-2"><FileText className="h-4 w-4" />{name}</span>} subtitle={`${countWords(doc.text).toLocaleString('es')} palabras · ${sections.length} secciones detectadas`}
            actions={<>{upload}<ExportMenu text={doc.text} name={`${name}-revisado`} label="Exportar" /><Button size="sm" variant="ghost" onClick={() => { doc.commit(''); setSelId(null); }}>Cerrar</Button></>}>
            <div className="flex flex-wrap gap-1.5">
              {sections.map((s) => (
                <button key={s.id} onClick={() => { setSelId(s.id); setProposal(null); }} className={`rounded-xl border px-2.5 py-1.5 text-left text-xs transition ${selId === s.id ? 'border-electric-500 bg-electric-50 text-electric-700' : 'border-slate-200 hover:border-slate-300'}`} style={{ marginLeft: (s.level - 1) * 8 }}>
                  <span className="block font-medium">{s.title.slice(0, 50)}</span>
                  <span className="text-[10px] text-slate-500">{s.kind} · {countWords(sectionBody(doc.text, s))} palabras</span>
                </button>
              ))}
            </div>
            <div className="mt-3"><Hint>La detección busca títulos habituales (Resumen, Introducción, Metodología…). No todos los documentos tienen la misma estructura: las secciones no reconocidas aparecen como «Otra sección».</Hint></div>
          </Card>

          {sel && (
            <Card title={`Sección: ${sel.title}`} subtitle={`${sel.kind} · ${countWords(body)} palabras`} actions={<Badge tone="blue"><Layers className="h-3 w-3" />Trabajo aislado</Badge>}>
              <div className="space-y-3">
                <div className="max-h-64 overflow-auto rounded-xl bg-slate-50 p-3"><Preview text={body || '(sección sin contenido)'} /></div>
                <div className="flex flex-wrap items-center gap-2">
                  <Chips label="Acción" value={task} onChange={setTask} options={[{ value: 'improve', label: 'Mejorar redacción' }, { value: 'humanize', label: 'Humanizar' }, { value: 'grammar', label: 'Corregir ortografía' }]} />
                  <Button variant="ai" icon={<Wand2 className="h-4 w-4" />} disabled={!status?.ai || !body || body.length > limit} loading={busy} onClick={improveSection}>Procesar sección con IA</Button>
                </div>
                {body.length > limit && <p className="text-xs text-amber-700">La sección supera {limit.toLocaleString('es')} caracteres. Divide el contenido con subtítulos o usa el modo por párrafos del Humanizador.</p>}
                <ErrorBox error={error} />
                {proposal && proposal.sectionId === sel.id && (
                  <Comparator original={proposal.source} revised={proposal.revised} reasons={proposal.reasons} onApply={applyToSection} applyLabel="Aplicar a esta sección" fileName={`${name}-${sel.title}`} />
                )}
              </div>
            </Card>
          )}

          <Card title="Documento" actions={
            <div className="flex gap-1">
              <Button size="sm" variant={view === 'vista' ? 'primary' : 'ghost'} icon={<Eye className="h-3.5 w-3.5" />} onClick={() => setView('vista')}>Vista</Button>
              <Button size="sm" variant={view === 'editar' ? 'primary' : 'ghost'} icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setView('editar')}>Editar</Button>
            </div>}>
            {view === 'vista' ? <div className="max-h-[70vh] overflow-auto pr-2"><Preview text={doc.text} /></div> : (
              <>
                <textarea aria-label="Contenido del documento" value={doc.text} onChange={(e) => doc.type(e.target.value)} rows={24} className="w-full resize-y rounded-xl border border-slate-200 p-3 font-mono text-xs leading-relaxed focus:border-electric-500 focus:outline-none" />
                <p className="mt-1 text-[11px] text-slate-500">Formato: «#» títulos, **negrita**, *cursiva*, «1.» listas numeradas y «| a | b |» tablas. Se conserva al exportar.</p>
              </>
            )}
          </Card>
        </>
      }
      side={
        sel ? (
          <Card title="Diagnóstico de la sección" actions={<Engine kind="local" />}>
            <IssueList issues={issues} />
          </Card>
        ) : (
          <Card title="Análisis"><Empty icon={<Layers className="h-8 w-8" />} title="Selecciona una sección">Verás aquí las observaciones de la sección elegida.</Empty></Card>
        )
      }
    />
  );
}
