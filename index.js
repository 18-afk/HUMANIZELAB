import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { callLLM, llmConfig, parseJSON } from './llm.js';
import { TASKS, buildUserMessage } from './prompts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 8787;
const MAX_CHARS = Number(process.env.MAX_CHARS) || 20000;

app.use(express.json({ limit: '1mb' }));

// Limitador simple por IP: 30 solicitudes de IA por minuto
const hits = new Map();
function rateLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip;
  const list = (hits.get(key) || []).filter((t) => now - t < 60_000);
  if (list.length >= 30) return res.status(429).json({ error: 'Demasiadas solicitudes. Espera un minuto.' });
  list.push(now);
  hits.set(key, list);
  next();
}

app.get('/api/status', (_req, res) => {
  const cfg = llmConfig();
  res.json({ ai: cfg.configured, model: cfg.configured ? cfg.model : null, provider: cfg.provider, maxChars: MAX_CHARS });
});

app.post('/api/ai/:task', rateLimit, async (req, res) => {
  const task = TASKS[req.params.task];
  if (!task) return res.status(404).json({ error: 'Tarea desconocida.' });
  const { text, style, profile, extra } = req.body || {};
  if (typeof text !== 'string' || !text.trim()) return res.status(400).json({ error: 'No hay texto para procesar.' });
  if (text.length > MAX_CHARS) {
    return res.status(413).json({ error: `El texto supera el límite de ${MAX_CHARS.toLocaleString('es')} caracteres. Trabaja por secciones o párrafos.` });
  }
  const cfg = task({ style, profile: typeof profile === 'string' ? profile.slice(0, 3000) : '' });
  try {
    const out = await callLLM({
      system: `${cfg.system}\n\n${cfg.instructions}`,
      user: buildUserMessage(text, typeof extra === 'string' ? extra.slice(0, 5000) : ''),
      maxTokens: Math.min(16000, 2000 + Math.ceil(text.length / 1.5)),
    });
    let data;
    try {
      data = parseJSON(out.text);
    } catch {
      return res.status(502).json({ error: 'La IA devolvió una respuesta incompleta o con formato inválido. Intenta con un fragmento más corto.' });
    }
    res.json({ data, model: out.model, truncated: out.stopReason === 'max_tokens' });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || 'Error interno.' });
  }
});

// En producción el mismo servidor entrega la interfaz compilada
const dist = path.join(__dirname, '..', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(PORT, () => {
  const cfg = llmConfig();
  console.log(`HUMANIZE LAB backend en http://localhost:${PORT}`);
  console.log(cfg.configured ? `IA activa: ${cfg.provider} · ${cfg.model}` : 'IA no configurada: solo funciones locales (agrega ANTHROPIC_API_KEY en .env).');
});
