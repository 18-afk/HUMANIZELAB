import { useEffect, useState } from 'react';
import { Menu, X, History, RotateCcw, Sparkles, Cpu, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { AppProvider, useApp } from './store';
import { NAV, type PageId } from './nav';
import { HomePage } from './pages/Home';
import { RewritePage } from './pages/Rewrite';
import { CorrectorPage } from './pages/Corrector';
import { CoherencePage } from './pages/Coherence';
import { RepetitionsPage } from './pages/Repetitions';
import { SciencePage } from './pages/Science';
import { ReferencesPage } from './pages/References';
import { DocumentsPage } from './pages/Documents';
import { ComparePage } from './pages/Compare';
import { MyStylePage } from './pages/MyStyle';
import { Button } from './components/ui';

function usePage(): [PageId, (p: PageId) => void] {
  const read = () => (location.hash.replace('#/', '') as PageId) || 'inicio';
  const [page, setPage] = useState<PageId>(NAV.some((n) => n.id === read()) ? read() : 'inicio');
  useEffect(() => {
    const on = () => { const p = read(); if (NAV.some((n) => n.id === p)) setPage(p); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return [page, (p) => { location.hash = `/${p}`; setPage(p); window.scrollTo({ top: 0 }); }];
}

function Sidebar({ page, go, open, close }: { page: PageId; go: (p: PageId) => void; open: boolean; close: () => void }) {
  const item = (n: (typeof NAV)[number]) => (
    <li key={n.id}>
      <button
        onClick={() => { go(n.id); close(); }}
        aria-current={page === n.id ? 'page' : undefined}
        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${page === n.id ? 'bg-white/10 font-semibold text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}
      >
        <span className={page === n.id ? 'text-electric-100' : ''}>{n.icon}</span>{n.label}
        {page === n.id && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-violet-500" />}
      </button>
    </li>
  );
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-navy-900/40 lg:hidden" onClick={close} />}
      <nav aria-label="Menú principal" className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-navy-900 px-3 py-4 transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="mb-6 flex items-center gap-2 px-2">
          <img src="/logo.svg" alt="" className="h-9 w-9" />
          <div>
            <p className="text-sm font-bold tracking-wide text-white">HUMANIZE LAB</p>
            <p className="text-[10px] text-slate-400">Tu investigación, con voz propia</p>
          </div>
          <button className="ml-auto text-slate-400 lg:hidden" aria-label="Cerrar menú" onClick={close}><X className="h-5 w-5" /></button>
        </div>
        <ul className="space-y-0.5">{NAV.filter((n) => n.group === 'main').map(item)}</ul>
        <p className="mb-1 mt-5 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Más herramientas</p>
        <ul className="space-y-0.5">{NAV.filter((n) => n.group === 'more').map(item)}</ul>
        <p className="mt-auto px-3 text-[10px] leading-relaxed text-slate-500">Tus borradores se guardan solo en este navegador.</p>
      </nav>
    </>
  );
}

function HistoryDrawer({ open, close }: { open: boolean; close: () => void }) {
  const { history, clearHistory, toast } = useApp();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-navy-900/30" onClick={close}>
      <div role="dialog" aria-label="Historial de cambios" className="h-full w-full max-w-md overflow-auto bg-white p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center gap-2">
          <History className="h-5 w-5 text-electric-600" />
          <h2 className="font-semibold text-navy-900">Historial de cambios</h2>
          <button className="ml-auto" aria-label="Cerrar" onClick={close}><X className="h-5 w-5 text-slate-500" /></button>
        </div>
        {!history.length ? <p className="text-sm text-slate-500">Aún no has aplicado cambios. Cada vez que aceptes una propuesta, quedará registrada aquí.</p> : (
          <>
            <ul className="space-y-2">
              {history.map((h) => (
                <li key={h.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                  <div className="flex items-center gap-2"><b className="text-navy-900">{h.tool}</b><span className="text-slate-500">· {h.action}</span><span className="ml-auto text-slate-400">{new Date(h.at).toLocaleString('es')}</span></div>
                  <p className="mt-1 line-clamp-2 font-serif text-slate-600">{h.after.slice(0, 200)}</p>
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" icon={<RotateCcw className="h-3 w-3" />} onClick={() => navigator.clipboard.writeText(h.before).then(() => toast('Versión anterior copiada al portapapeles.'))}>Copiar versión anterior</Button>
                    <Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(h.after).then(() => toast('Versión copiada.'))}>Copiar esta versión</Button>
                  </div>
                </li>
              ))}
            </ul>
            <Button className="mt-4" size="sm" variant="danger" onClick={clearHistory}>Borrar historial</Button>
          </>
        )}
      </div>
    </div>
  );
}

function Toasts() {
  const { toasts } = useApp();
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(92vw,380px)] flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} className={`pointer-events-auto flex items-start gap-2 rounded-xl px-3 py-2 text-sm shadow-lg ${t.kind === 'error' ? 'bg-rose-600 text-white' : t.kind === 'info' ? 'bg-navy-800 text-white' : 'bg-emerald-600 text-white'}`}>
          {t.kind === 'error' ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> : t.kind === 'info' ? <Info className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
          {t.text}
        </div>
      ))}
    </div>
  );
}

function Shell() {
  const [page, go] = usePage();
  const [menu, setMenu] = useState(false);
  const [hist, setHist] = useState(false);
  const { status } = useApp();
  const current = NAV.find((n) => n.id === page)!;
  const views: Record<PageId, JSX.Element> = {
    inicio: <HomePage go={go} />,
    humanizar: <RewritePage key="h" task="humanize" />,
    mejorar: <RewritePage key="m" task="improve" />,
    corrector: <CorrectorPage />,
    coherencia: <CoherencePage />,
    repeticiones: <RepetitionsPage />,
    cientifica: <SciencePage />,
    referencias: <ReferencesPage />,
    documentos: <DocumentsPage />,
    comparar: <ComparePage />,
    estilo: <MyStylePage />,
  };
  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar page={page} go={go} open={menu} close={() => setMenu(false)} />
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/85 px-4 py-2.5 backdrop-blur">
          <button className="rounded-lg p-1.5 text-navy-800 hover:bg-slate-100 lg:hidden" aria-label="Abrir menú" onClick={() => setMenu(true)}><Menu className="h-5 w-5" /></button>
          <span className="text-sm font-medium text-slate-600">{current.label}</span>
          <div className="ml-auto flex items-center gap-2">
            <span title={status?.ai ? `Modelo: ${status.model}` : 'Configura ANTHROPIC_API_KEY en el servidor'} className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium sm:inline-flex ${status?.ai ? 'bg-violet-50 text-violet-700' : 'bg-slate-100 text-slate-600'}`}>
              {status?.ai ? <Sparkles className="h-3.5 w-3.5" /> : <Cpu className="h-3.5 w-3.5" />}
              {status === null ? 'Conectando…' : status.ai ? 'IA conectada' : 'Modo local (sin IA)'}
            </span>
            <Button size="sm" variant="ghost" icon={<History className="h-4 w-4" />} onClick={() => setHist(true)}>Historial</Button>
          </div>
        </header>
        <main>{views[page]}</main>
      </div>
      <HistoryDrawer open={hist} close={() => setHist(false)} />
      <Toasts />
    </div>
  );
}

export default function App() {
  return <AppProvider><Shell /></AppProvider>;
}
