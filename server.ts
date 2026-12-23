import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

// Shared Gemini client for text + search grounding
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta client for Gemini 3.8 TTS
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const VOICE_MAP: Record<string, string> = {
  pbp: 'Fenrir',
  analyst: 'Kore',
  hint: 'Zephyr',
  Fenrir: 'Fenrir',
  Puck: 'Puck',
  Kore: 'Kore',
  Zephyr: 'Zephyr',
  Charon: 'Charon',
};

const STYLE_MAP: Record<string, string> = {
  pbp: 'Warm, natural, energetic minor-league baseball radio broadcaster with human cadence',
  analyst: 'Clear, articulate, friendly sports business analyst speaking naturally in a broadcast booth',
  hint: 'Calm, encouraging executive coach speaking clearly and naturally',
};

const app = express();
app.use(express.json({ limit: '1mb' }));

app.post('/api/tts', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini TTS is not configured on this server (missing GEMINI_API_KEY).',
      });
      return;
    }

    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const persona = typeof req.body?.persona === 'string' ? req.body.persona : 'pbp';
    const requestedVoice = typeof req.body?.voice === 'string' ? req.body.voice : '';
    const requestedStyle = typeof req.body?.style === 'string' ? req.body.style.trim() : '';

    if (!rawText) {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }

    const text = rawText.slice(0, 420);
    const voice = VOICE_MAP[requestedVoice] || VOICE_MAP[persona] || 'Fenrir';
    const style = (requestedStyle || STYLE_MAP[persona] || STYLE_MAP.pbp).slice(0, 180);

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'en-US',
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'TTS model returned no audio data.' });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
      voice,
      style,
      model: 'gemini-3.8-flash-lite-tts',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'TTS generation failed.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/indy-events', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Live Indianapolis event search is not configured on this server (missing GEMINI_API_KEY).',
      });
      return;
    }

    const focus = typeof req.body?.focus === 'string' && req.body.focus.trim()
      ? req.body.focus.trim().slice(0, 140)
      : 'downtown sports, conventions, festivals, and road closures';

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `List 5 real major upcoming or annual Indianapolis events affecting Victory Field (501 W. Maryland St., downtown Indianapolis) focusing on: ${focus}. For each event give: event name, typical/confirmed dates, venue, expected downtown crowd/traffic impact, and 1 smart tip for a ballpark owner competing or partnering with it. Keep it concise in plain bullet points.`,
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const sources: Array<{ url: string; title?: string }> = [];
    const seen = new Set<string>();
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
                seen.add(ann.url);
                sources.push({ url: ann.url, title: ann.title });
              }
            }
          }
        }
      }
    }

    res.json({
      summary: interaction.output_text || 'No live event summary returned.',
      sources: sources.slice(0, 8),
      syncedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch live Indianapolis events.';
    res.status(500).json({ error: message });
  }
});

async function start() {
  const httpServer = createServer(app);
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Victory Field server listening on http://localhost:${PORT}`);
  });
}

start();
