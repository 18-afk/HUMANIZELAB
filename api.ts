// Cliente del backend. La clave de API nunca llega al navegador.
export interface AIStatus { ai: boolean; model: string | null; provider: string; maxChars: number }

export async function getStatus(): Promise<AIStatus> {
  try {
    const r = await fetch('/api/status');
    if (!r.ok) throw new Error();
    return await r.json();
  } catch {
    return { ai: false, model: null, provider: 'Anthropic', maxChars: 20000 };
  }
}

export type AITask = 'humanize' | 'improve' | 'grammar' | 'analyze' | 'coherence' | 'scientific' | 'references' | 'style';

export async function runAI<T = any>(task: AITask, body: { text: string; style?: string; profile?: string; extra?: string }): Promise<{ data: T; truncated: boolean }> {
  let r: Response;
  try {
    r = await fetch(`/api/ai/${task}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error('No se pudo conectar con el servidor de HUMANIZE LAB. ¿Está ejecutándose el backend?');
  }
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(json.error || `Error ${r.status}`);
  return json;
}
