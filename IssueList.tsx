import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { Issue } from '../engine/analysis';
import { Badge, Empty } from './ui';

const SEV = { alta: 'red', media: 'amber', baja: 'slate' } as const;
export const SEV_MARK = { alta: 'bg-rose-100 text-rose-900', media: 'bg-amber-100 text-amber-900', baja: 'bg-electric-50 text-navy-900' } as const;

export function IssueList({ issues, activeId, onSelect, emptyText = 'No se encontraron problemas con las reglas locales.' }: { issues: Issue[]; activeId?: string | null; onSelect?: (id: string) => void; emptyText?: string }) {
  if (!issues.length) return <Empty icon={<CheckCircle2 className="h-8 w-8" />} title="Sin observaciones">{emptyText}</Empty>;
  const groups = issues.reduce<Record<string, number>>((acc, i) => ((acc[i.category] = (acc[i.category] || 0) + 1), acc), {});
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1">
        {Object.entries(groups).map(([k, v]) => <Badge key={k}>{k}: {v}</Badge>)}
      </div>
      <ul className="space-y-2">
        {issues.map((i) => (
          <li key={i.id}>
            <button
              onClick={() => onSelect?.(i.id)}
              className={`w-full rounded-xl border p-3 text-left transition hover:border-electric-500 ${activeId === i.id ? 'border-electric-500 bg-electric-50/50' : 'border-slate-200 bg-white'}`}
            >
              <div className="mb-1 flex flex-wrap items-center gap-1.5">
                <AlertTriangle className={`h-3.5 w-3.5 ${i.severity === 'alta' ? 'text-rose-500' : i.severity === 'media' ? 'text-amber-500' : 'text-slate-400'}`} aria-hidden />
                <span className="text-xs font-semibold text-navy-900">{i.category}</span>
                <Badge tone={SEV[i.severity]}>{i.severity}</Badge>
                <Badge tone={i.source === 'ia' ? 'violet' : 'green'}>{i.source === 'ia' ? 'IA' : 'Local'}</Badge>
              </div>
              {i.excerpt && <p className="mb-1 line-clamp-2 font-serif text-xs italic text-slate-600">“{i.excerpt}”</p>}
              <p className="text-xs text-slate-700">{i.message}</p>
              {i.suggestion && <p className="mt-1 text-xs text-electric-700">→ {i.suggestion}</p>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Convierte observaciones de la IA (con fragmentos) en Issues ubicados en el texto. */
export function aiIssues(text: string, items: { type?: string; category?: string; severity?: string; excerpt?: string; description?: string; observation?: string; suggestion?: string; question?: string }[]): import('../engine/analysis').Issue[] {
  return (items || []).map((o, k) => {
    const ex = (o.excerpt || '').trim();
    let start = ex ? text.indexOf(ex) : -1;
    if (start < 0 && ex.length > 30) start = text.indexOf(ex.slice(0, 30));
    const sev = (['alta', 'media', 'baja'].includes(o.severity || '') ? o.severity : 'media') as 'alta' | 'media' | 'baja';
    return {
      id: `ia${k}`,
      category: o.type || o.category || 'Observación',
      severity: sev,
      start: Math.max(0, start),
      end: start >= 0 ? start + ex.length : 0,
      excerpt: ex,
      message: o.description || o.observation || '',
      suggestion: o.suggestion || o.question,
      source: 'ia' as const,
    };
  });
}
