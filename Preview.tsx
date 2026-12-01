import { parseBlocks, type Run } from '../lib/markup';

const R = ({ runs }: { runs: Run[] }) => <>{runs.map((r, i) => (r.bold && r.italic ? <b key={i}><i>{r.text}</i></b> : r.bold ? <b key={i}>{r.text}</b> : r.italic ? <i key={i}>{r.text}</i> : <span key={i}>{r.text}</span>))}</>;

/** Vista previa con formato (títulos, negritas, cursivas, listas y tablas). */
export function Preview({ text }: { text: string }) {
  const blocks = parseBlocks(text);
  return (
    <div className="space-y-3 font-serif text-[15px] leading-relaxed text-slate-800">
      {blocks.map((b, i) => {
        if (b.type === 'heading') {
          const cls = ['text-2xl', 'text-xl', 'text-lg', 'text-base', 'text-base', 'text-base'][b.level - 1];
          return <p key={i} role="heading" aria-level={b.level} className={`${cls} pt-2 font-sans font-semibold text-navy-900`}><R runs={b.runs} /></p>;
        }
        if (b.type === 'list') return <p key={i} className="pl-6 -indent-4"><span className="mr-2 text-slate-500">{b.ordered ? b.marker : '•'}</span><R runs={b.runs} /></p>;
        if (b.type === 'table')
          return (
            <div key={i} className="overflow-x-auto">
              <table className="min-w-full border-collapse text-sm">
                <tbody>
                  {b.rows.map((row, ri) => (
                    <tr key={ri} className={ri === 0 ? 'bg-slate-100 font-semibold' : ''}>
                      {row.map((c, ci) => <td key={ci} className="border border-slate-300 px-2 py-1"><R runs={c} /></td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        return <p key={i} className="text-justify"><R runs={b.runs} /></p>;
      })}
    </div>
  );
}
