import { useState } from 'react';
import { UserRound, Sparkles, Trash2, BarChart3 } from 'lucide-react';
import { Workspace } from '../components/Layout';
import { Editor } from '../components/Editor';
import { AINotice, Badge, Button, Card, Empty, Engine, ErrorBox, Hint, Stat } from '../components/ui';
import { buildProfile, profileToPrompt } from '../engine/style';
import { countWords } from '../engine/text';
import { runAI } from '../lib/api';
import { useApp, useDraft } from '../store';

interface StyleAI { description: string; traits: { name: string; value: string }[]; keep: string[]; improve: string[] }

export function MyStylePage() {
  const samples = useDraft('style-samples');
  const { profile, setProfile, useProfile, setUseProfile, status, toast } = useApp();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ai, setAi] = useState<StyleAI | null>(null);
  const n = countWords(samples.text);

  function build() {
    const p = buildProfile(samples.text);
    setProfile({ ...p, aiDescription: profile?.aiDescription });
    toast('Perfil de estilo guardado en este navegador.');
  }
  async function describe() {
    setLoading(true); setError(null);
    try {
      const { data } = await runAI<StyleAI>('style', { text: samples.text.slice(0, 15000) });
      setAi(data);
      const base = profile || buildProfile(samples.text);
      setProfile({ ...base, aiDescription: data.description });
      toast('Descripción de estilo añadida al perfil.');
    } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }

  return (
    <Workspace
      title="Mi estilo de escritura"
      description="Proporciona textos que hayas escrito tú. HUMANIZE LAB analiza tus rasgos de estilo y los usa para orientar las propuestas, conservando tu voz sin copiar errores."
      icon={<UserRound className="h-5 w-5" />}
      badges={<><Engine kind="local" /><Engine kind="ia" /></>}
      main={
        <>
          <AINotice />
          <Editor draft={samples} label="Muestras de tus textos" placeholder="Pega uno o varios textos escritos por ti (idealmente más de 300 palabras en total)…" rows={12} />
          {n > 0 && n < 150 && <p className="text-xs text-amber-700">Con menos de 150 palabras el perfil será poco representativo.</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon={<BarChart3 className="h-4 w-4" />} disabled={n < 30} onClick={build}>Analizar mi estilo</Button>
            <Button variant="ai" icon={<Sparkles className="h-4 w-4" />} disabled={n < 30 || !status?.ai} loading={loading} onClick={describe}>Descripción detallada con IA</Button>
          </div>
          <ErrorBox error={error} />
          <Hint>Tus muestras y tu perfil se guardan solo en este navegador. Al usar la IA, se envía únicamente un resumen del perfil junto al texto que quieras mejorar.</Hint>
          {ai && (
            <Card title="Descripción de tu estilo" actions={<Engine kind="ia" />}>
              <p className="mb-3 text-sm text-slate-700">{ai.description}</p>
              <dl className="grid gap-2 sm:grid-cols-2">{ai.traits.map((t, k) => <div key={k} className="rounded-xl bg-slate-50 p-2 text-xs"><dt className="font-semibold">{t.name}</dt><dd className="text-slate-600">{t.value}</dd></div>)}</dl>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 text-xs">
                <div><p className="mb-1 font-semibold text-emerald-700">Conservar</p><ul className="list-disc pl-4">{ai.keep.map((x, k) => <li key={k}>{x}</li>)}</ul></div>
                <div><p className="mb-1 font-semibold text-amber-700">Podría mejorar</p><ul className="list-disc pl-4">{ai.improve.map((x, k) => <li key={k}>{x}</li>)}</ul></div>
              </div>
            </Card>
          )}
        </>
      }
      side={
        profile ? (
          <Card title="Tu perfil" subtitle={`Basado en ${profile.sampleWords} palabras`} actions={<Button size="sm" variant="danger" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => { setProfile(null); setAi(null); toast('Perfil eliminado.'); }}>Eliminar</Button>}>
            <label className="mb-3 flex items-center gap-2 rounded-xl bg-electric-50 p-2 text-xs text-navy-800">
              <input type="checkbox" checked={useProfile} onChange={(e) => setUseProfile(e.target.checked)} className="h-4 w-4 accent-electric-600" />
              Usar mi estilo en las propuestas de redacción
            </label>
            <div className="grid grid-cols-2 gap-2">
              <Stat label="Palabras/oración" value={profile.avgSentence} hint={`Rango típico ${profile.sentenceRange.join('–')}`} />
              <Stat label="Variedad léxica" value={`${profile.lexicalDiversity} %`} />
              <Stat label="Formalidad" value={profile.formality} />
              <Stat label="Tecnicismo" value={profile.technicality} />
            </div>
            <div className="mt-3 space-y-2 text-xs">
              <p><b>Construcción:</b> {profile.directness}</p>
              <p><b>Persona gramatical:</b> {profile.person}</p>
              {profile.topConnectors.length > 0 && <div><b>Conectores habituales:</b><div className="mt-1 flex flex-wrap gap-1">{profile.topConnectors.map((c) => <Badge key={c} tone="violet">{c}</Badge>)}</div></div>}
              {profile.vocabulary.length > 0 && <div><b>Vocabulario frecuente:</b><div className="mt-1 flex flex-wrap gap-1">{profile.vocabulary.map((c) => <Badge key={c} tone="blue">{c}</Badge>)}</div></div>}
            </div>
            <details className="mt-3 text-xs"><summary className="cursor-pointer text-slate-500">Ver guía que se envía a la IA</summary><pre className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 p-2 font-sans text-[11px]">{profileToPrompt(profile)}</pre></details>
          </Card>
        ) : (
          <Card title="Tu perfil"><Empty icon={<UserRound className="h-8 w-8" />} title="Aún no tienes perfil">Pega tus textos y pulsa «Analizar mi estilo».</Empty></Card>
        )
      }
    />
  );
}
