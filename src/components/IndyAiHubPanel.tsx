import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowRight,
  ExternalLink,
  ImagePlus,
  Loader2,
  MessageSquare,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import type { VenueDrawerTab } from '../types/stadium';

type ChatPersona = 'concierge' | 'historian' | 'gm';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface EmbedMatch {
  id: string;
  kind: 'landmark' | 'game' | 'concession' | 'lesson';
  title: string;
  subtitle: string;
  actionTarget: string;
  score: number;
}

interface IndyAiHubPanelProps {
  onFocusLandmark: (landmarkId: string) => void;
  onJumpToHistoricalTab: () => void;
  onJumpToAcademyTab: () => void;
  onOpenDrawer: (tab: VenueDrawerTab) => void;
  onCloseModal: () => void;
}

const PERSONA_META: Record<ChatPersona, { label: string; desc: string; prompts: string[] }> = {
  concierge: {
    label: 'Ballpark Concierge',
    desc: 'Seating, Left-Field Lawn, Sun King Landing & downtown landmarks',
    prompts: [
      'Where should a family sit for evening shade at Victory Field?',
      'Best route from Lucas Oil Stadium or Canal Walk to the gates?',
    ],
  },
  historian: {
    label: 'Indians Historian',
    desc: 'Bush Stadium heritage, 1996 opening night & iconic Victory Field games',
    prompts: [
      'Tell me about Paul Skenes throwing 102.1 mph at Victory Field.',
      'What made Opening Night on July 11, 1996 special?',
    ],
  },
  gm: {
    label: 'Senior GM Advisor',
    desc: 'Attendance pricing, W. Maryland St traffic flow & concourse strategy',
    prompts: [
      'How should we handle a sudden W. Maryland St construction bottleneck?',
      'How do Gen Con or Indy 500 weekends affect Indians ticket pricing?',
    ],
  },
};

