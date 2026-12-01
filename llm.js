// Cliente mínimo para la API de Anthropic (Claude). La clave solo vive en el servidor.
const API_URL = (process.env.LLM_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '') + '/v1/messages';

export function llmConfig() {
  return {
    configured: Boolean(process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY.trim()),
    model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
    provider: 'Anthropic',
  };
}

export async function callLLM({ system, user, maxTokens = 8000 }) {
  const { configured, model } = llmConfig();
  if (!configured) {
    const err = new Error('No hay una API configurada. Agrega ANTHROPIC_API_KEY en el archivo .env.');
    err.status = 503;
    throw err;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 180_000);
  let res;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY.trim(),
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        system,
        messages: [{ role: 'user', content: user }],
      }),
    });
  } catch (e) {
    const err = new Error(e.name === 'AbortError' ? 'La solicitud a la IA tardó demasiado.' : 'No se pudo conectar con la API de Anthropic.');
    err.status = 502;
    throw err;
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `Error ${res.status} de la API`;
    const err = new Error(res.status === 401 ? 'La clave de API no es válida (401).' : msg);
    err.status = res.status === 401 ? 401 : 502;
    throw err;
  }
  const text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  return { text, stopReason: data.stop_reason, usage: data.usage, model: data.model };
}

/** Extrae el primer objeto JSON válido de la respuesta del modelo. */
export function parseJSON(text) {
  const cleaned = text.replace(/```(?:json)?/g, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('La IA no devolvió un formato válido.');
  return JSON.parse(cleaned.slice(start, end + 1));
}
