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
    mapX: 148,
    mapY: 194,
    accent: '#9bd1f5',
    bgUrl: './assets/aistudio/Gemini_Generated_Image__16__5f94708d.jpeg',
  },
  {
    id: 'carpincho',
    title: 'EL GRAN CARPINCHO',
    subtitle: 'Mate hirviendo en Palermo',
    zone: 'PALERMO',
    maxHp: 135,
    mapX: 216,
    mapY: 88,
    accent: '#f7b267',
    bgUrl: './assets/aistudio/Gemini_Generated_Image__18__134a6a41.jpeg',
  },
  {
    id: 'termo',
    title: 'TERMO SUPREMO',
    subtitle: 'Presión total en El Monumental',
    zone: 'EL MONUMENTAL',
    maxHp: 160,
    mapX: 346,
    mapY: 198,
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

export interface NetPlayerHealth {
  hp: number;
  invuln: number;
  alive: boolean;
}

export function mergeGuestMotion(
  current: NetPlayerSnap,
  incoming: NetPlayerSnap,
): NetPlayerSnap {
  // Host stays strictly authoritative over Player 2's hp, invuln, and alive state
  return {
    ...incoming,
    hp: current.hp,
    invuln: current.invuln,
    alive: current.alive,
  };
}

export function randomRange(min: number, max: number, rng: () => number = Math.random): number {
  return min + (max - min) * rng();
}

export function pickRandomBossAttack<T extends string>(
  options: readonly T[],
  lastAttack: T | null,
  sameStreak: number,
  rng: () => number = Math.random,
): { attack: T; sameStreak: number } {
  if (options.length === 0) {
    throw new Error('options must not be empty');
  }
  if (options.length === 1) {
    return { attack: options[0], sameStreak: lastAttack === options[0] ? sameStreak + 1 : 1 };
  }
  // Never repeat the exact same attack 3 times in a row
  const pool =
    lastAttack && sameStreak >= 2 ? options.filter((o) => o !== lastAttack) : [...options];
  const weights = pool.map((o) => (o === lastAttack ? 0.45 : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  let picked = pool[pool.length - 1];
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      picked = pool[i];
      break;
    }
  }
  return {
    attack: picked,
    sameStreak: picked === lastAttack ? sameStreak + 1 : 1,
  };
}

export const MAP_HAND_HOLD = {
  restLen: 22,
  maxLen: 40,
  pullStrength: 6.5,
} as const;

export const ARENA_HAND_HOLD = {
  restLen: 26,
  maxLen: 54,
  pullStrength: 5.8,
} as const;

export interface HandHoldResult {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tension: number;
  dist: number;
}

export function applyHandHoldTether(
  a: { x: number; y: number; vx: number; vy: number },
  b: { x: number; y: number },
  opts: {
    restLen: number;
    maxLen: number;
    pullStrength: number;
    dt: number;
    verticalPull?: boolean;
  },
): HandHoldResult {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= opts.restLen || dist < 0.0001) {
    return { x: a.x, y: a.y, vx: a.vx, vy: a.vy, tension: 0, dist };
  }

  const nx = dx / dist;
  const ny = dy / dist;
  const stretch = dist - opts.restLen;
  const range = Math.max(1, opts.maxLen - opts.restLen);
  const tension = Math.max(0, Math.min(1, stretch / range));

  // Cancel part of velocity moving away from partner and tug gently toward them
  let vx = a.vx;
  let vy = a.vy;
  const dot = vx * nx + vy * ny;
  if (dot < 0) {
    const resistance = 0.35 + tension * 0.6;
    vx -= nx * dot * resistance;
    if (opts.verticalPull) {
      vy -= ny * dot * resistance * 0.85;
    }
  }

  const pullPx = stretch * opts.pullStrength * opts.dt;
  let x = a.x + nx * pullPx;
  let y = a.y + (opts.verticalPull ? ny * pullPx * 0.8 : 0);

  // Soft-firm clamp past maxLen so hands never break apart
  if (dist > opts.maxLen) {
    const excess = dist - opts.maxLen;
    x += nx * excess * 0.65;
    if (opts.verticalPull) {
      y += ny * excess * 0.55;
    }
    // Give subtle pull velocity boost so jumping partner tugs grounded partner upward
    if (opts.verticalPull && ny < -0.35) {
      vy = Math.min(vy, -135 * Math.min(1, excess / 14 + 0.35));
    }
  }

  return { x, y, vx, vy, tension, dist };
}