export function IndyAiHubPanel({
  onFocusLandmark,
  onJumpToHistoricalTab,
  onJumpToAcademyTab,
  onOpenDrawer,
  onCloseModal,
}: IndyAiHubPanelProps) {
  const [subTab, setSubTab] = useState<'chat' | 'matcher' | 'search'>('chat');

  // Chat state
  const [persona, setPersona] = useState<ChatPersona>('concierge');
  const [interactionIds, setInteractionIds] = useState<Record<ChatPersona, string | undefined>>({
    concierge: undefined,
    historian: undefined,
    gm: undefined,
  });
  const [threads, setThreads] = useState<Record<ChatPersona, ChatMessage[]>>({
    concierge: [],
    historian: [],
    gm: [],
  });
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Semantic + Image Matcher state
  const [matchQuery, setMatchQuery] = useState('');
  const [uploadImage, setUploadImage] = useState<{
    name: string;
    base64: string;
    mimeType: string;
    previewUrl: string;
  } | null>(null);
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [matches, setMatches] = useState<EmbedMatch[]>([]);

  // Web Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResult, setSearchResult] = useState<{
    answer: string;
    sources: { url: string; title?: string }[];
  } | null>(null);

  const activeThread = threads[persona];

  const sendChatMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || chatLoading) return;
    const activePersona = persona;
    const prevId = interactionIds[activePersona];

    setChatLoading(true);
    setChatError(null);
    setChatInput('');
    setThreads((prev) => ({
      ...prev,
      [activePersona]: [
        ...prev[activePersona],
        { id: `u-${Date.now()}`, role: 'user', text: trimmed },
      ],
    }));

    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          persona: activePersona,
          previousInteractionId: prevId,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        reply?: string;
        interactionId?: string;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      if (data.interactionId) {
        setInteractionIds((prev) => ({ ...prev, [activePersona]: data.interactionId }));
      }
      setThreads((prev) => ({
        ...prev,
        [activePersona]: [
          ...prev[activePersona],
          { id: `a-${Date.now()}`, role: 'assistant', text: data.reply || 'Ready for the next question.' },
        ],
      }));
    } catch (err: unknown) {
      setChatError(err instanceof Error ? err.message : 'Unable to reach Indy AI Concierge.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleImageFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : '';
      if (base64) {
        setUploadImage({
          name: file.name,
          base64,
          mimeType: file.type || 'image/jpeg',
          previewUrl: result,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const runEmbedSearch = async (e: FormEvent) => {
    e.preventDefault();
    if ((!matchQuery.trim() && !uploadImage) || matchLoading) return;
    setMatchLoading(true);
    setMatchError(null);
    try {
      const resp = await fetch('/api/embed-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: matchQuery.trim(),
          imageBase64: uploadImage?.base64,
          mimeType: uploadImage?.mimeType,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        matches?: EmbedMatch[];
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      setMatches(Array.isArray(data.matches) ? data.matches : []);
    } catch (err: unknown) {
      setMatchError(err instanceof Error ? err.message : 'Smart ballpark search failed.');
    } finally {
      setMatchLoading(false);
    }
  };

  const runWebSearch = async (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q || searchLoading) return;
    setSearchLoading(true);
    setSearchError(null);
    try {
      const resp = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        answer?: string;
        sources?: { url: string; title?: string }[];
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      setSearchResult({
        answer: data.answer || 'No summary returned.',
        sources: Array.isArray(data.sources) ? data.sources : [],
      });
    } catch (err: unknown) {
      setSearchError(err instanceof Error ? err.message : 'Indy web search failed.');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleMatchAction = (m: EmbedMatch) => {
    if (m.kind === 'landmark') {
      onFocusLandmark(m.actionTarget);
      onCloseModal();
    } else if (m.kind === 'game') {
      onJumpToHistoricalTab();
    } else if (m.kind === 'concession') {
      onCloseModal();
      onOpenDrawer('concessions');
    } else {
      onJumpToAcademyTab();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 p-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#fef3c7]">
            <Sparkles className="h-4 w-4 text-[#d4a34b]" />
            Indy AI Hub · Concierge Chat, Semantic Matcher &amp; Live Web Search
          </div>
          <p className="text-[11px] text-slate-300">
            Ask multi-turn questions, match text or photos to landmarks &amp; games, or verify real Indianapolis facts.
          </p>
        </div>

        <div className="flex gap-1.5">
          {[
            { id: 'chat' as const, label: 'Concierge & Historian' },
            { id: 'matcher' as const, label: 'Smart Ballpark Matcher' },
            { id: 'search' as const, label: 'Indy Web Search' },
          ].map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setSubTab(b.id)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                subTab === b.id
                  ? 'bg-[#164030] text-[#fef3c7] ring-1 ring-[#d4a34b]'
                  : 'bg-white/8 text-slate-300 hover:bg-white/15'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Multi-Turn Concierge / Historian / GM Chat */}
      {subTab === 'chat' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(PERSONA_META) as ChatPersona[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPersona(p)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    persona === p
                      ? 'bg-[#d4a34b] text-slate-950'
                      : 'bg-white/8 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  {PERSONA_META[p].label}
                </button>
              ))}
            </div>
            {activeThread.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setThreads((prev) => ({ ...prev, [persona]: [] }));
                  setInteractionIds((prev) => ({ ...prev, [persona]: undefined }));
                }}
                className="flex items-center gap-1 rounded-md bg-white/8 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/15 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Clear Thread
              </button>
            )}
          </div>

          <div className="rounded-xl border border-white/10 bg-black/25 p-3">
            <div className="mb-2 text-[11px] text-slate-400">{PERSONA_META[persona].desc}</div>
            <div className="max-h-[260px] min-h-[160px] space-y-2 overflow-y-auto pr-1">
              {activeThread.length === 0 ? (
                <div className="space-y-2 py-4">
                  <div className="flex items-center gap-1.5 text-xs text-slate-300">
                    <MessageSquare className="h-4 w-4 text-[#d4a34b]" />
                    Start a multi-turn conversation or pick a prompt:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PERSONA_META[persona].prompts.map((pr) => (
                      <button
                        key={pr}
                        type="button"
                        onClick={() => void sendChatMessage(pr)}
                        className="rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-left text-[11px] text-amber-200 hover:bg-white/12 cursor-pointer"
                      >
                        {pr}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                activeThread.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-lg px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'ml-8 bg-[#164030] text-[#fef3c7]'
                        : 'mr-8 border border-white/10 bg-white/6 text-slate-100'
                    }`}
                  >
                    <div className="mb-0.5 text-[10px] font-bold uppercase tracking-wider opacity-70">
                      {m.role === 'user' ? 'You' : PERSONA_META[persona].label}
                    </div>
                    {m.text}
                  </div>
                ))
              )}
            </div>

            {chatError && (
              <div className="mt-2 rounded-lg border border-amber-400/40 bg-amber-950/40 px-3 py-1.5 text-[11px] text-amber-200">
                {chatError}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendChatMessage(chatInput);
              }}
              className="mt-3 flex gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={`Ask ${PERSONA_META[persona].label}...`}
                className="flex-1 rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#d4a34b] focus:outline-none"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="flex items-center gap-1.5 rounded-lg bg-[#d4a34b] px-4 py-2 text-xs font-bold text-slate-950 hover:bg-[#e5b864] disabled:opacity-50 cursor-pointer"
              >
                {chatLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Send'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 2. Semantic + Multimodal Ballpark Matcher */}
      {subTab === 'matcher' && (
        <div className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-3.5">
          <div className="text-xs text-slate-300">
            Describe what you are looking for — or attach a photo of a downtown landmark, jersey, or snack — to rank matching Victory Field locations, games, concessions, or lessons using Gemini Embeddings.
          </div>

          <form onSubmit={runEmbedSearch} className="space-y-2.5">
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={matchQuery}
                onChange={(e) => setMatchQuery(e.target.value)}
                placeholder="e.g. 'copper dome limestone capitol', '102 mph pitcher', 'local craft beer'..."
                className="min-w-[220px] flex-1 rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#d4a34b] focus:outline-none"
              />
              <label className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/15 cursor-pointer">
                <ImagePlus className="h-3.5 w-3.5 text-[#d4a34b]" />
                <span>{uploadImage ? 'Change Photo' : 'Add Photo'}</span>
                <input type="file" accept="image/*" onChange={handleImageFile} className="hidden" />
              </label>
              <button
                type="submit"
                disabled={matchLoading || (!matchQuery.trim() && !uploadImage)}
                className="flex items-center gap-1.5 rounded-lg bg-[#d4a34b] px-4 py-2 text-xs font-bold text-slate-950 hover:bg-[#e5b864] disabled:opacity-50 cursor-pointer"
              >
                {matchLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                Match
              </button>
            </div>

            {uploadImage && (
              <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-black/25 p-2">
                <img
                  src={uploadImage.previewUrl}
                  alt={uploadImage.name}
                  className="h-12 w-12 rounded object-cover"
                />
                <div className="flex-1 min-w-0 text-[11px] text-slate-300 truncate">{uploadImage.name}</div>
                <button
                  type="button"
                  onClick={() => setUploadImage(null)}
                  className="rounded bg-white/10 px-2 py-1 text-[10px] text-slate-200 hover:bg-white/20 cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )}
          </form>

          {matchError && (
            <div className="rounded-lg border border-amber-400/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
              {matchError}
            </div>
          )}

          {matches.length > 0 && (
            <div className="space-y-2">
              {matches.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/30 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-amber-300">
                        {m.kind}
                      </span>
                      <span className="font-mono text-[10px] text-emerald-300">
                        Similarity {(m.score * 100).toFixed(1)}%
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-bold text-white">{m.title}</div>
                    <div className="text-[11px] text-slate-300">{m.subtitle}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleMatchAction(m)}
                    className="flex items-center gap-1 rounded-lg bg-[#164030] px-3 py-1.5 text-xs font-bold text-[#fef3c7] ring-1 ring-[#d4a34b]/60 hover:bg-[#1e5440] cursor-pointer"
                  >
                    <span>
                      {m.kind === 'landmark'
                        ? 'Jump in 3D'
                        : m.kind === 'game'
                          ? 'Open Replay'
                          : m.kind === 'concession'
                            ? 'Open Concessions'
                            : 'Open Academy'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. Live Indy Web Search */}
      {subTab === 'search' && (
        <div className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-3.5">
          <div className="text-xs text-slate-300">
            Search verified current facts about the Indianapolis Indians, Victory Field promotions, or downtown Indianapolis attractions.
          </div>
          <form onSubmit={runWebSearch} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g. 'Indianapolis Indians Triple-A affiliation and Bush Stadium history'"
              className="min-w-[220px] flex-1 rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#d4a34b] focus:outline-none"
            />
            <button
              type="submit"
              disabled={searchLoading || !searchQuery.trim()}
              className="flex items-center gap-1.5 rounded-lg bg-[#d4a34b] px-4 py-2 text-xs font-bold text-slate-950 hover:bg-[#e5b864] disabled:opacity-50 cursor-pointer"
            >
              {searchLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
              Search
            </button>
          </form>

          {searchError && (
            <div className="rounded-lg border border-amber-400/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
              {searchError}
            </div>
          )}

          {searchResult && (
            <div className="space-y-2 rounded-lg border border-white/10 bg-black/30 p-3">
              <p className="text-xs leading-relaxed text-slate-100 whitespace-pre-wrap">{searchResult.answer}</p>
              {searchResult.sources.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {searchResult.sources.map((s) => (
                    <a
                      key={s.url}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-[10px] text-amber-200 hover:bg-white/20"
                    >
                      <ExternalLink className="h-3 w-3" />
                      {s.title || s.url}
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
