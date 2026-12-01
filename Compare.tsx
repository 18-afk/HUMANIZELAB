import { useState } from 'react';
import { GitCompare, ArrowRightLeft } from 'lucide-react';
import { Workspace } from '../components/Layout';
import { Editor } from '../components/Editor';
import { Comparator } from '../components/Comparator';
import { Button, Card, Engine, Hint } from '../components/ui';
import { useApp, useDraft } from '../store';

export function ComparePage() {
  const a = useDraft('compare-a');
  const b = useDraft('compare-b');
  const { toast } = useApp();
  const [shown, setShown] = useState<{ a: string; b: string } | null>(null);
  return (
    <Workspace
      title="Comparar versiones"
      description="Pega dos versiones de un texto para ver qué cambió: palabras eliminadas, frases reorganizadas, correcciones y cambios de conectores. Decide qué conservar."
      icon={<GitCompare className="h-5 w-5" />}
      badges={<Engine kind="local" />}
      main={
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Editor draft={a} label="Versión original" rows={10} />
            <Editor draft={b} label="Versión nueva" rows={10} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon={<GitCompare className="h-4 w-4" />} disabled={!a.text.trim() || !b.text.trim()} onClick={() => setShown({ a: a.text, b: b.text })}>Comparar</Button>
            <Button icon={<ArrowRightLeft className="h-4 w-4" />} onClick={() => { const t = a.text; a.commit(b.text); b.commit(t); }}>Intercambiar</Button>
          </div>
          <Hint>La comparación se hace palabra por palabra en tu navegador. Nada se envía a la IA.</Hint>
          {shown && (
            <Card title="Resultado de la comparación">
              <Comparator original={shown.a} revised={shown.b} applyLabel="Usar como versión final" onApply={(t) => { b.commit(t); setShown(null); toast('La versión final quedó en «Versión nueva».'); }} />
            </Card>
          )}
        </>
      }
    />
  );
}
