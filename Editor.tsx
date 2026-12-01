import { useRef, useState } from 'react';
import { Upload, Undo2, Redo2, Copy, Trash2, FileText } from 'lucide-react';
import { Button } from './ui';
import { importFile } from '../lib/importers';
import { useApp } from '../store';
import { countWords } from '../engine/text';

export interface DraftApi {
  text: string; type: (t: string) => void; commit: (t: string) => void;
  canUndo: boolean; canRedo: boolean; undo: () => void; redo: () => void;
}

export function Editor({ draft, label, placeholder, example, rows = 12, allowFiles = true }: { draft: DraftApi; label: string; placeholder?: string; example?: string; rows?: number; allowFiles?: boolean }) {
  const { toast, status } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const chars = draft.text.length;
  const limit = status?.maxChars || 20000;

  async function onFile(f?: File) {
    if (!f) return;
    setLoading(true);
    try {
      const { text, warnings } = await importFile(f);
      if (!text.trim()) throw new Error(warnings[0] || 'El archivo no contiene texto.');
      draft.commit(text);
      toast(`"${f.name}" cargado (${countWords(text).toLocaleString('es')} palabras).`);
      warnings.forEach((w) => toast(w, 'info'));
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setLoading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <div
      className="rounded-2xl border border-slate-200 bg-white shadow-card focus-within:border-electric-500"
      onDragOver={(e) => allowFiles && e.preventDefault()}
      onDrop={(e) => { if (!allowFiles) return; e.preventDefault(); onFile(e.dataTransfer.files[0]); }}
    >
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-100 px-2 py-1.5">
        <span className="px-1 text-xs font-semibold text-navy-900">{label}</span>
        <div className="ml-auto flex flex-wrap items-center gap-1">
          {allowFiles && (
            <>
              <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,.md" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
              <Button size="sm" variant="ghost" loading={loading} icon={<Upload className="h-3.5 w-3.5" />} onClick={() => fileRef.current?.click()}>Cargar archivo</Button>
            </>
          )}
          {example && !draft.text && (
            <Button size="sm" variant="ghost" icon={<FileText className="h-3.5 w-3.5" />} onClick={() => draft.commit(example)}>Usar ejemplo</Button>
          )}
          <Button size="sm" variant="ghost" aria-label="Deshacer" title="Deshacer" disabled={!draft.canUndo} onClick={draft.undo} icon={<Undo2 className="h-3.5 w-3.5" />} />
          <Button size="sm" variant="ghost" aria-label="Rehacer" title="Rehacer" disabled={!draft.canRedo} onClick={draft.redo} icon={<Redo2 className="h-3.5 w-3.5" />} />
          <Button size="sm" variant="ghost" aria-label="Copiar" title="Copiar" disabled={!draft.text} onClick={() => navigator.clipboard.writeText(draft.text).then(() => toast('Texto copiado.'))} icon={<Copy className="h-3.5 w-3.5" />} />
          <Button size="sm" variant="ghost" aria-label="Limpiar" title="Limpiar" disabled={!draft.text} onClick={() => draft.commit('')} icon={<Trash2 className="h-3.5 w-3.5" />} />
        </div>
      </div>
      <textarea
        aria-label={label}
        value={draft.text}
        onChange={(e) => draft.type(e.target.value)}
        onBlur={() => undefined}
        placeholder={placeholder || 'Pega aquí tu texto o arrastra un archivo PDF, DOCX o TXT…'}
        rows={rows}
        spellCheck
        lang="es"
        className="block w-full resize-y rounded-b-2xl bg-transparent px-4 py-3 font-serif text-[15px] leading-relaxed text-slate-800 placeholder:font-sans placeholder:text-slate-400 focus:outline-none"
      />
      <div className="flex justify-between border-t border-slate-100 px-4 py-1.5 text-[11px] text-slate-500">
        <span>{countWords(draft.text).toLocaleString('es')} palabras · {chars.toLocaleString('es')} caracteres</span>
        {chars > limit && <span className="font-medium text-amber-700">Supera el límite de {limit.toLocaleString('es')} caracteres para la IA: trabaja por secciones o párrafos.</span>}
        <span className="hidden sm:inline">Borrador guardado automáticamente</span>
      </div>
    </div>
  );
}
