import { Feather, PenLine, SpellCheck, Link2, Repeat, FlaskConical, FileStack, GitCompare, ArrowRight, Cpu, Sparkles, ShieldCheck } from 'lucide-react';
import type { PageId } from '../nav';
import { useApp } from '../store';
import { Badge } from '../components/ui';

const TOOLS: { id: PageId; n: number; title: string; desc: string; icon: JSX.Element; engine: 'local' | 'ia' | 'ambos' }[] = [
  { id: 'humanizar', n: 1, title: 'Humanizar texto', desc: 'Redacción natural y académica en 5 estilos, conservando significado y datos.', icon: <Feather />, engine: 'ambos' },
  { id: 'mejorar', n: 2, title: 'Mejorar redacción', desc: 'Claridad, precisión y fluidez con cambios mínimos y justificados.', icon: <PenLine />, engine: 'ambos' },
  { id: 'corrector', n: 3, title: 'Revisar ortografía y gramática', desc: 'Puntuación, mayúsculas, duplicados y usos normativos de la RAE.', icon: <SpellCheck />, engine: 'ambos' },
  { id: 'coherencia', n: 4, title: 'Analizar coherencia', desc: 'Saltos entre ideas, párrafos repetidos y uso de conectores.', icon: <Link2 />, engine: 'ambos' },
  { id: 'repeticiones', n: 5, title: 'Detectar repeticiones', desc: 'Palabras, frases, estructuras y conectores repetidos.', icon: <Repeat />, engine: 'local' },
  { id: 'cientifica', n: 6, title: 'Revisar rigor científico', desc: 'Unidades, valores, variables y condiciones experimentales.', icon: <FlaskConical />, engine: 'ambos' },
  { id: 'documentos', n: 7, title: 'Documentos completos', desc: 'PDF, DOCX o TXT organizados por secciones.', icon: <FileStack />, engine: 'ambos' },
  { id: 'comparar', n: 8, title: 'Comparar versiones', desc: 'Dos columnas con cambios resaltados y control de cada modificación.', icon: <GitCompare />, engine: 'local' },
];

export function HomePage({ go }: { go: (p: PageId) => void }) {
  const { status } = useApp();
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 lg:px-6">
      <section className="relative overflow-hidden rounded-3xl bg-navy-900 px-6 py-8 text-white shadow-card sm:px-10">
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-violet-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-40 h-64 w-64 rounded-full bg-electric-500/30 blur-3xl" />
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-electric-100">Asistente de redacción académica y científica</p>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">HUMANIZE LAB</h1>
        <p className="mt-1 text-lg text-slate-200">Tu investigación, con voz propia</p>
        <p className="mt-4 max-w-2xl text-sm text-slate-300">Analiza, mejora y revisa tus textos conservando tu estilo, tu razonamiento y el rigor científico. Tú decides qué cambios aceptar.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <button onClick={() => go('humanizar')} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-electric-500 to-violet-500 px-4 py-2.5 text-sm font-semibold shadow hover:opacity-95">Empezar con un párrafo <ArrowRight className="h-4 w-4" /></button>
          <button onClick={() => go('documentos')} className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-sm font-medium hover:bg-white/10">Subir un documento</button>
        </div>
      </section>

      <div className={`mt-4 flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3 text-sm ${status?.ai ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
        {status?.ai ? <Sparkles className="h-4 w-4" /> : <Cpu className="h-4 w-4" />}
        {status === null ? 'Comprobando conexión con el servidor…' : status.ai
          ? <>IA conectada ({status.provider} · {status.model}). Todas las herramientas están disponibles.</>
          : <>Modo local: la IA no está configurada. Funcionan el análisis, las repeticiones, el comparador, las referencias, la revisión de unidades y la importación/exportación. Configura <code>ANTHROPIC_API_KEY</code> para activar la reescritura.</>}
      </div>

      <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide text-slate-500">Herramientas</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {TOOLS.map((t) => (
          <button key={t.id} onClick={() => go(t.id)} className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-card transition hover:-translate-y-0.5 hover:border-electric-500">
            <div className="mb-3 flex items-center justify-between">
              <span className="rounded-xl bg-electric-50 p-2 text-electric-600 [&>svg]:h-5 [&>svg]:w-5 group-hover:bg-gradient-to-br group-hover:from-electric-500 group-hover:to-violet-500 group-hover:text-white">{t.icon}</span>
              <span className="text-xs font-semibold text-slate-300">0{t.n}</span>
            </div>
            <h3 className="text-sm font-semibold text-navy-900">{t.title}</h3>
            <p className="mt-1 flex-1 text-xs text-slate-500">{t.desc}</p>
            <div className="mt-3">{t.engine === 'local' ? <Badge tone="green">Local</Badge> : <Badge tone="blue">Local + IA</Badge>}</div>
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold text-navy-900">Cómo funciona</h2>
          <ol className="grid gap-3 sm:grid-cols-2">
            {[
              ['Introduce tu texto', 'Pega un párrafo o sube un documento PDF, DOCX o TXT.'],
              ['Revisa el diagnóstico', 'El panel derecho muestra frases extensas, repeticiones, conectores y afirmaciones sin cita.'],
              ['Genera una propuesta', 'Elige un estilo y deja que la IA proponga mejoras justificadas.'],
              ['Decide y exporta', 'Acepta o rechaza cada cambio y descarga en DOCX, PDF o TXT.'],
            ].map(([a, b], i) => (
              <li key={a} className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-800 text-xs font-bold text-white">{i + 1}</span><div><p className="text-sm font-medium text-navy-900">{a}</p><p className="text-xs text-slate-500">{b}</p></div></li>
            ))}
          </ol>
        </div>
        <div className="rounded-2xl border border-violet-100 bg-violet-50/60 p-5">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-navy-900"><ShieldCheck className="h-4 w-4 text-violet-600" />Nuestros principios</h2>
          <ul className="space-y-1.5 text-xs text-slate-700">
            <li>• Nunca se modifican datos, valores ni resultados.</li>
            <li>• No se inventan autores, referencias ni DOI.</li>
            <li>• No se dan porcentajes de «detección de IA».</li>
            <li>• Humanizar es escribir mejor, no engañar detectores.</li>
            <li>• Siempre puedes volver al texto original.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
