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

// Shared Gemini client for text, search grounding, maps grounding, chat & embeddings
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
  radio: 'Puck',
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
  radio: 'Warm, upbeat local Indianapolis radio host delivering city news, traffic, weather, and sports naturally',
};

interface CorpusEntry {
  id: string;
  kind: 'game' | 'landmark' | 'concession' | 'lesson';
  title: string;
  subtitle: string;
  text: string;
  actionTarget?: string;
}

const INDY_CORPUS: CorpusEntry[] = [
  {
    id: 'skenes-102-2024',
    kind: 'game',
    title: 'Paul Skenes 102.1 mph Showcase (April 18, 2024)',
    subtitle: 'Indians 6, St. Paul Saints 5 · 8 Strikeouts',
    text: 'Paul Skenes pitched 3.1 one-hit innings with 8 strikeouts throwing 102.1 mph fastballs and 95 mph splinkers against the St. Paul Saints at Victory Field. Nick Gonzales doubled, Billy McKinney homered, Jake Lamb hit the winning 8th-inning RBI single.',
    actionTarget: 'skenes-102-2024',
  },
  {
    id: 'walkoff-louisville-2025',
    kind: 'game',
    title: 'Billy Cook Bottom-9th Walk-Off (May 2, 2025)',
    subtitle: 'Indians 9, Louisville Bats 8',
    text: 'Indianapolis built an 8-2 lead with Nick Solak and Billy Cook homers, Louisville tied 8-8 in the 9th after Levi Jordan HR, then Liover Peguero doubled and Billy Cook hit a walk-off bouncer up the middle off Alexis Diaz.',
    actionTarget: 'walkoff-louisville-2025',
  },
  {
    id: 'comeback-toledo-2025',
    kind: 'game',
    title: '5-Run Comeback vs. Toledo Mud Hens (July 26, 2025)',
    subtitle: 'Indians 5, Toledo Mud Hens 4',
    text: 'Down 2-0 in the 4th, Tsung-Che Cheng and Ronny Simon drew bases-loaded RBI walks, Billy Cook ripped a 2-run single, Kerry Carpenter homered for Toledo, and Eddy Yean pitched his ninth straight scoreless outing.',
    actionTarget: 'comeback-toledo-2025',
  },
  {
    id: 'opening-night-1996',
    kind: 'game',
    title: 'Victory Field Opening Night (July 11, 1996)',
    subtitle: 'OKC 89ers 5, Indians 3 · Sellout 14,667',
    text: 'Inaugural downtown baseball game at Victory Field before 14,667 fans after moving from Bush Stadium. Kevin Jarvis vs Rick Helling, Lee Stevens homer, Chad Mottola double, Gov. Evan Bayh and Carl Erskine ceremonial pitches.',
    actionTarget: 'opening-night-1996',
  },
  {
    id: 'shutout-columbus-2025',
    kind: 'game',
    title: 'Mother’s Day 2-0 Shutout vs. Columbus Clippers (May 11, 2025)',
    subtitle: 'Indians 2, Columbus Clippers 0',
    text: 'Braxton Ashcraft led a crisp 2-0 Mother’s Day shutout over Columbus. Henry Davis knocked an RBI single scoring Liover Peguero and Malcom Nunez hit a 7th-inning solo home run.',
    actionTarget: 'shutout-columbus-2025',
  },
  {
    id: 'victory-field',
    kind: 'landmark',
    title: 'Victory Field Ballpark',
    subtitle: '501 W. Maryland St · Home Plate & Outfield Lawn',
    text: 'Downtown Indianapolis Triple-A stadium home to the Indianapolis Indians, famous for its downtown skyline vista, left-field picnic berm lawn seating, and limestone rotunda.',
    actionTarget: 'victory-field',
  },
  {
    id: 'jw-marriott',
    kind: 'landmark',
    title: 'JW Marriott Indianapolis & Marriott Place',
    subtitle: '10 S. West St · Center Field Skyline Tower',
    text: '34-story curved blue glass hotel directly behind center field connected by skywalk to the Indiana Convention Center along West Street.',
    actionTarget: 'jw-marriott',
  },
  {
    id: 'lucas-oil',
    kind: 'landmark',
    title: 'Lucas Oil Stadium',
    subtitle: '500 S. Capitol Ave · Colts Football Stadium',
    text: 'Retractable roof brick and limestone stadium south of W. South St hosting the Indianapolis Colts, Big Ten Championship, and NCAA Final Four.',
    actionTarget: 'lucas-oil',
  },
  {
    id: 'indiana-capitol',
    kind: 'landmark',
    title: 'Indiana State House (Capitol)',
    subtitle: '200 W. Washington St · Copper Dome & Porticos',
    text: '1888 Indiana limestone state capitol building with Corinthian columns, triangular pediments, and a ribbed green copper dome north of Washington Street.',
    actionTarget: 'indiana-capitol',
  },
  {
    id: 'monument-circle',
    kind: 'landmark',
    title: 'Soldiers & Sailors Monument (Monument Circle)',
    subtitle: '1 Monument Circle · Mile Square Centerpiece',
    text: '284-foot limestone monument and cascading fountain plaza at Meridian and Market Streets surrounded by historic theater and hotel facades.',
    actionTarget: 'monument-circle',
  },
  {
    id: 'white-river-park',
    kind: 'landmark',
    title: 'White River State Park, Central Canal, Eiteljorg & State Museum',
    subtitle: 'West Washington St · Riverfront Cultural District',
    text: 'Urban park campus featuring Eiteljorg Museum, Indiana State Museum, NCAA Hall of Champions, Central Canal Walk, Everwise Amphitheater, and pedestrian bridge to the Indianapolis Zoo.',
    actionTarget: 'white-river-park',
  },
  {
    id: 'concessions-menu',
    kind: 'concession',
    title: 'Ballpark Concessions & Sun King Craft Beer',
    subtitle: 'Hot Corner Dogs, Indy Smashburger, Helmet Nachos, Sun King Lager',
    text: 'Victory All-Beef Hot Dog, Indiana Chili Cheese Dog, Double Indy Smashburger, Loaded Circle City Tots, Helmet Nachos Grande, Warm Bavarian Pretzel with beer cheese, and local Sun King Indians Lager.',
    actionTarget: 'concessions',
  },
  {
    id: 'franchise-academy',
    kind: 'lesson',
    title: 'Franchise Operations & Game-Day Management',
    subtitle: 'Dynamic Pricing, Traffic Flow, Staffing & Fan Experience',
    text: 'Managing stadium cash flow, weather risk, downtown Indianapolis event scheduling conflicts like Gen Con or Indy 500, parking bottlenecks on W. Maryland St, and concession line wait times.',
    actionTarget: 'academy',
  },
];

