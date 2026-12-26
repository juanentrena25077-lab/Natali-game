import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Lock, Play, ShoppingBag } from 'lucide-react';
import { LevelDef, WORLD_LEVELS } from '../game/types';

interface WorldPlanetMapProps {
  unlockedUpTo: number;
  selectedLevelId: number;
  onSelectLevel: (level: LevelDef) => void;
  onPlayLevel: (level: LevelDef) => void;
  onOpenShop?: () => void;
  onBack: () => void;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function latLonToVec3(latDeg: number, lonDeg: number, r = 1): Vec3 {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  return {
    x: Math.cos(lat) * Math.sin(lon) * r,
    y: -Math.sin(lat) * r,
    z: Math.cos(lat) * Math.cos(lon) * r,
  };
}

function rotatePoint(p: Vec3, rotY: number, rotX: number): Vec3 {
  // Yaw around Y
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = p.x * cosY + p.z * sinY;
  const z1 = -p.x * sinY + p.z * cosY;
  const y1 = p.y;
  // Pitch around X
  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const y2 = y1 * cosX - z1 * sinX;
  const z2 = y1 * sinX + z1 * cosX;
  return { x: x1, y: y2, z: z2 };
}

// Stylized South America + Argentina + neighbors polygons in [lat, lon]
const SOUTH_AMERICA_BASE: Array<[number, number]> = [
  [11, -74], [9, -62], [4, -51], [-2, -41], [-8, -35], [-16, -39],
  [-24, -44], [-31, -50], [-36, -56], [-41, -64], [-47, -66], [-54, -67],
  [-55, -72], [-49, -75], [-40, -73], [-28, -71], [-18, -70], [-10, -78],
  [-2, -81], [6, -77],
];

const ARGENTINA_POLY: Array<[number, number]> = [
  [-22, -66], [-23, -62], [-26, -58], [-27.5, -55], [-30, -57], [-34, -58],
  [-38, -57.5], [-41, -63.5], [-44, -65], [-47.5, -66], [-51.5, -69], [-54.5, -67],
  [-54.5, -69.5], [-50, -72], [-43, -71.5], [-36, -70.5], [-29, -69.5], [-23, -67.5],
];

const ANDES_STRIP: Array<[number, number]> = [
  [-22, -67], [-28, -68], [-35, -69.2], [-42, -70.2], [-49, -71.2], [-53, -69.8],
  [-53, -72], [-47, -73.2], [-39, -72], [-31, -70.6], [-23, -68.5],
];

const AFRICA_PEEK: Array<[number, number]> = [
  [28, -10], [20, -16], [10, -14], [4, 2], [-4, 10], [-16, 12],
  [-30, 17], [-34, 25], [-20, 34], [0, 38], [14, 34], [26, 22],
];

const NORTH_AMERICA_PEEK: Array<[number, number]> = [
  [30, -82], [22, -88], [18, -96], [12, -86], [10, -78], [15, -75],
  [24, -76], [28, -80],
];

const ARCTIC_CAP: Array<[number, number]> = [
  [70, -120], [74, -40], [70, 20], [76, 80], [82, 160], [85, -160],
];

const ANTARCTIC_CAP: Array<[number, number]> = [
  [-74, -180], [-72, -150], [-71, -120], [-72, -90], [-73, -60], [-71, -30],
  [-72, 0], [-71, 30], [-72, 60], [-71, 90], [-72, 120], [-73, 150], [-74, 180],
  [-89, 180], [-89, -180],
];

function drawGlobePolygon(
  ctx: CanvasRenderingContext2D,
  coords: Array<[number, number]>,
  cx: number,
  cy: number,
  R: number,
  rotY: number,
  rotX: number,
  fill: string,
  stroke?: string,
  strokeW = 1.6,
) {
  let visibleCount = 0;
  const pts: Array<{ x: number; y: number; z: number }> = [];
  for (const [lat, lon] of coords) {
    const v = rotatePoint(latLonToVec3(lat, lon, 1), rotY, rotX);
    if (v.z > -0.15) visibleCount++;
    pts.push({ x: cx + v.x * R, y: cy + v.y * R, z: v.z });
  }
  if (visibleCount === 0) return;

  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = strokeW;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function drawHeartPin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  label: string,
  selected: boolean,
  locked: boolean,
  time: number,
) {
  const pulse = selected ? 1.18 + Math.sin(time * 6) * 0.06 : 1.0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * pulse, scale * pulse);

