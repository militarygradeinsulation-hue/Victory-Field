import { useState } from 'react';
import { APIProvider, AdvancedMarker, InfoWindow, Map as GoogleMap, Pin } from '@vis.gl/react-google-maps';
import { Compass, MapPin, X } from 'lucide-react';
import type { TrafficCondition } from '../types/franchise';
import { WEATHER_META } from '../data/liveEvents';
import type { WeatherMode } from '../types/stadium';

const VICTORY_FIELD_COORDS = { lat: 39.765, lng: -86.1684 };

interface NeighborhoodMapPanelProps {
  open: boolean;
  onClose: () => void;
  traffic: TrafficCondition;
  weather: WeatherMode;
  clockText: string;
}

export function NeighborhoodMapPanel({
  open,
  onClose,
  traffic,
  weather,
  clockText,
}: NeighborhoodMapPanelProps) {
  const [infoOpen, setInfoOpen] = useState(true);
  const [mapType, setMapType] = useState<'roadmap' | 'hybrid'>('hybrid');

  if (!open) return null;

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const wMeta = WEATHER_META[weather];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6"
      style={{ backgroundColor: 'rgba(6, 10, 18, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Victory Field Live Neighborhood Map"
    >
      <div
        className="flex w-full max-w-[920px] flex-col overflow-hidden rounded-2xl border border-[#d4a34b]/35 shadow-2xl"
        style={{ backgroundColor: '#0c1524' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <MapPin className="h-4 w-4 text-[#d4a34b] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#f3efe6] truncate">
                Victory Field · Live Google Map Context
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                501 W. Maryland St., Indianapolis · {clockText} · Real map tiles + local game traffic overlay
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setMapType((m) => (m === 'hybrid' ? 'roadmap' : 'hybrid'))}
              className="flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-slate-100 hover:bg-white/20 transition-colors cursor-pointer"
            >
              <Compass className="h-3.5 w-3.5 text-[#d4a34b]" />
              <span>{mapType === 'hybrid' ? 'Satellite' : 'Street'}</span>
            </button>
            <button
              onClick={onClose}
              aria-label="Close neighborhood map"
              className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Local Game Conditions Strip (honestly labeled as simulated) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#101c30] px-4 py-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span className="font-mono text-amber-300">
              Traffic (sim): <strong>{traffic.label}</strong> (+{traffic.delayMin}m)
            </span>
            <span className="text-slate-400">Corridor: {traffic.corridor}</span>
            <span className="font-mono text-sky-300">
              Road Grip (sim): {Math.round(wMeta.roadFriction * 100)}% · Vis {wMeta.visibility}
            </span>
          </div>
          <span className="text-[10px] uppercase tracking-wider text-slate-400">
            No live traffic/place ratings connected
          </span>
        </div>

        {/* Map Container — explicit height to prevent collapse */}
        <div className="relative h-[58dvh] min-h-[340px] max-h-[560px] w-full bg-slate-900">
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
                defaultCenter={VICTORY_FIELD_COORDS}
                defaultZoom={16}
                mapId="DEMO_MAP_ID"
                mapTypeId={mapType}
                gestureHandling="greedy"
                disableDefaultUI={false}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '100%' }}
              >
                <AdvancedMarker
                  position={VICTORY_FIELD_COORDS}
                  title="Victory Field"
                  onClick={() => setInfoOpen((v) => !v)}
                >
                  <Pin background="#b51e2e" borderColor="#fef3c7" glyphColor="#fef3c7" />
                </AdvancedMarker>

                {infoOpen && (
                  <InfoWindow position={VICTORY_FIELD_COORDS} onCloseClick={() => setInfoOpen(false)}>
                    <div className="min-w-[180px] p-0.5 text-slate-900">
                      <div className="text-xs font-bold">Victory Field</div>
                      <div className="mt-0.5 text-[11px] text-slate-600">
                        501 W. Maryland St., Indianapolis, IN 46225
                      </div>
                      <div className="mt-1 text-[10px] font-mono text-slate-500">
                        39.7650° N, 86.1684° W
                      </div>
                    </div>
                  </InfoWindow>
                )}
              </GoogleMap>
            </APIProvider>
          )}
        </div>
      </div>
    </div>
  );
}