let corpusVectors: number[][] | null = null;
let corpusEmbeddingPromise: Promise<number[][]> | null = null;

function cosineSimilarity(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

async function ensureCorpusEmbeddings(): Promise<number[][]> {
  if (corpusVectors) return corpusVectors;
  if (!corpusEmbeddingPromise) {
    corpusEmbeddingPromise = (async () => {
      const vectors: number[][] = [];
      for (const entry of INDY_CORPUS) {
        const res = await ai.models.embedContent({
          model: 'gemini-embedding-2',
          contents: `${entry.title}. ${entry.subtitle}. ${entry.text}`,
        });
        vectors.push(res.embeddings?.[0]?.values ?? []);
      }
      corpusVectors = vectors;
      return vectors;
    })().catch((err) => {
      corpusEmbeddingPromise = null;
      throw err;
    });
  }
  return corpusEmbeddingPromise;
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /429|RESOURCE_EXHAUSTED|quota/i.test(msg);
}

function extractUrlSources(interaction: { steps?: Array<{ type?: string; content?: Array<{ type?: string; annotations?: Array<{ type?: string; url?: string; title?: string }> }> }> }) {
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
  return sources.slice(0, 8);
}

const app = express();
app.use(express.json({ limit: '16mb' }));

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

    const sources = extractUrlSources(interaction as never);

    res.json({
      summary: interaction.output_text || 'No live event summary returned.',
      sources,
      syncedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch live Indianapolis events.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/indy-radio', async (_req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'Live Indy Radio feed requires GEMINI_API_KEY.' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input:
        'Give 4 short, spoken-radio-ready local Indianapolis news, weather/traffic, and Indy sports briefs (Indianapolis Indians, Colts, Pacers, Fever, downtown Indy). One crisp sentence per line, plain text only, no bullet symbols, max 190 characters per line.',
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const raw = (interaction.output_text || '').trim();
    const bulletins = raw
      .split(/\r?\n/)
      .map((l) => l.replace(/^[\d.\-*•)\s]+/, '').trim())
      .filter((l) => l.length > 20)
      .slice(0, 5);

    res.json({
      bulletins,
      sources: extractUrlSources(interaction as never),
      syncedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch Indy radio bulletins.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/maps-grounding', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'Maps Grounding requires GEMINI_API_KEY on this server.' });
      return;
    }
    const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 220) : '';
    if (!query) {
      res.status(400).json({ error: 'A location query is required.' });
      return;
    }
    const latitude = typeof req.body?.latitude === 'number' ? req.body.latitude : 39.765;
    const longitude = typeof req.body?.longitude === 'number' ? req.body.longitude : -86.1684;

    // Note: never set JSON response_format alongside google_maps grounding
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `${query} near Victory Field, 501 W. Maryland St, downtown Indianapolis, IN. Include walking distance or street location highlights.`,
      tools: [{ type: 'google_maps', latitude, longitude }],
      store: false,
    });

    const places: Array<{ name: string; url: string; placeId?: string; snippet?: string }> = [];
    const seenUrls = new Set<string>();
    for (const step of (interaction.steps ?? []) as Array<Record<string, unknown>>) {
      if (step.type === 'google_maps_result' && Array.isArray(step.result)) {
        for (const r of step.result as Array<Record<string, unknown>>) {
          if (Array.isArray(r.places)) {
            for (const p of r.places as Array<Record<string, unknown>>) {
              const url = typeof p.url === 'string' ? p.url : '';
              const name = typeof p.name === 'string' ? p.name : 'Indianapolis Place';
              const placeId = typeof p.place_id === 'string' ? p.place_id : undefined;
              let snippet: string | undefined;
              if (Array.isArray(p.review_snippets) && p.review_snippets.length > 0) {
                const first = p.review_snippets[0] as Record<string, unknown>;
                if (typeof first.title === 'string') snippet = first.title;
                else if (typeof first.text === 'string') snippet = first.text;
              }
              if (url && !seenUrls.has(url)) {
                seenUrls.add(url);
                places.push({ name, url, placeId, snippet });
              }
            }
          }
        }
      }
      if (step.type === 'model_output' && Array.isArray(step.content)) {
        for (const block of step.content as Array<Record<string, unknown>>) {
          if (block.type === 'text' && Array.isArray(block.annotations)) {
            for (const ann of block.annotations as Array<Record<string, unknown>>) {
              const url = typeof ann.url === 'string' ? ann.url : '';
              if (url && !seenUrls.has(url) && (ann.type === 'place_citation' || ann.type === 'url_citation')) {
                seenUrls.add(url);
                places.push({
                  name: typeof ann.name === 'string' ? ann.name : typeof ann.title === 'string' ? ann.title : 'Google Maps Place',
                  url,
                });
              }
            }
          }
        }
      }
    }

    res.json({
      answer: interaction.output_text || 'No Maps details returned.',
      places: places.slice(0, 10),
    });
  } catch (err: unknown) {
    if (isQuotaError(err)) {
      res.status(429).json({
        quotaExceeded: true,
        error: 'Google Maps grounding quota exceeded for now. Please try again later.',
      });
      return;
    }
    const message = err instanceof Error ? err.message : 'Maps Grounding query failed.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/search', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'Web Search requires GEMINI_API_KEY on this server.' });
      return;
    }
    const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 260) : '';
    if (!query) {
      res.status(400).json({ error: 'Search query is required.' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Answer concisely with verified current facts relevant to Indianapolis Indians, Victory Field, or downtown Indianapolis: ${query}`,
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const sources = extractUrlSources(interaction as never);
    res.json({
      answer: interaction.output_text || 'No search summary returned.',
      sources,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Web search failed.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/historical-games', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'Historical game lookup requires GEMINI_API_KEY on this server.' });
      return;
    }
    const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 200) : '';
    if (!query) {
      res.status(400).json({ error: 'Game, player, or opponent query is required.' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Find real verified box-score details, opposing club, date, pitching matchup, key innings, and play-by-play highlights for an actual Indianapolis Indians baseball game at Victory Field matching: "${query}". Summarize the real players, inning scoring, and turning point accurately.`,
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const sources = extractUrlSources(interaction as never);
    res.json({
      summary: interaction.output_text || 'No historical game summary found.',
      sources,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Historical lookup failed.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/embed-search', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'Semantic search requires GEMINI_API_KEY on this server.' });
      return;
    }
    const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 280) : '';
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'image/jpeg';

    if (!query && !imageBase64) {
      res.status(400).json({ error: 'Provide a text query or an image to search.' });
      return;
    }

    const vectors = await ensureCorpusEmbeddings();
    const parts: Array<string | { inlineData: { data: string; mimeType: string } }> = [];
    if (query) parts.push(query);
    if (imageBase64) parts.push({ inlineData: { data: imageBase64, mimeType } });

    const qRes = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: parts.length === 1 && typeof parts[0] === 'string' ? parts[0] : (parts as never),
    });
    const qVec = qRes.embeddings?.[0]?.values ?? [];

    const matches = INDY_CORPUS.map((item, idx) => ({
      id: item.id,
      kind: item.kind,
      title: item.title,
      subtitle: item.subtitle,
      actionTarget: item.actionTarget,
      score: Math.round(cosineSimilarity(qVec, vectors[idx] ?? []) * 1000) / 1000,
    }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    res.json({ matches });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Semantic match search failed.';
    res.status(500).json({ error: message });
  }
});