  // Warm golden aura when selected!
  if (selected && !locked) {
    const grad = ctx.createRadialGradient(0, -1, 2, 0, -1, 22);
    grad.addColorStop(0, 'rgba(255, 224, 102, 0.72)');
    grad.addColorStop(1, 'rgba(255, 224, 102, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -1, 22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Heart shape OR padlock shield for locked level 4
  if (locked) {
    ctx.strokeStyle = '#2b2130';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, -7, 6.5, Math.PI, 0);
    ctx.stroke();
    ctx.strokeStyle = '#d4dce6';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(-9, -6, 18, 15, 4);
    ctx.fillStyle = '#9aa6b5';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#2b2130';
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, 11);
    ctx.bezierCurveTo(-16, 2, -16, -12, -6.5, -12);
    ctx.bezierCurveTo(-2, -12, 0, -8, 0, -6.5);
    ctx.bezierCurveTo(0, -8, 2, -12, 6.5, -12);
    ctx.bezierCurveTo(16, -12, 16, 2, 0, 11);
    ctx.closePath();

    ctx.fillStyle = selected ? '#ff5294' : '#ff6ea6';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#2b2130';
    ctx.stroke();

    // Gloss highlight
    ctx.fillStyle = '#ffd1e4';
    ctx.beginPath();
    ctx.ellipse(-5.2, -5.8, 3.0, 2.0, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Level number
  ctx.font = 'bold 11px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2b2130';
  ctx.fillText(label, 0.8, locked ? 2.2 : -0.4);
  ctx.fillStyle = '#fff8ee';
  ctx.fillText(label, 0, locked ? 1.4 : -1.2);

  ctx.restore();
}

function drawFluffyCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, alpha = 0.94) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#c8dff0';
  ctx.beginPath();
  ctx.roundRect(-24, -4, 48, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.arc(-12, -2, 10, 0, Math.PI * 2);
  ctx.arc(0, -7, 13, 0, Math.PI * 2);
  ctx.arc(13, -2, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#5c7c9e';
  ctx.beginPath();
  ctx.roundRect(-24, -4, 48, 12, 6);
  ctx.stroke();
  ctx.restore();
}

export function WorldPlanetMap({
  unlockedUpTo,
  selectedLevelId,
  onSelectLevel,
  onPlayLevel,
  onOpenShop,
  onBack,
}: WorldPlanetMapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const selectedRef = useRef<number>(selectedLevelId);
  selectedRef.current = selectedLevelId;

  // Target Argentina facing straight toward camera!
  const rotRef = useRef({
    y: (62 * Math.PI) / 180,
    x: (35 * Math.PI) / 180,
    vy: 0,
    vx: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    dragDist: 0,
  });

  const pinScreenRefs = useRef<Array<{ level: LevelDef; x: number; y: number; z: number }>>([]);
  const [lockedNotice, setLockedNotice] = useState(false);

  const selectedLevel = WORLD_LEVELS.find((l) => l.id === selectedLevelId) ?? WORLD_LEVELS[0];
  const isSelectedLocked = selectedLevel.id > unlockedUpTo;

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        const nextIdx = Math.min(WORLD_LEVELS.length - 1, selectedRef.current);
        onSelectLevel(WORLD_LEVELS[nextIdx]);
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        const prevIdx = Math.max(0, selectedRef.current - 2);
        onSelectLevel(WORLD_LEVELS[prevIdx]);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        const lv = WORLD_LEVELS.find((l) => l.id === selectedRef.current) ?? WORLD_LEVELS[0];
        if (lv.id <= unlockedUpTo) {
          onPlayLevel(lv);
        } else {
          setLockedNotice(true);
        }
      } else if (e.code === 'Escape') {
        onBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [unlockedUpTo, onSelectLevel, onPlayLevel, onBack]);

  useEffect(() => {
    if (!lockedNotice) return;
    const t = setTimeout(() => setLockedNotice(false), 1800);
    return () => clearTimeout(t);
  }, [lockedNotice]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const W = 640;
    const H = 520;
    canvas.width = W;
    canvas.height = H;
    let time = 0;
    let lastTs = performance.now();

    const clouds = [
      { lat: 18, lon: -95, spd: 5.5, s: 0.92 },
      { lat: 12, lon: -18, spd: 4.8, s: 0.85 },
      { lat: -36, lon: -102, spd: 5.2, s: 0.88 },
      { lat: -48, lon: -12, spd: 4.0, s: 0.78 },
      { lat: 24, lon: 65, spd: 4.6, s: 0.9 },
    ];

    const sparkles = Array.from({ length: 18 }, (_, i) => ({
      a: (i * Math.PI * 2) / 18 + (i % 3) * 0.2,
      rad: 215 + (i % 4) * 20,
      spd: 0.08 + (i % 3) * 0.03,
      p: i * 1.1,
    }));

    const frame = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      time += dt;

      const rot = rotRef.current;
      if (!rot.dragging) {
        rot.y += rot.vy * dt;
        rot.x += rot.vx * dt;
        rot.vy *= 0.92;
        rot.vx *= 0.92;
        // Subtle idle living sway when settled
        if (Math.abs(rot.vy) < 0.02) {
          rot.y += Math.sin(time * 0.5) * 0.0007;
        }
        rot.x = Math.max(-0.25, Math.min(1.05, rot.x));
      }

      ctx.clearRect(0, 0, W, H);
      const cx = W * 0.5;
      const cy = H * 0.46;
      const R = 192;

      // Ambient orbiting sparkles behind globe
      sparkles.forEach((sp) => {
        const sx = cx + Math.cos(sp.a + time * sp.spd) * sp.rad;
        const sy = cy + Math.sin(sp.a + time * sp.spd) * sp.rad * 0.72;
        const alpha = 0.35 + 0.65 * Math.abs(Math.sin(time * 2.5 + sp.p));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#ffd95e';
        ctx.fillRect(sx - 1, sy - 5, 2, 10);
        ctx.fillRect(sx - 5, sy - 1, 10, 2);
        ctx.fillStyle = '#fff9d6';
        ctx.fillRect(sx - 1, sy - 1, 2, 2);
        ctx.restore();
      });

      // Back drifting clouds (behind horizon)
      const cloudProj = clouds.map((cl) => {
        const v = rotatePoint(latLonToVec3(cl.lat, cl.lon + time * cl.spd, 1.15), rot.y, rot.x);
        return { x: cx + v.x * R, y: cy + v.y * R, z: v.z, s: cl.s };
      });
      cloudProj.filter((c) => c.z < 0).forEach((c) => drawFluffyCloud(ctx, c.x, c.y, c.s * 0.85, 0.75));

      // Soft celestial atmosphere glow
      const halo = ctx.createRadialGradient(cx, cy, R - 6, cx, cy, R + 24);
      halo.addColorStop(0, 'rgba(130, 196, 240, 0.5)');
      halo.addColorStop(1, 'rgba(130, 196, 240, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, R + 24, 0, Math.PI * 2);
      ctx.fill();

      // Clipped 3D Planet Sphere!
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.clip();

      // Ocean base gradient matching reference palette
      const ocean = ctx.createRadialGradient(cx - 58, cy - 64, 24, cx, cy, R + 12);
      ocean.addColorStop(0, '#8ecceb');
      ocean.addColorStop(0.55, '#59a6cf');
      ocean.addColorStop(1, '#316a91');
      ctx.fillStyle = ocean;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

      // Animated crisp ocean wave ripples across front surface
      ctx.strokeStyle = 'rgba(215, 244, 255, 0.55)';
      ctx.lineWidth = 2;
      const waves = [
        [-12, -88], [-32, -84], [-42, -44], [-18, -32], [-50, -78], [5, -62], [-22, -16],
      ];
      waves.forEach(([lat, lon], idx) => {
        const v = rotatePoint(latLonToVec3(lat, lon + Math.sin(time + idx) * 1.4, 1), rot.y, rot.x);
        if (v.z > 0.1) {
          const wx = cx + v.x * R;
          const wy = cy + v.y * R;
          ctx.beginPath();
          ctx.moveTo(wx - 10, wy);
          ctx.quadraticCurveTo(wx - 5, wy - 3, wx, wy);
          ctx.quadraticCurveTo(wx + 5, wy + 3, wx + 10, wy);
          ctx.stroke();
        }
      });

      // Neighbors & polar caps
      drawGlobePolygon(ctx, NORTH_AMERICA_PEEK, cx, cy, R, rot.y, rot.x, '#8ab576', '#2b2130', 1.4);
      drawGlobePolygon(ctx, AFRICA_PEEK, cx, cy, R, rot.y, rot.x, '#d6c198', '#2b2130', 1.2);
      drawGlobePolygon(ctx, SOUTH_AMERICA_BASE, cx, cy, R, rot.y, rot.x, '#82b073', '#2b2130', 1.8);
      drawGlobePolygon(ctx, ARGENTINA_POLY, cx, cy, R, rot.y, rot.x, '#a6d268', '#2b2130', 2.0);
      drawGlobePolygon(ctx, ANDES_STRIP, cx, cy, R, rot.y, rot.x, '#dfc38e', '#786140', 1.1);
      drawGlobePolygon(ctx, ARCTIC_CAP, cx, cy, R, rot.y, rot.x, '#eef7fc', '#5c7c94', 1.1);
      drawGlobePolygon(ctx, ANTARCTIC_CAP, cx, cy, R, rot.y, rot.x, '#e9f4fb', '#7a9ab2', 1.2);

      // Tiny Malvinas islands!
      const malv = rotatePoint(latLonToVec3(-51.5, -59, 1), rot.y, rot.x);
      if (malv.z > 0) {
        ctx.fillStyle = '#9bc767';
        ctx.strokeStyle = '#2b2130';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(cx + malv.x * R, cy + malv.y * R, 7, 4, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Dotted golden adventure path connecting Levels 1 -> 2 -> 3 -> 4
      ctx.fillStyle = '#fff5b8';
      ctx.strokeStyle = '#2b2130';
      ctx.lineWidth = 0.9;
      for (let i = 0; i < WORLD_LEVELS.length - 1; i++) {
        const a = WORLD_LEVELS[i];
        const b = WORLD_LEVELS[i + 1];
        for (let s = 1; s < 8; s++) {
          const t = s / 8;
          const v = rotatePoint(
            latLonToVec3(a.lat + (b.lat - a.lat) * t, a.lon + (b.lon - a.lon) * t, 1.01),
            rot.y,
            rot.x,
          );
          if (v.z > 0) {
            ctx.beginPath();
            ctx.arc(cx + v.x * R, cy + v.y * R, 2.7, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
      }

      // Subtle curved shading for genuine 3D spherical volume!
      const shade = ctx.createRadialGradient(cx - 52, cy - 60, 12, cx, cy, R);
      shade.addColorStop(0, 'rgba(255, 250, 232, 0.20)');
      shade.addColorStop(0.62, 'rgba(0, 0, 0, 0)');
      shade.addColorStop(1, 'rgba(32, 24, 52, 0.42)');
      ctx.fillStyle = shade;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

      ctx.restore();

      // Crisp dark cartoon outer rim of the globe!
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#2b2130';
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      // === 3D STANDING LANDMARKS (Buenos Aires Obelisco, Jacarandás, Mate, Carpincho) ===
      const ba = rotatePoint(latLonToVec3(-34.6, -58.4, 1), rot.y, rot.x);
      if (ba.z > 0.08) {
        const bx = cx + ba.x * R;
        const by = cy + ba.y * R;
        const s = 0.72 + ba.z * 0.32;

        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(s, s);
        // Tiny purple jacarandá trees around BA
        [[-22, 4], [20, 6], [-12, 16]].forEach(([tx, ty]) => {
          ctx.fillStyle = '#634139';
          ctx.fillRect(tx - 1.5, ty - 2, 3, 9);
          ctx.fillStyle = '#9c6cd1';
          ctx.strokeStyle = '#2b2130';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(tx, ty - 5, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#cca0ef';
          ctx.beginPath();
          ctx.arc(tx - 2, ty - 7, 3.2, 0, Math.PI * 2);
          ctx.fill();
        });

        // Miniature Obelisco standing proud on Buenos Aires!
        ctx.fillStyle = '#f5ebe1';
        ctx.strokeStyle = '#2b2130';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-7, 6);
        ctx.lineTo(-4.5, -52);
        ctx.lineTo(0, -64);
        ctx.lineTo(4.5, -52);
        ctx.lineTo(7, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Right warm highlight face
        ctx.fillStyle = '#fff9f0';
        ctx.beginPath();
        ctx.moveTo(0, -64);
        ctx.lineTo(4.5, -52);
        ctx.lineTo(7, 6);
        ctx.lineTo(0, 6);
        ctx.closePath();
        ctx.fill();
        // Little waving Argentine flag atop the Obelisco!
        ctx.strokeStyle = '#2b2130';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -64);
        ctx.lineTo(0, -84);
        ctx.stroke();
        const wave = Math.sin(time * 5) * 2.2;
        ctx.fillStyle = '#74b9e8';
        ctx.fillRect(0, -84, 18, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, -80, 18, 4);
        ctx.fillStyle = '#74b9e8';
        ctx.fillRect(0, -76 + wave * 0.25, 18, 4);
        ctx.fillStyle = '#ffd44d';
        ctx.fillRect(7.5, -79.5, 3, 3);
        ctx.strokeStyle = '#2b2130';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(0, -84, 18, 12);
        ctx.restore();
      }

      // Cute floating mini mate in Cuyo/Pacific (clear of pins)
      const mate = rotatePoint(latLonToVec3(-35, -78, 1.02), rot.y, rot.x);
      if (mate.z > 0.2) {
        const mx = cx + mate.x * R;
        const my = cy + mate.y * R;
        ctx.fillStyle = '#7a4f34';
        ctx.strokeStyle = '#2b2130';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(mx, my, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#5a9946';
        ctx.fillRect(mx - 4, my - 5, 8, 2.5);
        ctx.strokeStyle = '#e6eef7';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(mx + 2, my - 4);
        ctx.lineTo(mx + 6, my - 11);
        ctx.stroke();
      }

      // Cute mini carpincho icon in Patagonia (clear of lock pin 7!)
      const capy = rotatePoint(latLonToVec3(-54.5, -54.5, 1.02), rot.y, rot.x);
      if (capy.z > 0.2) {
        const kx = cx + capy.x * R;
        const ky = cy + capy.y * R;
        ctx.fillStyle = '#c48a5c';
        ctx.strokeStyle = '#2b2130';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(kx, ky, 8.5, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(kx + 6, ky - 4, 4.5, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#2b2130';
        ctx.fillRect(kx + 6, ky - 5, 1.6, 1.6);
      }

      // === CLICKABLE 3D HEART LEVEL PINS ===
      const projectedPins: Array<{ level: LevelDef; x: number; y: number; z: number }> = [];
      WORLD_LEVELS.forEach((lv) => {
        const v = rotatePoint(latLonToVec3(lv.lat, lv.lon, 1.05), rot.y, rot.x);
        const px = cx + v.x * R;
        const py = cy + v.y * R;
        projectedPins.push({ level: lv, x: px, y: py, z: v.z });
      });
      pinScreenRefs.current = projectedPins;

      projectedPins
        .filter((p) => p.z > 0.05)
        .sort((a, b) => a.z - b.z)
        .forEach((p) => {
          drawHeartPin(
            ctx,
            p.x,
            p.y,
            0.56 + p.z * 0.20,
            String(p.level.id),
            p.level.id === selectedRef.current,
            p.level.id > unlockedUpTo,
            time,
          );
        });

      // Front drifting fluffy clouds!
      cloudProj.filter((c) => c.z >= 0).forEach((c) => drawFluffyCloud(ctx, c.x, c.y, c.s, 0.94));

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [unlockedUpTo]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = rotRef.current;
    r.dragging = true;
    r.lastX = e.clientX;
    r.lastY = e.clientY;
    r.dragDist = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = rotRef.current;
    if (!r.dragging) return;
    const dx = e.clientX - r.lastX;
    const dy = e.clientY - r.lastY;
    r.lastX = e.clientX;
    r.lastY = e.clientY;
    r.dragDist += Math.hypot(dx, dy);
    r.y += dx * 0.008;
    r.x = Math.max(-0.25, Math.min(1.05, r.x - dy * 0.006));
    r.vy = dx * 0.14;
    r.vx = -dy * 0.1;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = rotRef.current;
    r.dragging = false;
    if (r.dragDist < 10) {
      // Check if user tapped/clicked a heart level pin!
      const pt = toCanvasCoords(e.clientX, e.clientY);
      let best: { level: LevelDef; dist: number } | null = null;
      for (const pin of pinScreenRefs.current) {
        if (pin.z <= 0.05) continue;
        const d = Math.hypot(pt.x - pin.x, pt.y - pin.y);
        if (d < 34 && (!best || d < best.dist)) {
          best = { level: pin.level, dist: d };
        }
      }
      if (best) {
        if (best.level.id === selectedLevelId) {
          if (best.level.id <= unlockedUpTo) onPlayLevel(best.level);
          else setLockedNotice(true);
        } else {
          onSelectLevel(best.level);
        }
      }
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-between py-3 sm:py-5 px-4 bg-[radial-gradient(circle_at_50%_38%,#4b3e72_0%,#2d2342_55%,#1b1529_100%)] pointer-events-auto">
      {/* Top back button + subtle drag hint + Kiosco shop button */}
      <div className="w-full max-w-2xl flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="pixel-btn bg-[#43334c] hover:bg-[#574363] text-[#fff6e6] px-3 py-2 text-[10px] sm:text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>INICIO</span>
        </button>
        <div className="hidden sm:block text-[8px] sm:text-[10px] text-[#e6d6f5] pixel-text-shadow-sm">
          GIRÁ EL PLANETA ↻
        </div>
        {onOpenShop && (
          <button
            type="button"
            data-open-shop="true"
            onClick={onOpenShop}
            className="pixel-btn bg-[#d98a1c] hover:bg-[#eea030] text-[#fff8ee] px-3 py-2 text-[10px] sm:text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>KIOSCO</span>
          </button>
        )}
      </div>

      {/* Interactive 3D Planet Globe Canvas + Vintage Ribbon Banner */}
      <div className="relative flex flex-col items-center justify-center flex-1 min-h-0 w-full">
        <canvas
          ref={canvasRef}
          data-testid="world-planet-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-[min(92vw,52vh,520px)] h-auto cursor-grab active:cursor-grabbing touch-none select-none"
          aria-label="Mundo Natalia - Selector de niveles 3D"
        />

        {/* Classic pixel ribbon matching reference image */}
        <div className="-mt-4 sm:-mt-6 bg-[#f2dfc4] border-[3px] border-[#2b2130] shadow-[0_5px_0_rgba(24,15,30,0.65)] px-6 sm:px-9 py-2 flex items-center gap-2.5">
          <span className="text-[#ff5a96] text-sm sm:text-base leading-none">♥</span>
          <span className="text-[#3d2932] text-xs sm:text-base tracking-wider leading-none whitespace-nowrap">
            MUNDO NATALIA
          </span>
          <span className="text-[#ff5a96] text-sm sm:text-base leading-none">♥</span>
        </div>
      </div>

      {/* Compact level selector buttons + Play CTA */}
      <div className="flex flex-col items-center gap-2.5 w-full max-w-lg pb-1">
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          {WORLD_LEVELS.map((lv) => {
            const locked = lv.id > unlockedUpTo;
            const active = lv.id === selectedLevel.id;
            return (
              <button
                key={lv.id}
                type="button"
                onClick={() => onSelectLevel(lv)}
                className={`pixel-btn w-10 h-9 sm:w-11 sm:h-10 text-[11px] sm:text-xs flex items-center justify-center cursor-pointer ${
                  active
                    ? 'bg-[#ff649b] text-[#fff8ee]'
                    : locked
                      ? 'bg-[#5c5a69] text-[#d4d2de]'
                      : 'bg-[#43334c] hover:bg-[#574363] text-[#fff6e6]'
                }`}
                aria-label={`Nivel ${lv.code}: ${lv.name}`}
              >
                {locked ? <Lock className="w-3.5 h-3.5" /> : lv.id}
              </button>
            );
          })}
        </div>

        <div className="text-center">
          <div className="text-[11px] sm:text-xs text-[#ffd54a] pixel-text-shadow-sm">
            {selectedLevel.code} · {selectedLevel.name}
          </div>
          <div className="text-[8px] sm:text-[9px] text-[#f2e2fa] pixel-text-shadow-sm mt-1">
            {lockedNotice
              ? '¡Completá un nivel para desbloquearlo!'
              : `${selectedLevel.subtitle} · ${selectedLevel.enemies
                  .map((e) => e.toUpperCase())
                  .join(' + ')}`}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (isSelectedLocked) setLockedNotice(true);
            else onPlayLevel(selectedLevel);
          }}
          className={`pixel-btn px-8 py-3 text-xs sm:text-sm tracking-wider flex items-center gap-2 cursor-pointer ${
            isSelectedLocked
              ? 'bg-[#696378] text-[#ded9e6]'
              : 'bg-[#ff649b] hover:bg-[#ff79aa] text-[#fff8ee]'
          }`}
        >
          {isSelectedLocked ? <Lock className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span>{isSelectedLocked ? 'BLOQUEADO' : 'JUGAR NIVEL'}</span>
        </button>
      </div>
    </div>
  );
}
