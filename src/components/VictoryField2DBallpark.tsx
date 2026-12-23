import { useEffect, useRef } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import type { StandStatus } from '../types/franchise';
import type {
  CameraFollowStyle,
  CameraPresetId,
  GameSnapshot,
  KidGameState,
  WeatherMode,
} from '../types/stadium';

interface VictoryField2DBallparkProps {
  game: GameSnapshot;
  hourOfDay: number;
  weather: WeatherMode;
  fillPct: number;
  trafficLevel: number;
  constructionActive: boolean;
  parkingFillPct: number;
  liveStands: StandStatus[];
  followStyle: CameraFollowStyle;
  activePreset: CameraPresetId;
  kidGame: KidGameState;
  celebrationPulse: number;
  reducedMotion: boolean;
  onRetry3D: () => void;
  onSelectStand: (stand: StandStatus) => void;
  onFieldAction: () => void;
  onHitResult?: (kind: 'single' | 'homerun') => void;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

interface Car2D {
  lane: number; // 0 = eastbound Maryland St, 1 = westbound Maryland St, 2 = West St N-S, 3 = circling lot
  t: number;
  speed: number;
  color: string;
  length: number;
}

/**
 * Full-featured, silky 60fps interactive 2D Broadcast Canvas engine for Victory Field.
 * Automatically activates when the browser blocks/evicts WebGL (e.g., mobile/tablet memory
 * pressure or low-GPU environments) so the entire game remains vibrant and 100% playable.
 */
export function VictoryField2DBallpark({
  game,
  hourOfDay,
  weather,
  fillPct,
  trafficLevel,
  constructionActive,
  parkingFillPct,
  liveStands,
  followStyle,
  activePreset,
  kidGame,
  celebrationPulse,
  reducedMotion,
  onRetry3D,
  onSelectStand,
  onFieldAction,
  onHitResult,
}: VictoryField2DBallparkProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    game,
    hourOfDay,
    weather,
    fillPct,
    trafficLevel,
    constructionActive,
    parkingFillPct,
    liveStands,
    followStyle,
    activePreset,
    kidGame,
    reducedMotion,
  });

  useEffect(() => {
    stateRef.current = {
      game,
      hourOfDay,
      weather,
      fillPct,
      trafficLevel,
      constructionActive,
      parkingFillPct,
      liveStands,
      followStyle,
      activePreset,
      kidGame,
      reducedMotion,
    };
  }, [
    game,
    hourOfDay,
    weather,
    fillPct,
    trafficLevel,
    constructionActive,
    parkingFillPct,
    liveStands,
    followStyle,
    activePreset,
    kidGame,
    reducedMotion,
  ]);

  const animRef = useRef({
    camX: 0,
    camY: 0,
    camZoom: 1,
    ballActive: false,
    ballT: 0,
    ballStartX: 0,
    ballStartY: 0,
    ballEndX: 0,
    ballEndY: 0,
    ballArc: 0,
    ballIsHr: false,
    ballTrail: [] as { x: number; y: number }[],
    runnerT: -1,
    wavePhase: -1,
    bannerText: '',
    bannerLife: 0,
    lastCelebration: 0,
    lastPitchAt: 0,
    swingFlash: 0,
    particles: [] as BurstParticle[],
    rain: Array.from({ length: 95 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 10 + Math.random() * 14,
      speed: 0.7 + Math.random() * 0.6,
    })),
    cars: [
      ...Array.from({ length: 9 }, (_, i) => ({
        lane: 0,
        t: i / 9,
        speed: 0.09 + Math.random() * 0.03,
        color: ['#e2e8f0', '#ef4444', '#38bdf8', '#fbbf24', '#94a3b8', '#22c55e'][i % 6],
        length: 18,
      })),
      ...Array.from({ length: 8 }, (_, i) => ({
        lane: 1,
        t: i / 8,
        speed: 0.08 + Math.random() * 0.03,
        color: ['#cbd5e1', '#f97316', '#f8fafc', '#60a5fa', '#a855f7'][i % 5],
        length: 18,
      })),
      ...Array.from({ length: 5 }, (_, i) => ({
        lane: 2,
        t: i / 5,
        speed: 0.075 + Math.random() * 0.025,
        color: ['#fef3c7', '#fb7185', '#93c5fd', '#cbd5e1', '#34d399'][i % 5],
        length: 17,
      })),
      ...Array.from({ length: 5 }, (_, i) => ({
        lane: 3,
        t: i / 5,
        speed: 0.14 + Math.random() * 0.05,
        color: ['#f8fafc', '#fbbf24', '#38bdf8', '#f87171', '#a7f3d0'][i % 5],
        length: 14,
      })),
    ] as Car2D[],
    standHitboxes: [] as { x: number; y: number; r: number; stand: StandStatus }[],
  });

  // Trigger fireworks/wave/confetti burst whenever celebrationPulse bumps
  useEffect(() => {
    const anim = animRef.current;
    if (celebrationPulse <= 0 || celebrationPulse === anim.lastCelebration) return;
    anim.lastCelebration = celebrationPulse;
    anim.wavePhase = 0;
    const colors = ['#fbbf24', '#ef4444', '#fef3c7', '#38bdf8', '#34d399'];
    for (let burst = 0; burst < 3; burst++) {
      const bx = -140 + burst * 140;
      const by = -140 + (burst % 2) * 35;
      for (let i = 0; i < 24; i++) {
        const ang = (Math.PI * 2 * i) / 24 + Math.random() * 0.25;
        const spd = 45 + Math.random() * 115;
        anim.particles.push({
          x: bx,
          y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 20,
          color: colors[i % colors.length],
          life: 0,
          maxLife: 1.2 + Math.random() * 0.7,
          size: 2.5 + Math.random() * 2.5,
        });
      }
    }
  }, [celebrationPulse]);

  const launchAnimatedHit = (isHr: boolean) => {
    const anim = animRef.current;
    anim.ballActive = true;
    anim.ballT = 0;
    anim.ballStartX = 0;
    anim.ballStartY = 82;
    const spray = (Math.random() - 0.5) * 210;
    anim.ballEndX = spray;
    anim.ballEndY = isHr ? -155 - Math.random() * 35 : -25 - Math.random() * 65;
    anim.ballArc = isHr ? 115 : 44;
    anim.ballIsHr = isHr;
    anim.ballTrail = [];
    anim.swingFlash = 0.35;
    anim.runnerT = 0;
    if (isHr) {
      anim.wavePhase = 0;
      anim.bannerText = 'HOME RUN!';
      anim.bannerLife = 1.9;
      const colors = ['#fbbf24', '#ef4444', '#fef3c7', '#f59e0b'];
      for (let i = 0; i < 36; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 50 + Math.random() * 130;
        anim.particles.push({
          x: anim.ballEndX,
          y: anim.ballEndY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 25,
          color: colors[i % colors.length],
          life: 0,
          maxLife: 1.0 + Math.random() * 0.8,
          size: 2.5 + Math.random() * 3,
        });
      }
    } else {
      anim.bannerText = 'BASE HIT!';
      anim.bannerLife = 1.1;
    }
    onHitResult?.(isHr ? 'homerun' : 'single');
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let lastTime = performance.now();
    let rafId = 0;

    // Deterministic fan positions around the bowl
    const fanDots: { ang: number; rad: number; rank: number; color: string }[] = [];
    const fanPalette = ['#f8fafc', '#ef4444', '#fbbf24', '#38bdf8', '#cbd5e1', '#1e3a8a'];
    for (let ring = 0; ring < 5; ring++) {
      const count = 42 + ring * 14;
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI * 0.04 + (i / (count - 1)) * (Math.PI * 1.08);
        const rad = 118 + ring * 13;
        const hash = ((Math.sin(ring * 131 + i * 71.7) * 43758.5) % 1 + 1) % 1;
        fanDots.push({
          ang,
          rad,
          rank: ring * 0.14 + hash * 0.48,
          color: fanPalette[(ring + i) % fanPalette.length],
        });
      }
    }

    const drawSkyAndSkyline = (t: number, s: typeof stateRef.current) => {
      const h = s.hourOfDay;
      const isNight = h < 5.5 || h >= 20.5;
      const isSunset = (h >= 17.5 && h < 20.5) || (h >= 5.5 && h < 7.8);

      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      if (isNight) {
        skyGrad.addColorStop(0, '#050b18');
        skyGrad.addColorStop(0.42, '#0e1d36');
        skyGrad.addColorStop(1, '#10241b');
      } else if (isSunset) {
        skyGrad.addColorStop(0, '#1e2852');
        skyGrad.addColorStop(0.28, '#9f3b4f');
        skyGrad.addColorStop(0.5, '#f59e0b');
        skyGrad.addColorStop(1, '#1a3829');
      } else {
        skyGrad.addColorStop(0, '#1b4f8c');
        skyGrad.addColorStop(0.36, '#65a8dc');
        skyGrad.addColorStop(0.55, '#cfe7f7');
        skyGrad.addColorStop(1, '#1a422e');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Stars at night
      if (isNight) {
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        for (let i = 0; i < 42; i++) {
          const sx = ((i * 197.3) % 1) * width;
          const sy = ((i * 83.7) % 0.34) * height;
          const tw = 0.4 + 0.6 * Math.sin(t * 2 + i);
          ctx.globalAlpha = tw * 0.7;
          ctx.beginPath();
          ctx.arc(sx, sy, (i % 3) * 0.55 + 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Soft warm Indy skyline silhouette along top horizon
      const horY = height * 0.27;
      const bldColor = isNight ? '#0a1324' : isSunset ? '#272038' : '#325170';
      ctx.fillStyle = bldColor;
      const buildings = [
        [-0.36, 0.055, 58],
        [-0.29, 0.04, 82],
        [-0.23, 0.06, 68],
        [-0.14, 0.055, 96],
        [-0.07, 0.05, 76],
        [0.0, 0.052, 138], // Salesforce Tower silhouette
        [0.07, 0.048, 92],
        [0.14, 0.06, 78],
        [0.22, 0.05, 64],
        [0.29, 0.065, 86],
        [0.37, 0.045, 52],
      ];
      buildings.forEach(([rx, rw, bh], idx) => {
        const bx = width * 0.5 + rx * Math.min(width, 980);
        const bw = rw * Math.min(width, 980);
        const by = horY - bh;
        ctx.fillRect(bx - bw / 2, by, bw, bh + 18);
        // Spire on Salesforce Tower
        if (idx === 5) {
          ctx.beginPath();
          ctx.moveTo(bx - bw * 0.3, by);
          ctx.lineTo(bx, by - 26);
          ctx.lineTo(bx + bw * 0.3, by);
          ctx.fill();
        }
        // Lit windows at dusk/night
        if (isNight || isSunset) {
          ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
          for (let wy = by + 10; wy < horY - 4; wy += 12) {
            for (let wx = bx - bw / 2 + 6; wx < bx + bw / 2 - 6; wx += 9) {
              if (((Math.round(wx) + Math.round(wy) + idx) % 3) === 0) {
                ctx.fillRect(wx, wy, 3.5, 5);
              }
            }
          }
          ctx.fillStyle = bldColor;
        }
      });

      // Horizon atmospheric glow
      const glow = ctx.createLinearGradient(0, horY - 30, 0, horY + 90);
      glow.addColorStop(0, 'rgba(251, 191, 36, 0)');
      glow.addColorStop(0.5, isNight ? 'rgba(56, 189, 248, 0.14)' : 'rgba(251, 191, 36, 0.22)');
      glow.addColorStop(1, 'rgba(22, 64, 48, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, horY - 30, width, 120);
    };

    const drawFrame = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
      lastTime = now;
      const t = now / 1000;
      const s = stateRef.current;
      const anim = animRef.current;

      // Smooth camera target selection based on followStyle & activePreset
      let targetCamX = 0;
      let targetCamY = 20;
      let targetZoom = Math.min(width / 760, height / 520, 1.25);
      targetZoom = Math.max(0.68, targetZoom);

      if (s.kidGame.active) {
        targetCamX = 0;
        targetCamY = 48;
        targetZoom *= 1.18;
      } else if (s.activePreset === 'concessions' || s.followStyle === 'bottlenecks') {
        if (s.constructionActive) {
          targetCamX = 120;
          targetCamY = 148;
          targetZoom *= 1.16;
        } else if (s.parkingFillPct >= 78) {
          targetCamX = -170;
          targetCamY = 95;
          targetZoom *= 1.14;
        } else {
          targetCamX = 0;
          targetCamY = 100;
          targetZoom *= 1.14;
        }
      } else if (s.followStyle === 'tour') {
        const cycle = Math.floor(t / 6.5) % 3;
        if (cycle === 1) {
          targetCamX = -155;
          targetCamY = 82;
          targetZoom *= 1.1;
        } else if (cycle === 2) {
          targetCamX = 100;
          targetCamY = 125;
          targetZoom *= 1.1;
        }
      }

      const lerpRate = s.reducedMotion ? 1 : 0.045;
      anim.camX += (targetCamX - anim.camX) * lerpRate;
      anim.camY += (targetCamY - anim.camY) * lerpRate;
      anim.camZoom += (targetZoom - anim.camZoom) * lerpRate;

      drawSkyAndSkyline(t, s);

      ctx.save();
      ctx.translate(width / 2 - anim.camX * anim.camZoom, height * 0.52 - anim.camY * anim.camZoom);
      ctx.scale(anim.camZoom, anim.camZoom);

      // Urban Ground Apron
      ctx.fillStyle = '#18222e';
      ctx.beginPath();
      ctx.roundRect(-520, -250, 1040, 560, 28);
      ctx.fill();

      // W. Maryland St (East-West road below stadium)
      ctx.fillStyle = '#253140';
      ctx.fillRect(-520, 165, 1040, 56);
      // Dashed lane markings
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.58)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([18, 16]);
      ctx.beginPath();
      ctx.moveTo(-520, 193);
      ctx.lineTo(520, 193);
      ctx.stroke();
      ctx.setLineDash([]);

      // West St (North-South road on the left)
      ctx.fillStyle = '#253140';
      ctx.fillRect(-360, -250, 52, 560);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
      ctx.setLineDash([16, 16]);
      ctx.beginPath();
      ctx.moveTo(-334, -250);
      ctx.lineTo(-334, 310);
      ctx.stroke();
      ctx.setLineDash([]);

      // Road labels
      ctx.fillStyle = 'rgba(203, 213, 225, 0.55)';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText('W. MARYLAND ST', 140, 234);
      ctx.save();
      ctx.translate(-346, -90);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText('WEST ST', 0, 0);
      ctx.restore();

      // Construction Work Zone on W. Maryland St when active
      if (s.constructionActive) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 7);
        ctx.fillStyle = `rgba(249, 115, 22, ${0.22 + pulse * 0.25})`;
        ctx.fillRect(65, 167, 130, 52);
        for (let c = 0; c < 6; c++) {
          ctx.fillStyle = c % 2 === 0 ? '#f97316' : '#fef3c7';
          ctx.beginPath();
          ctx.arc(76 + c * 22, 193, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#fed7aa';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('🚧 ROADWORK DELAY', 78, 160);
      }

      // West St Parking Lot (left of stadium)
      ctx.fillStyle = '#1f2937';
      ctx.strokeStyle = s.parkingFillPct >= 80 ? 'rgba(244, 63, 94, 0.7)' : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-295, -20, 128, 168, 10);
      ctx.fill();
      ctx.stroke();

      // Parking stall grid filled dynamically to parkingFillPct
      const totalStalls = 24;
      const filledStalls = Math.round((Math.min(100, s.parkingFillPct) / 100) * totalStalls);
      const parkedColors = ['#cbd5e1', '#ef4444', '#38bdf8', '#fbbf24', '#94a3b8', '#f8fafc'];
      for (let i = 0; i < totalStalls; i++) {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const sx = -282 + col * 38;
        const sy = -6 + row * 18.5;
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx, sy, 28, 12);
        if (i < filledStalls) {
          ctx.fillStyle = parkedColors[(i * 7) % parkedColors.length];
          ctx.beginPath();
          ctx.roundRect(sx + 3, sy + 2, 22, 8, 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = s.parkingFillPct >= 80 ? '#fda4af' : '#fde68a';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(`PARKING ${Math.round(s.parkingFillPct)}%`, -286, -28);

      // Animated Traffic Cars (with red brake lights when heavy!)
      const brakeGlow = s.trafficLevel >= 0.58;
      anim.cars.forEach((car) => {
        const slowFactor = s.constructionActive ? 0.32 : Math.max(0.28, 1.15 - s.trafficLevel * 0.9);
        if (!s.reducedMotion) {
          car.t = (car.t + car.speed * slowFactor * dt) % 1;
        }
        let cx = 0;
        let cy = 0;
        let ang = 0;
        if (car.lane === 0) {
          cx = -500 + car.t * 1000;
          cy = 207;
          ang = 0;
        } else if (car.lane === 1) {
          cx = 500 - car.t * 1000;
          cy = 179;
          ang = Math.PI;
        } else if (car.lane === 2) {
          cx = -346;
          cy = -230 + car.t * 520;
          ang = Math.PI / 2;
        } else {
          // Circling parking lot looking for a spot
          const p = car.t * 4;
          if (p < 1) { cx = -290 + p * 118; cy = -14; ang = 0; }
          else if (p < 2) { cx = -172; cy = -14 + (p - 1) * 156; ang = Math.PI / 2; }
          else if (p < 3) { cx = -172 - (p - 2) * 118; cy = 142; ang = Math.PI; }
          else { cx = -290; cy = 142 - (p - 3) * 156; ang = -Math.PI / 2; }
        }
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.fillStyle = car.color;
        ctx.beginPath();
        ctx.roundRect(-car.length / 2, -5, car.length, 10, 3);
        ctx.fill();
        // Headlights
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(car.length / 2 - 2, -4, 2.5, 2.5);
        ctx.fillRect(car.length / 2 - 2, 1.5, 2.5, 2.5);
        // Brake lights glow bright red during heavy traffic!
        if (brakeGlow) {
          ctx.fillStyle = '#ff2e4c';
          ctx.fillRect(-car.length / 2 - 1.5, -4, 3, 3);
          ctx.fillRect(-car.length / 2 - 1.5, 1, 3, 3);
        }
        ctx.restore();
      });

      // Outer Red-Brick Victory Field Stadium Bowl
      ctx.fillStyle = '#7c2d23';
      ctx.beginPath();
      ctx.arc(0, 82, 198, -Math.PI * 0.08, Math.PI * 1.08);
      ctx.lineTo(0, -172);
      ctx.closePath();
      ctx.fill();

      // Seating Concourse Concrete Ring
      ctx.fillStyle = '#1f2c3d';
      ctx.beginPath();
      ctx.arc(0, 82, 184, -Math.PI * 0.06, Math.PI * 1.06);
      ctx.fill();

      // Upper Grass Playing Surface with Crisp Mowed Stripes
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 96);
      ctx.lineTo(-170, -68);
      ctx.quadraticCurveTo(0, -210, 170, -68);
      ctx.closePath();
      ctx.clip();

      const grassBase = ctx.createRadialGradient(0, -10, 10, 0, -30, 210);
      grassBase.addColorStop(0, '#2c7a3f');
      grassBase.addColorStop(1, '#1c532c');
      ctx.fillStyle = grassBase;
      ctx.fillRect(-210, -220, 420, 340);

      // Diagonal mowed stripes
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let x = -220; x < 240; x += 28) {
        ctx.fillRect(x, -220, 14, 340);
      }
      ctx.restore();

      // Outfield Wall Rim & Warning Track
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(-162, -62);
      ctx.quadraticCurveTo(0, -198, 162, -62);
      ctx.stroke();

      ctx.strokeStyle = '#164030';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-168, -66);
      ctx.quadraticCurveTo(0, -206, 168, -66);
      ctx.stroke();

      // Foul Lines
      ctx.strokeStyle = 'rgba(255,255,255,0.82)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-162, -62);
      ctx.lineTo(0, 86);
      ctx.lineTo(162, -62);
      ctx.stroke();

      // Infield Dirt Diamond
      ctx.fillStyle = '#c2834b';
      ctx.beginPath();
      ctx.arc(0, 24, 62, Math.PI, Math.PI * 2);
      ctx.lineTo(0, 92);
      ctx.closePath();
      ctx.fill();

      // Inner Infield Grass
      ctx.fillStyle = '#28733b';
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(44, 20);
      ctx.lineTo(0, 66);
      ctx.lineTo(-44, 20);
      ctx.closePath();
      ctx.fill();

      // Pitcher's Mound
      ctx.fillStyle = '#c98e55';
      ctx.beginPath();
      ctx.arc(0, 22, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillRect(-3.5, 20.5, 7, 2.2);

      // White Bases
      const drawBase = (x: number, y: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-4, -4, 8, 8);
        ctx.restore();
      };
      drawBase(0, -28); // 2nd
      drawBase(48, 20); // 1st
      drawBase(-48, 20); // 3rd
      // Home plate
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, 74, 5, 0, Math.PI * 2);
      ctx.fill();

      // Outfield Glowing Scoreboard
      ctx.fillStyle = '#0c1524';
      ctx.strokeStyle = '#d4a34b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-62, -196, 124, 30, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `IND ${s.game.homeScore} · VIS ${s.game.awayScore} · ${s.game.isTop ? '▲' : '▼'}${s.game.inning}`,
        0,
        -177,
      );
      ctx.textAlign = 'left';

      // Animated Crowd Dots in the Curved Bowl (with live Wave!)
      const fillRatio = Math.max(0.08, Math.min(1, s.fillPct / 100));
      if (anim.wavePhase >= 0) {
        anim.wavePhase += dt * 1.15;
        if (anim.wavePhase > 1.35) anim.wavePhase = -1;
      }
      fanDots.forEach((f) => {
        if (f.rank > fillRatio) return;
        let lift = 0;
        if (anim.wavePhase >= 0) {
          const norm = f.ang / Math.PI;
          const dist = Math.abs(norm - anim.wavePhase);
          if (dist < 0.14) lift = Math.cos((dist / 0.14) * Math.PI * 0.5) * 6.5;
        }
        const fx = Math.cos(f.ang) * f.rad;
        const fy = 82 + Math.sin(f.ang) * (f.rad * 0.5) - lift;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(fx, fy, lift > 2 ? 3.1 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      });

      // Fielders (subtle bobbing!)
      const fielders = [
        [0, 20, '#b51e2e'], // P
        [0, 82, '#1d4ed8'], // C
        [45, 8, '#f8fafc'], // 1B
        [20, -18, '#f8fafc'], // 2B
        [-22, -18, '#f8fafc'], // SS
        [-45, 8, '#f8fafc'], // 3B
        [-88, -75, '#f8fafc'], // LF
        [0, -110, '#f8fafc'], // CF
        [88, -75, '#f8fafc'], // RF
      ] as [number, number, string][];
      fielders.forEach(([fx, fy, col], i) => {
        const bob = s.reducedMotion ? 0 : Math.sin(t * 2.5 + i) * 1.4;
        ctx.fillStyle = col;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(fx, fy + bob, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Baserunners on active bases
      if (s.game.bases?.[0]) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(54, 16, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      if (s.game.bases?.[1]) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(0, -34, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      if (s.game.bases?.[2]) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(-54, 16, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Automated ambient live play pitch/hit loop so the diamond is always alive!
      if (!s.kidGame.active && !anim.ballActive && t - anim.lastPitchAt > 4.6) {
        anim.lastPitchAt = t;
        launchAnimatedHit(Math.random() < 0.24);
      }

      // Animated Sprint Runner around bases after a hit
      if (anim.runnerT >= 0) {
        anim.runnerT += dt * 0.42;
        const pts: [number, number][] = [
          [0, 74],
          [48, 20],
          [0, -28],
          [-48, 20],
          [0, 74],
        ];
        const maxSeg = anim.ballIsHr ? 4 : 1;
        const rawPos = anim.runnerT * (anim.ballIsHr ? 3.5 : 1.8);
        // A bad frame time (NaN on the first frame) must not index past the base path
        const pos = Number.isFinite(rawPos) ? Math.max(0, Math.min(maxSeg, rawPos)) : maxSeg;
        const seg = Math.min(3, Math.floor(pos));
        const frac = pos - seg;
        const rx = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * frac;
        const ry = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * frac;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(rx, ry, 4.8, 0, Math.PI * 2);
        ctx.fill();
        if (pos >= maxSeg) anim.runnerT = -1;
      }

      // Animated Hit Ball Trajectory + Glowing Trail
      if (anim.ballActive) {
        anim.ballT += dt * (anim.ballIsHr ? 0.56 : 0.9);
        const p = Math.min(1, anim.ballT);
        const bx = anim.ballStartX + (anim.ballEndX - anim.ballStartX) * p;
        const by =
          anim.ballStartY +
          (anim.ballEndY - anim.ballStartY) * p -
          Math.sin(p * Math.PI) * anim.ballArc;
        anim.ballTrail.push({ x: bx, y: by });
        if (anim.ballTrail.length > 14) anim.ballTrail.shift();

        ctx.strokeStyle = anim.ballIsHr ? 'rgba(251,191,36,0.75)' : 'rgba(255,255,255,0.6)';
        ctx.lineWidth = anim.ballIsHr ? 3.2 : 2;
        ctx.beginPath();
        anim.ballTrail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx, by, anim.ballIsHr ? 4.8 : 3.6, 0, Math.PI * 2);
        ctx.fill();

        if (p >= 1) {
          anim.ballActive = false;
        }
      }

      // Clickable Concourse Stand Markers with Live Growing Fan Queues!
      const hitboxes: { x: number; y: number; r: number; stand: StandStatus }[] = [];
      const standAngles = [Math.PI * 0.16, Math.PI * 0.34, Math.PI * 0.5, Math.PI * 0.68, Math.PI * 0.84];
      s.liveStands.slice(0, 5).forEach((stand, idx) => {
        const ang = standAngles[idx] ?? Math.PI * 0.5;
        const sx = Math.cos(ang) * 195;
        const sy = 82 + Math.sin(ang) * 102;
        const isCritical = stand.queueMin >= 8 || stand.inventoryPct < 30;
        const isWarn = stand.queueMin >= 5 || stand.inventoryPct < 55;
        const ringColor = isCritical ? '#fb7185' : isWarn ? '#fbbf24' : '#34d399';
        const pulse = isCritical ? 1 + 0.25 * Math.sin(t * 7) : 1;

        ctx.fillStyle = 'rgba(11, 17, 26, 0.9)';
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(sx, sy, 13 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Tiny visible fan dots queuing in front of this stand!
        const qDots = Math.min(8, Math.max(1, Math.round(stand.queueMin * 0.85)));
        for (let q = 0; q < qDots; q++) {
          ctx.fillStyle = q % 2 === 0 ? '#f8fafc' : ringColor;
          ctx.beginPath();
          ctx.arc(sx - 18 + q * 5, sy + 18 + (q % 2) * 3, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(stand.kind === 'merch' ? 'M' : '$', sx, sy + 3);
        ctx.fillStyle = ringColor;
        ctx.fillText(`${stand.queueMin.toFixed(1)}m`, sx, sy + 30);
        ctx.textAlign = 'left';

        hitboxes.push({ x: sx, y: sy, r: 22, stand });
      });
      anim.standHitboxes = hitboxes;

      // Floating Celebration Particles & Fireworks
      for (let i = anim.particles.length - 1; i >= 0; i--) {
        const pt = anim.particles[i];
        pt.life += dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 90 * dt;
        const a = Math.max(0, 1 - pt.life / pt.maxLife);
        if (a <= 0) {
          anim.particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Quick Canvas Hit Banner
      if (anim.bannerLife > 0) {
        anim.bannerLife -= dt;
        ctx.globalAlpha = Math.min(1, anim.bannerLife * 1.4);
        ctx.fillStyle = '#fde047';
        ctx.font = '900 32px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(anim.bannerText, 0, -90 - (1.9 - anim.bannerLife) * 14);
        ctx.textAlign = 'left';
        ctx.globalAlpha = 1;
      }

      // Dusk / Night Stadium Floodlight Glow Cones
      if (s.hourOfDay >= 17.5 || s.hourOfDay < 6.5) {
        [
          [-165, -88],
          [165, -88],
          [-125, 118],
          [125, 118],
        ].forEach(([lx, ly]) => {
          const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, 120);
          g.addColorStop(0, 'rgba(255, 244, 200, 0.55)');
          g.addColorStop(1, 'rgba(255, 244, 200, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(lx, ly, 120, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      ctx.restore();

      // Screen-Space Weather FX (Rain / Snow / Fog)
      if (s.weather === 'rain' || s.weather === 'storm') {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.38)';
        ctx.lineWidth = 1.4;
        anim.rain.forEach((drop) => {
          if (!s.reducedMotion) {
            drop.y = (drop.y + dt * drop.speed) % 1;
            drop.x = (drop.x - dt * 0.14 + 1) % 1;
          }
          const rx = drop.x * width;
          const ry = drop.y * height;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 4, ry + drop.len);
          ctx.stroke();
        });
      } else if (s.weather === 'snow') {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
        anim.rain.forEach((fl) => {
          if (!s.reducedMotion) {
            fl.y = (fl.y + dt * fl.speed * 0.18) % 1;
            fl.x = (fl.x + Math.sin(t + fl.len) * dt * 0.03 + 1) % 1;
          }
          ctx.beginPath();
          ctx.arc(fl.x * width, fl.y * height, 2.2, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (s.weather === 'fog') {
        ctx.fillStyle = 'rgba(203, 213, 225, 0.18)';
        ctx.fillRect(0, 0, width, height);
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const anim = animRef.current;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    // Transform click into world coords to check concourse stand hitboxes
    const wx = (px - rect.width / 2 + anim.camX * anim.camZoom) / anim.camZoom;
    const wy = (py - rect.height * 0.52 + anim.camY * anim.camZoom) / anim.camZoom;

    for (const hb of anim.standHitboxes) {
      if (Math.hypot(wx - hb.x, wy - hb.y) <= hb.r) {
        onSelectStand(hb.stand);
        return;
      }
    }
    if (kidGame.active) {
      launchAnimatedHit(Math.random() < 0.45);
    }
    onFieldAction();
  };

  return (
    <div className="absolute inset-0 h-full w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        className="block h-full w-full cursor-pointer touch-none"
      />

      {/* Non-blocking 2D Live Mode Pill with Retry 3D action */}
      <div
        className="pointer-events-auto fixed left-1/2 top-[max(3.65rem,calc(env(safe-area-inset-top)+3.15rem))] z-15 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#d4a34b]/45 px-3 py-1 text-[10px] font-bold text-[#fde68a] shadow-lg"
        style={{ backgroundColor: 'rgba(11, 17, 26, 0.86)' }}
      >
        <Sparkles className="h-3 w-3 text-emerald-300" />
        <span>2D Live View Active</span>
        <button
          type="button"
          onClick={onRetry3D}
          className="ml-1 flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950 transition hover:bg-amber-300 cursor-pointer"
        >
          <RefreshCw className="h-2.5 w-2.5" />
          <span>Retry 3D</span>
        </button>
      </div>
    </div>
  );
}
