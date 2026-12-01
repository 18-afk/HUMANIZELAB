import { useEffect, useMemo, useState } from 'react';
import { Check, X, Copy, RotateCcw, CheckCheck, XCircle, ShieldAlert, ArrowRightLeft } from 'lucide-react';
import { buildText, computeDiff, numberGuard, type Change, type ChangeKind, type Decision } from '../engine/diff';
import { Badge, Button } from './ui';
import { ExportMenu } from './ExportMenu';
import { useApp } from '../store';

const KIND_TONE: Record<ChangeKind, 'blue' | 'violet' | 'amber' | 'green' | 'red' | 'slate'> = {
  'valor numérico': 'red',
  sustitución: 'blue', eliminación: 'red', adición: 'green', puntuación: 'slate', ortografía: 'amber', conector: 'violet', reorganización: 'violet',
};

/**
 * Comparador de dos columnas. El usuario decide cada cambio.
 * onApply recibe el texto final (cambios aceptados + pendientes, salvo que se rechacen).
 */
export function Comparator({ original, revised, onApply, applyLabel = 'Aplicar al texto', fileName = 'version-corregida', reasons }: {
  original: string; revised: string; onApply?: (text: string) => void; applyLabel?: string; fileName?: string; reasons?: { original: string; revised: string; reason: string }[];
}) {
  const { toast } = useApp();
  const base = useMemo(() => computeDiff(original, revised), [original, revised]);
  const [changes, setChanges] = useState<Change[]>(base.changes);
  const [active, setActive] = useState<number | null>(null);
  const [filter, setFilter] = useState<ChangeKind | 'todos'>('todos');
  useEffect(() => { setChanges(base.changes); setActive(null); }, [base]);

  const finalText = useMemo(() => buildText(base.segments, changes), [base.segments, changes]);
  const guard = useMemo(() => numberGuard(original, finalText), [original, finalText]);
  const set = (id: number, d: Decision) => setChanges((cs) => cs.map((c) => (c.id === id ? { ...c, decision: d } : c)));
  const setAll = (d: Decision) => setChanges((cs) => cs.map((c) => ({ ...c, decision: d })));
  const counts = changes.reduce<Record<string, number>>((a, c) => ((a[c.kind] = (a[c.kind] || 0) + 1), a), {});
  const decided = changes.filter((c) => c.decision !== 'pendiente').length;
  const reasonFor = (c: Change) => reasons?.find((r) => (r.revised && c.added.includes(r.revised.trim().slice(0, 25))) || (r.original && c.removed.includes(r.original.trim().slice(0, 25))) || (r.revised && r.revised.includes(c.added.trim()) && c.added.trim().length > 3))?.reason;

  if (!changes.length) {
    return <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">Las dos versiones son idénticas: no hay cambios que revisar.</div>;
  }

  const left = base.segments.map((s, i) => {
    if (s.type === 'same') return <span key={i}>{s.text}</span>;
    const c = changes[s.id!];
    if (!c.removed) return null;
    const dim = c.decision === 'rechazado';
    return (
      <span key={i} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setActive(c.id)} onClick={() => setActive(c.id)} className={`cursor-pointer rounded px-0.5 ${dim ? 'bg-slate-100 text-slate-800' : 'bg-rose-100 text-rose-800 line-through decoration-rose-400'} ${active === c.id ? 'ring-2 ring-electric-500' : ''}`}>
        {c.removed}
      </span>
    );
  });
  const right = base.segments.map((s, i) => {
    if (s.type === 'same') return <span key={i}>{s.text}</span>;
    const c = changes[s.id!];
    const shown = c.decision === 'rechazado' ? c.removed : c.added;
    if (!shown) return active === c.id ? <span key={i} className="mx-0.5 inline-block h-4 w-1 rounded bg-electric-500 align-middle" /> : null;
    const cls = c.decision === 'rechazado' ? 'bg-slate-100 text-slate-700' : c.decision === 'aceptado' ? 'bg-emerald-200 text-emerald-900' : 'bg-emerald-100 text-emerald-900';
    return (
      <span key={i} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setActive(c.id)} onClick={() => setActive(c.id)} className={`cursor-pointer rounded px-0.5 ${cls} ${active === c.id ? 'ring-2 ring-electric-500' : ''}`}>
        {shown}
      </span>
    );
  });

  const sel = active !== null ? changes[active] : null;
  const list = changes.filter((c) => filter === 'todos' || c.kind === filter);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="success" icon={<CheckCheck className="h-3.5 w-3.5" />} onClick={() => setAll('aceptado')}>Aceptar todos</Button>
        <Button size="sm" variant="danger" icon={<XCircle className="h-3.5 w-3.5" />} onClick={() => setAll('rechazado')}>Rechazar todos</Button>
        <Button size="sm" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => setAll('pendiente')}>Restablecer decisiones</Button>
        <Button size="sm" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => navigator.clipboard.writeText(finalText).then(() => toast('Versión final copiada.'))}>Copiar</Button>
        <ExportMenu text={finalText} name={fileName} />
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
        <span>{changes.length} cambios · {decided} revisados ·</span>
        <button onClick={() => setFilter('todos')} className={filter === 'todos' ? 'font-semibold text-electric-700' : ''}>todos</button>
        {Object.entries(counts).map(([k, v]) => (
          <button key={k} onClick={() => setFilter(k as ChangeKind)} className={filter === k ? 'outline outline-1 outline-electric-500 rounded-full' : ''}>
            <Badge tone={KIND_TONE[k as ChangeKind]}>{k}: {v}</Badge>
          </button>
        ))}
      </div>

      {!guard.ok && (
        <div role="alert" className="flex gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div>
            <b>Verificación de datos numéricos:</b> la versión nueva no conserva exactamente los números del original.
            {guard.missing.length > 0 && <> Faltan: <b>{guard.missing.join(', ')}</b>.</>}
            {guard.added.length > 0 && <> Nuevos: <b>{guard.added.join(', ')}</b>.</>} Revisa esos cambios o recházalos antes de aplicar.
          </div>
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-3 py-2 text-xs font-semibold text-slate-600">Texto original</div>
          <div className="max-h-[480px] overflow-auto whitespace-pre-wrap px-4 py-3 font-serif text-[15px] leading-relaxed text-slate-800">{left}</div>
        </div>
        <div className="rounded-xl border border-electric-100 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2 text-xs font-semibold text-slate-600">
            <span>Texto mejorado (vista final)</span>
            <span className="flex gap-2 font-normal"><span className="rounded bg-emerald-100 px-1">nuevo</span><span className="rounded bg-rose-100 px-1 line-through">eliminado</span></span>
          </div>
          <div className="max-h-[480px] overflow-auto whitespace-pre-wrap px-4 py-3 font-serif text-[15px] leading-relaxed text-slate-800">{right}</div>
        </div>
      </div>

      {sel && (
        <div className="sticky bottom-2 z-10 rounded-xl border border-electric-500 bg-white p-3 shadow-lg">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <ArrowRightLeft className="h-4 w-4 text-electric-500" aria-hidden />
            <span className="text-xs font-semibold">Cambio {sel.id + 1} de {changes.length}</span>
            <Badge tone={KIND_TONE[sel.kind]}>{sel.kind}</Badge>
            <Badge tone={sel.decision === 'aceptado' ? 'green' : sel.decision === 'rechazado' ? 'red' : 'slate'}>{sel.decision}</Badge>
            <button className="ml-auto text-xs text-slate-500 hover:text-navy-800" onClick={() => setActive(null)}>Cerrar</button>
          </div>
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            <p className="rounded-lg bg-rose-50 px-2 py-1 font-serif text-rose-900">{sel.removed.trim() || <i className="text-slate-400">(nada)</i>}</p>
            <p className="rounded-lg bg-emerald-50 px-2 py-1 font-serif text-emerald-900">{sel.added.trim() || <i className="text-slate-400">(eliminado)</i>}</p>
          </div>
          {reasonFor(sel) && <p className="mt-2 text-xs text-slate-600"><b>Motivo:</b> {reasonFor(sel)}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="success" icon={<Check className="h-3.5 w-3.5" />} onClick={() => { set(sel.id, 'aceptado'); setActive(sel.id + 1 < changes.length ? sel.id + 1 : null); }}>Aceptar</Button>
            <Button size="sm" variant="danger" icon={<X className="h-3.5 w-3.5" />} onClick={() => { set(sel.id, 'rechazado'); setActive(sel.id + 1 < changes.length ? sel.id + 1 : null); }}>Rechazar</Button>
          </div>
        </div>
      )}

      <details className="rounded-xl border border-slate-200 bg-white">
        <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-slate-700">Lista de cambios ({list.length})</summary>
        <ul className="max-h-72 divide-y divide-slate-100 overflow-auto">
          {list.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-xs">
              <button onClick={() => setActive(c.id)} className="flex min-w-0 flex-1 flex-wrap items-center gap-1 text-left">
                <Badge tone={KIND_TONE[c.kind]}>{c.kind}</Badge>
                <span className="truncate font-serif text-rose-700 line-through">{c.removed.trim().slice(0, 60)}</span>
                <span className="text-slate-400">→</span>
                <span className="truncate font-serif text-emerald-700">{c.added.trim().slice(0, 60)}</span>
              </button>
              <span className="flex gap-1">
                <button aria-label="Aceptar cambio" onClick={() => set(c.id, 'aceptado')} className={`rounded p-1 ${c.decision === 'aceptado' ? 'bg-emerald-600 text-white' : 'text-emerald-700 hover:bg-emerald-50'}`}><Check className="h-3.5 w-3.5" /></button>
                <button aria-label="Rechazar cambio" onClick={() => set(c.id, 'rechazado')} className={`rounded p-1 ${c.decision === 'rechazado' ? 'bg-rose-600 text-white' : 'text-rose-700 hover:bg-rose-50'}`}><X className="h-3.5 w-3.5" /></button>
              </span>
            </li>
          ))}
        </ul>
      </details>

      <div className="flex flex-wrap gap-2">
        {onApply && <Button variant="primary" icon={<Check className="h-4 w-4" />} onClick={() => onApply(finalText)}>{applyLabel}</Button>}
        {onApply && <Button icon={<RotateCcw className="h-4 w-4" />} onClick={() => onApply(original)}>Volver al texto original</Button>}
      </div>
      <p className="text-[11px] text-slate-500">Los cambios pendientes se incluyen en la versión final; rechaza los que no quieras conservar. Haz clic en cualquier fragmento resaltado para revisarlo.</p>
    </div>
  );
}
