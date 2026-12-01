import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from './ui';
import { exportText, type ExportFormat } from '../lib/exporters';
import { useApp } from '../store';

export function ExportMenu({ text, name = 'humanize-lab', label = 'Descargar' }: { text: string; name?: string; label?: string }) {
  const { toast } = useApp();
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const run = async (f: ExportFormat) => {
    setBusy(f);
    try {
      await exportText(text, f, name);
      toast(`Archivo ${f.toUpperCase()} generado.`);
    } catch (e) {
      toast(`No se pudo exportar: ${(e as Error).message}`, 'error');
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-0.5" role="group" aria-label={label}>
      <span className="flex items-center gap-1 px-2 text-xs text-slate-500"><Download className="h-3.5 w-3.5" aria-hidden />{label}</span>
      {(['docx', 'pdf', 'txt'] as ExportFormat[]).map((f) => (
        <Button key={f} size="sm" variant="ghost" disabled={!text.trim()} loading={busy === f} onClick={() => run(f)}>{f.toUpperCase()}</Button>
      ))}
    </div>
  );
}