export type CoopMessage =
  | { t: 'map_pos'; x: number; y: number; facing: 1 | -1; moving: boolean; defeated: CoopBossId[] }
  | { t: 'enter_boss'; bossId: CoopBossId }
  | { t: 'guest_input'; p2: NetPlayerSnap; firedShot?: { x: number; y: number; vx: number; vy: number } }
  | { t: 'boss_hit'; dmg: number }
  | {
      t: 'host_state';
      p1: NetPlayerSnap;
      p2Health?: NetPlayerHealth;
      boss: NetBossSnap;
      shots: NetProjectileSnap[];
      status: 'fight' | 'win' | 'lose';
      elapsed: number;
      defeated: CoopBossId[];
    }
  | { t: 'damage_p2'; hp: number; invuln: number; alive: boolean }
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

export type CoopCharacterKey = 'juan' | 'natalia';

export interface CoopSkinDef {
  id: string;
  character: CoopCharacterKey;
  name: string;
  tagline: string;
  unlocked: boolean;
  primaryColor: string;
  accentColor: string;
  swatchTop: string;
  swatchBottom: string;
}

export const COOP_SKINS: readonly CoopSkinDef[] = [
  {
    id: 'juan-clasico',
    character: 'juan',
    name: 'Clásico Porteño',
    tagline: 'Aspecto original de Juan',
    unlocked: true,
    primaryColor: '#4c4c57',
    accentColor: '#ffd54a',
    swatchTop: '#3e3942',
    swatchBottom: '#4b6fa8',
  },
  {
    id: 'juan-river',
    character: 'juan',
    name: 'Banda Roja',
    tagline: 'Edición El Monumental',
    unlocked: false,
    primaryColor: '#f5f2eb',
    accentColor: '#d92638',
    swatchTop: '#f5f2eb',
    swatchBottom: '#2b2130',
  },
  {
    id: 'juan-gaucho',
    character: 'juan',
    name: 'Mate Nocturno',
    tagline: 'Poncho y boina criolla',
    unlocked: false,
    primaryColor: '#6f4e37',
    accentColor: '#7dc96b',
    swatchTop: '#7e4a35',
    swatchBottom: '#3c2c24',
  },
  {
    id: 'juan-obelisco',
    character: 'juan',
    name: 'Obelisco Dorado',
    tagline: 'Recompensa de los 3 jefes',
    unlocked: false,
    primaryColor: '#ffd54a',
    accentColor: '#ff8a3d',
    swatchTop: '#ffd54a',
    swatchBottom: '#3a2d4c',
  },
  {
    id: 'nat-clasico',
    character: 'natalia',
    name: 'Clásico Porteño',
    tagline: 'Aspecto original de Natalia',
    unlocked: true,
    primaryColor: '#ff649b',
    accentColor: '#ffd54a',
    swatchTop: '#ff649b',
    swatchBottom: '#3e3b6b',
  },
  {
    id: 'nat-jacaranda',
    character: 'natalia',
    name: 'Jacarandá Pop',
    tagline: 'Tonos violetas de Palermo',
    unlocked: false,
    primaryColor: '#9b6bc7',
    accentColor: '#f2b8ff',
    swatchTop: '#9b6bc7',
    swatchBottom: '#45345e',
  },
  {
    id: 'nat-tango',
    character: 'natalia',
    name: 'Gala San Telmo',
    tagline: 'Rojo intenso de milonga',
    unlocked: false,
    primaryColor: '#c92a49',
    accentColor: '#ffd54a',
    swatchTop: '#c92a49',
    swatchBottom: '#281d2d',
  },
  {
    id: 'nat-albiceleste',
    character: 'natalia',
    name: 'Albiceleste',
    tagline: 'Recompensa de los 3 jefes',
    unlocked: false,
    primaryColor: '#74b9e8',
    accentColor: '#fff8ee',
    swatchTop: '#74b9e8',
    swatchBottom: '#f2f6fb',
  },
];

export interface CoopSkinSelection {
  juan: string;
  natalia: string;
}

export const COOP_SKINS_KEY = 'buenos_aires_coop_skins_v1';

export function loadCoopSkins(): CoopSkinSelection {
  const defaults: CoopSkinSelection = { juan: 'juan-clasico', natalia: 'nat-clasico' };
  if (typeof localStorage === 'undefined') return defaults;
  try {
    const raw = localStorage.getItem(COOP_SKINS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<CoopSkinSelection>;
    const validJuan = COOP_SKINS.some((s) => s.id === parsed.juan && s.character === 'juan' && s.unlocked)
      ? (parsed.juan as string)
      : defaults.juan;
    const validNat = COOP_SKINS.some((s) => s.id === parsed.natalia && s.character === 'natalia' && s.unlocked)
      ? (parsed.natalia as string)
      : defaults.natalia;
    return { juan: validJuan, natalia: validNat };
  } catch {
    return defaults;
  }
}

export function saveCoopSkins(sel: CoopSkinSelection): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(COOP_SKINS_KEY, JSON.stringify(sel));
  } catch {
    // Ignore storage errors
  }
}

