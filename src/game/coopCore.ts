export type CoopRole = 'host' | 'guest' | 'solo';

export type CoopBossId = 'palomon' | 'carpincho' | 'termo';

export interface CoopBossDef {
  id: CoopBossId;
  title: string;
  subtitle: string;
  zone: string;
  maxHp: number;
  mapX: number; // Logical 480x270 overworld coordinates
  mapY: number;
  accent: string;
  bgUrl: string;
}

export const ARENA_W = 480;
export const ARENA_H = 270;
export const ARENA_GROUND_Y = 224;
export const MAP_W = 480;
export const MAP_H = 270;

export const COOP_BOSSES: CoopBossDef[] = [
  {
    id: 'palomon',
    title: 'EL REY PALOMÓN',
    subtitle: 'Tormenta de plumas en Plaza de Mayo',
    zone: 'PLAZA DE MAYO',
    maxHp: 110,
    mapX: 118,
    mapY: 162,
    accent: '#9bd1f5',
    bgUrl: './assets/aistudio/Gemini_Generated_Image__16__5f94708d.jpeg',
  },
  {
    id: 'carpincho',
    title: 'EL GRAN CARPINCHO',
    subtitle: 'Mate hirviendo en Palermo',
    zone: 'PALERMO',
    maxHp: 135,
    mapX: 244,
    mapY: 118,
    accent: '#f7b267',
    bgUrl: './assets/aistudio/Gemini_Generated_Image__18__134a6a41.jpeg',
  },
  {
    id: 'termo',
    title: 'TERMO SUPREMO',
    subtitle: 'Presión total en El Monumental',
    zone: 'EL MONUMENTAL',
    maxHp: 160,
    mapX: 368,
    mapY: 158,
    accent: '#ff5a76',
    bgUrl: './assets/aistudio/Gemini_Generated_Image__23__092a6b51.jpeg',
  },
];

export const ARENA_PLATFORMS: ReadonlyArray<{ x: number; y: number; w: number }> = [
  { x: 46, y: 174, w: 72 },
  { x: 168, y: 154, w: 76 },
  { x: 96, y: 130, w: 58 },
];

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const PEER_PREFIX = 'ba-nat-coop-';

export function generateShortRoomCode(rng: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += ROOM_ALPHABET[Math.floor(rng() * ROOM_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

export function toPeerId(code: string): string {
  return `${PEER_PREFIX}${normalizeRoomCode(code)}`;
}

export function findNearbyBossNode(
  x: number,
  y: number,
  radius = 36,
): CoopBossDef | null {
  let best: CoopBossDef | null = null;
  let bestDist = radius;
  for (const b of COOP_BOSSES) {
    const d = Math.hypot(x - b.mapX, y - b.mapY);
    if (d <= bestDist) {
      bestDist = d;
      best = b;
    }
  }
  return best;
}

export function computeBossPhase(hp: number, maxHp: number): 1 | 2 {
  return hp <= maxHp * 0.5 ? 2 : 1;
}

export function circleHitsRect(
  cx: number,
  cy: number,
  r: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): boolean {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}

export interface NetPlayerSnap {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  anim: 'idle' | 'run' | 'jump' | 'fall' | 'crouch' | 'hurt';
  attacking: boolean;
  jumping: boolean;
  hp: number;
  invuln: number;
  alive: boolean;
}

export interface NetProjectileSnap {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  owner: 'p1' | 'p2' | 'boss';
  kind: 'bolt' | 'feather' | 'mate' | 'steam' | 'cork' | 'crumb';
}

export interface NetBossSnap {
  id: CoopBossId;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  state: 'idle' | 'telegraph' | 'charge' | 'swoop' | 'volley' | 'enraged' | 'ko';
  flash: number;
  dir: 1 | -1;
}

export type CoopMessage =
  | { t: 'map_pos'; x: number; y: number; facing: 1 | -1; moving: boolean; defeated: CoopBossId[] }
  | { t: 'enter_boss'; bossId: CoopBossId }
  | { t: 'guest_input'; p2: NetPlayerSnap; firedShot?: { x: number; y: number; vx: number; vy: number } }
  | { t: 'boss_hit'; dmg: number }
  | { t: 'host_state'; p1: NetPlayerSnap; boss: NetBossSnap; shots: NetProjectileSnap[]; status: 'fight' | 'win' | 'lose'; elapsed: number; defeated: CoopBossId[] }
  | { t: 'revive_p2' }
  | { t: 'rematch'; bossId: CoopBossId }
  | { t: 'back_map' }
  | { t: 'leave' };

export const COOP_DEFEATED_KEY = 'buenos_aires_coop_defeated_v1';

export function loadDefeatedBosses(): CoopBossId[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(COOP_DEFEATED_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter((id): id is CoopBossId =>
      id === 'palomon' || id === 'carpincho' || id === 'termo',
    );
  } catch {
    return [];
  }
}

export function saveDefeatedBosses(ids: CoopBossId[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(COOP_DEFEATED_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // Ignore storage errors
  }
}