const CHAT_PERSONAS: Record<string, string> = {
  concierge:
    'You are the Victory Field Ballpark Concierge in downtown Indianapolis. Help fans find seats, Left-Field Lawn spots, food stands (Hot Corner Dogs, Indy Burger Kitchen, Sun King Landing), White River State Park parking tips, and nearby landmarks.',
  historian:
    'You are the Official Indianapolis Indians Historian. Share authentic, accurate baseball history about Victory Field (opened July 11, 1996), Bush Stadium heritage, Triple-A International League matchups, and memorable Victory Field games (like Paul Skenes throwing 102.1 mph on April 18, 2024 or Billy Cook walking off Louisville on May 2, 2025).',
  gm:
    'You are a Senior Ballpark General Manager & Operations Advisor for the Indianapolis Indians. Give practical sports business advice on pricing, crowd traffic around W. Maryland & West St, weather contingencies, and fan buzz.',
};

app.post('/api/chat', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'Indy AI Chat requires GEMINI_API_KEY on this server.' });
      return;
    }
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 800) : '';
    const persona = typeof req.body?.persona === 'string' && CHAT_PERSONAS[req.body.persona] ? req.body.persona : 'concierge';
    const previousInteractionId =
      typeof req.body?.previousInteractionId === 'string' && req.body.previousInteractionId.trim()
        ? req.body.previousInteractionId.trim()
        : undefined;

    if (!message) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      previous_interaction_id: previousInteractionId,
      system_instruction: CHAT_PERSONAS[persona],
      input: message,
      store: true,
    });

    res.json({
      reply: interaction.output_text || 'Ready for the next pitch — how can I help?',
      interactionId: interaction.id,
      persona,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Chat response failed.';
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
