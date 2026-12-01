import { Fragment, useEffect, useRef } from 'react';

export interface Mark { id: string; start: number; end: number; className: string; title?: string }

/** Muestra el texto con fragmentos resaltados (sin superposiciones). */
export function HighlightedText({ text, marks, activeId, onSelect, className = '' }: { text: string; marks: Mark[]; activeId?: string | null; onSelect?: (id: string) => void; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!activeId) return;
    ref.current?.querySelector(`[data-mark="${CSS.escape(activeId)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [activeId]);
  const sorted = [...marks].filter((m) => m.end > m.start).sort((a, b) => a.start - b.start || b.end - a.end);
  const parts: JSX.Element[] = [];
  let pos = 0;
  for (const m of sorted) {
    if (m.start < pos) continue;
    if (m.start > pos) parts.push(<Fragment key={`t${pos}`}>{text.slice(pos, m.start)}</Fragment>);
    parts.push(
      <mark
        key={m.id}
        data-mark={m.id}
        title={m.title}
        onClick={() => onSelect?.(m.id)}
        className={`cursor-pointer rounded px-0.5 ${m.className} ${activeId === m.id ? 'ring-2 ring-electric-500' : ''}`}
      >
        {text.slice(m.start, m.end)}
      </mark>,
    );
    pos = m.end;
  }
  parts.push(<Fragment key="end">{text.slice(pos)}</Fragment>);
  return <div ref={ref} className={`whitespace-pre-wrap font-serif text-[15px] leading-relaxed text-slate-800 ${className}`}>{parts}</div>;
}
