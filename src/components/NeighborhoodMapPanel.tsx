import { useState, type FormEvent } from 'react';
import { APIProvider, AdvancedMarker, InfoWindow, Map as GoogleMap, Pin } from '@vis.gl/react-google-maps';
import { Compass, ExternalLink, Eye, Loader2, MapPin, Navigation, Search, X } from 'lucide-react';
import { INDIANAPOLIS_LANDMARKS, type IndyLandmark } from '../data/landmarks';
import { WEATHER_META } from '../data/liveEvents';
import type { TrafficCondition } from '../types/franchise';
import type { WeatherMode } from '../types/stadium';

interface NeighborhoodMapPanelProps {
  open: boolean;
  onClose: () => void;
  traffic: TrafficCondition;
  weather: WeatherMode;
  clockText: string;
  onFocusLandmark: (landmarkId: string) => void;
}

interface GroundedPlace {
  name: string;
  url: string;
  placeId?: string;
  snippet?: string;
}

const PIN_STYLE_BY_CATEGORY: Record<
  IndyLandmark['category'],
  { bg: string; border: string; glyph: string }
> = {
  ballpark: { bg: '#b51e2e', border: '#fef3c7', glyph: '#fef3c7' },
  civic: { bg: '#1e3a8a', border: '#bfdbfe', glyph: '#eff6ff' },
  monument: { bg: '#b45309', border: '#fde68a', glyph: '#fffbeb' },
  museum: { bg: '#0f766e', border: '#99f6e4', glyph: '#f0fdfa' },
  arena: { bg: '#4338ca', border: '#c7d2fe', glyph: '#eef2ff' },
  park: { bg: '#166534', border: '#bbf7d0', glyph: '#f0fdf4' },
  hotel: { bg: '#0369a1', border: '#bae6fd', glyph: '#f0f9ff' },
};

const QUICK_GROUNDING_QUERIES = [
  { label: 'Parking Garages', query: 'Best public parking garages near Victory Field' },
  { label: 'Pre-Game Dining', query: 'Popular restaurants and sports bars walking distance from Victory Field' },
  { label: 'Canal Walk', query: 'Downtown Indianapolis Central Canal Walk entrances and attractions' },
  { label: 'Family Hotels', query: 'Hotels near Victory Field and White River State Park' },
];

export function NeighborhoodMapPanel({
  open,
  onClose,
  traffic,
  weather,
  clockText,
  onFocusLandmark,
}: NeighborhoodMapPanelProps) {
  const [selectedLandmarkId, setSelectedLandmarkId] = useState<string>('victory-field');
  const [infoOpen, setInfoOpen] = useState(true);
  const [mapType, setMapType] = useState<'roadmap' | 'hybrid'>('hybrid');

  // Maps Grounding state
  const [groundQuery, setGroundQuery] = useState('');
  const [groundLoading, setGroundLoading] = useState(false);
  const [groundError, setGroundError] = useState<string | null>(null);
  const [groundQuotaHit, setGroundQuotaHit] = useState(false);
  const [groundResult, setGroundResult] = useState<{
    query: string;
    answer: string;
    places: GroundedPlace[];
  } | null>(null);

  if (!open) return null;

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const wMeta = WEATHER_META[weather];
  const selectedLandmark =
    INDIANAPOLIS_LANDMARKS.find((l) => l.id === selectedLandmarkId) ?? INDIANAPOLIS_LANDMARKS[0];

  const runMapsGrounding = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed || groundLoading || groundQuotaHit) return;

    setGroundLoading(true);
    setGroundError(null);
    try {
      const resp = await fetch('/api/maps-grounding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          latitude: selectedLandmark.lat,
          longitude: selectedLandmark.lng,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        answer?: string;
        places?: GroundedPlace[];
        quotaExceeded?: boolean;
        error?: string;
      };

      if (resp.status === 429 || data.quotaExceeded) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        setGroundQuotaHit(true);
        setGroundError(
          data.error || 'Google Maps Platform grounding quota reached. Wait before trying another query.',
        );
        return;
      }

      if (!resp.ok) {
        throw new Error(data.error || `Maps Grounding returned HTTP ${resp.status}`);
      }

      setGroundResult({
        query: trimmed,
        answer: data.answer || 'No place summary returned.',
        places: Array.isArray(data.places) ? data.places : [],
      });
    } catch (err: unknown) {
      setGroundError(err instanceof Error ? err.message : 'Unable to query nearby places.');
    } finally {
      setGroundLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runMapsGrounding(groundQuery);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-5"
      style={{ backgroundColor: 'rgba(6, 10, 18, 0.76)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Victory Field Live Neighborhood Map"
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-[1140px] flex-col overflow-hidden rounded-2xl border border-[#d4a34b]/35 shadow-2xl"
        style={{ backgroundColor: '#0c1524' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <MapPin className="h-4 w-4 text-[#d4a34b] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#f3efe6] truncate">
                Victory Field · Downtown Indianapolis Interactive Map
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {INDIANAPOLIS_LANDMARKS.length} downtown landmarks synced to 3D camera + Google Maps Grounding
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMapType((m) => (m === 'hybrid' ? 'roadmap' : 'hybrid'))}
              className="flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-slate-100 hover:bg-white/20 transition-colors cursor-pointer"
            >
              <Compass className="h-3.5 w-3.5 text-[#d4a34b]" />
              <span>{mapType === 'hybrid' ? 'Satellite' : 'Street'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close neighborhood map"
              className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Simulated Game Conditions + Landmark Quick Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#101c30] px-4 py-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span className="font-mono text-amber-300">
              Clock: <strong>{clockText}</strong>
            </span>
            <span className="font-mono text-amber-300">
              Traffic (sim): <strong>{traffic.label}</strong> (+{traffic.delayMin}m)
            </span>
            <span className="hidden sm:inline text-slate-400">Corridor: {traffic.corridor}</span>
            <span className="font-mono text-sky-300">
              Road Grip (sim): {Math.round(wMeta.roadFriction * 100)}%
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              onFocusLandmark(selectedLandmark.id);
              onClose();
            }}
            className="flex items-center gap-1.5 rounded-md bg-[#d4a34b] px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-[#e5b864] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            Fly 3D Camera to {selectedLandmark.shortName}
          </button>
        </div>

        {/* Main Split Layout: Map + Landmarks/Grounding Explorer */}
        <div className="grid flex-1 min-h-0 lg:grid-cols-[1.45fr_1fr]">
          {/* Map Column */}
          <div className="flex flex-col min-h-[320px] border-b border-white/10 lg:border-b-0 lg:border-r">
            <div className="relative h-[44dvh] min-h-[300px] lg:h-[58dvh] w-full bg-slate-900">
              {!apiKey ? (
                <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-slate-300">
                  <MapPin className="mb-2 h-8 w-8 text-amber-400" />
                  <p className="text-sm font-semibold">Google Maps API key not configured in this environment.</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Set <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> to load the interactive street &amp; satellite view.
                  </p>
                </div>
              ) : (
                <APIProvider apiKey={apiKey}>
                  <GoogleMap
                    defaultCenter={{ lat: 39.7662, lng: -86.1646 }}
                    defaultZoom={15}
                    mapId="DEMO_MAP_ID"
                    mapTypeId={mapType}
                    gestureHandling="greedy"
                    disableDefaultUI={false}
                    internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                    style={{ width: '100%', height: '100%' }}
                  >
                    {INDIANAPOLIS_LANDMARKS.map((lm) => {
                      const style = PIN_STYLE_BY_CATEGORY[lm.category];
                      const isSelected = lm.id === selectedLandmark.id;
                      return (
                        <AdvancedMarker
                          key={lm.id}
                          position={{ lat: lm.lat, lng: lm.lng }}
                          title={lm.name}
                          zIndex={isSelected ? 20 : 1}
                          onClick={() => {
                            setSelectedLandmarkId(lm.id);
                            setInfoOpen(true);
                          }}
                        >
                          <Pin
                            background={style.bg}
                            borderColor={isSelected ? '#ffffff' : style.border}
                            glyphColor={style.glyph}
                            scale={isSelected ? 1.2 : 0.95}
                          />
                        </AdvancedMarker>
                      );
                    })}

                    {infoOpen && (
                      <InfoWindow
                        position={{ lat: selectedLandmark.lat, lng: selectedLandmark.lng }}
                        onCloseClick={() => setInfoOpen(false)}
                      >
                        <div className="max-w-[235px] p-0.5 text-slate-900">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            {selectedLandmark.category}
                          </div>
                          <div className="text-xs font-bold text-slate-950">{selectedLandmark.name}</div>
                          <div className="mt-0.5 text-[11px] text-slate-600">{selectedLandmark.address}</div>
                          <p className="mt-1 text-[11px] leading-snug text-slate-700">{selectedLandmark.summary}</p>
                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <span className="text-[10px] font-mono text-slate-500">
                              {selectedLandmark.lat.toFixed(4)}° N, {Math.abs(selectedLandmark.lng).toFixed(4)}° W
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                onFocusLandmark(selectedLandmark.id);
                                onClose();
                              }}
                              className="rounded bg-[#164030] px-2 py-1 text-[10px] font-bold text-[#fef3c7] hover:bg-[#1e5440] cursor-pointer"
                            >
                              View in 3D
                            </button>
                          </div>
                        </div>
                      </InfoWindow>
                    )}
                  </GoogleMap>
                </APIProvider>
              )}
            </div>

            {/* Landmark selector strip */}
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-white/10 bg-[#0a1220] px-3 py-2">
              {INDIANAPOLIS_LANDMARKS.map((lm) => {
                const active = lm.id === selectedLandmark.id;
                return (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => {
                      setSelectedLandmarkId(lm.id);
                      setInfoOpen(true);
                    }}
                    className={`shrink-0 rounded-md px-2 py-1 text-[11px] font-medium transition cursor-pointer ${
                      active
                        ? 'bg-[#164030] text-[#fef3c7] ring-1 ring-[#d4a34b]'
                        : 'bg-white/5 text-slate-300 hover:bg-white/12'
                    }`}
                  >
                    {lm.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nearby Indy Places (Maps Grounding) Sidebar */}
          <div className="flex flex-col min-h-0 overflow-y-auto bg-[#0f1a2d] p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-bold text-[#fef3c7]">
                  <Navigation className="h-3.5 w-3.5 text-[#d4a34b]" />
                  Nearby Indy Places (Google Maps Grounding)
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Grounded near <strong className="text-slate-200">{selectedLandmark.shortName}</strong>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_GROUNDING_QUERIES.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  disabled={groundLoading || groundQuotaHit}
                  onClick={() => {
                    setGroundQuery(q.query);
                    void runMapsGrounding(q.query);
                  }}
                  className="rounded-md border border-white/12 bg-white/6 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/14 disabled:opacity-50 cursor-pointer"
                >
                  {q.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="flex gap-1.5">
              <input
                type="text"
                value={groundQuery}
                onChange={(e) => setGroundQuery(e.target.value)}
                placeholder={`Ask Maps near ${selectedLandmark.shortName}...`}
                className="flex-1 rounded-lg border border-white/15 bg-black/35 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-[#d4a34b] focus:outline-none"
              />
              <button
                type="submit"
                disabled={groundLoading || !groundQuery.trim() || groundQuotaHit}
                className="flex items-center gap-1 rounded-lg bg-[#d4a34b] px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-[#e5b864] disabled:opacity-50 cursor-pointer"
              >
                {groundLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                Go
              </button>
            </form>

            {groundError && (
              <div className="rounded-lg border border-amber-400/40 bg-amber-950/40 px-3 py-2 text-[11px] text-amber-200">
                {groundError}
              </div>
            )}

            {groundResult ? (
              <div className="space-y-2.5">
                <div className="rounded-xl border border-white/10 bg-black/25 p-3 text-xs leading-relaxed text-slate-200 whitespace-pre-wrap">
                  {groundResult.answer}
                </div>

                {groundResult.places.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Grounded Map Places ({groundResult.places.length})
                    </div>
                    {groundResult.places.map((p, idx) => (
                      <a
                        key={`${p.url}-${idx}`}
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-start justify-between gap-2 rounded-lg border border-white/10 bg-white/5 p-2.5 hover:border-[#d4a34b]/60 hover:bg-white/10 transition"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{p.name}</div>
                          {p.snippet && (
                            <p className="mt-0.5 text-[11px] text-slate-300 line-clamp-2">{p.snippet}</p>
                          )}
                        </div>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#d4a34b] mt-0.5" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-white/8 bg-white/4 p-3 text-xs text-slate-300 space-y-2">
                <div className="font-semibold text-white">{selectedLandmark.name}</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">{selectedLandmark.summary}</p>
                <div className="text-[10px] font-mono text-slate-400">{selectedLandmark.address}</div>
                <p className="text-[11px] text-amber-200/85">
                  Tap any quick chip above or search for nearby garages, dining, or walk-up landmarks via Google Maps Grounding.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
