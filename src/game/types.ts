export const INTERNAL_W = 480;
export const INTERNAL_H = 270;
export const TILE = 16;
export const GROUND_ROW = 13; // y = 208
export const LEVEL_ROWS = 17;
export const LEVEL_COLS = 296; // ~4736 px rich adventure (~55-80s joyful run)
export const MAX_TIME = 360;
export const START_LIVES = 3;
export const MAX_LIVES = 5;
export const PLAYER_STAND_H = 24;
export const PLAYER_CROUCH_H = 14;
export const ABILITY_DURATION = 5.5;

export function getConsumableAbilityGain(kind: CollectibleKind): number {
  if (kind === 'mate') return 35;
  if (kind === 'alfajor') return 35;
  if (kind === 'pastelito') return 25;
  return 0;
}

export function getCharacterAbilityBubble(skin: 'hero' | 'sheet'): string {
  return skin === 'hero' ? '¡Amor, voy por vos!' : '¡Voy por ustedes, mieldas!';
}

export type PlayerAnimState =
  | 'idle'
  | 'run1'
  | 'run2'
  | 'jump'
  | 'fall'
  | 'land'
  | 'celebrate'
  | 'crouch'
  | 'hurt';

export const PHYSICS = {
  gravity: 740,
  maxFall: 360,
  moveAccel: 760,
  airAccel: 520,
  friction: 880,
  maxSpeed: 118,
  jumpVel: -322,
  jumpCutFactor: 0.48,
  stompBounceVel: -225,
  coyoteDuration: 0.11,
  jumpBufferDuration: 0.12,
  invulnDuration: 1.5,
  hitstopHeavy: 0.055,
  hitstopBreak: 0.035,
  koDuration: 0.55,
  maxDt: 0.05,
} as const;

export type GamePhase =
  | 'title'
  | 'worldmap'
  | 'shop'
  | 'playing'
  | 'paused'
  | 'victory'
  | 'gameover';

export type PowerUpId = 'extraLife' | 'shield' | 'speed' | 'magnet' | 'doubleJump';

export interface PowerUpState {
  shield: boolean;
  speed: boolean;
  magnet: boolean;
  doubleJump: boolean;
}

export type LevelTheme =
  | 'sunset'
  | 'golden'
  | 'twilight'
  | 'caminito'
  | 'morning'
  | 'river'
  | 'monumental'
  | 'finale';

export interface LevelDef {
  id: number;
  code: string;
  name: string;
  subtitle: string;
  theme: LevelTheme;
  enemies: readonly EnemyKind[];
  seed: number;
  lat: number;
  lon: number;
}

export const WORLD_LEVELS: LevelDef[] = [
  {
    id: 1,
    code: '1-1',
    name: 'PLAZA DE MAYO',
    subtitle: 'Palomas al atardecer',
    theme: 'sunset',
    enemies: ['paloma'],
    seed: 20261225,
    lat: -17,
    lon: -65,
  },
  {
    id: 2,
    code: '1-2',
    name: 'SAN TELMO',
    subtitle: 'Adoquines y carpinchos',
    theme: 'golden',
    enemies: ['carpincho', 'cono'],
    seed: 20270114,
    lat: -22.5,
    lon: -55,
  },
  {
    id: 3,
    code: '1-3',
    name: 'PALERMO',
    subtitle: 'Jacarandás y pichichos',
    theme: 'twilight',
    enemies: ['mosquito', 'pichicho'],
    seed: 20270214,
    lat: -27.5,
    lon: -69,
  },
  {
    id: 4,
    code: '1-4',
    name: 'LA BOCA',
    subtitle: 'Caminito y teros',
    theme: 'caminito',
    enemies: ['tero', 'paloma'],
    seed: 20270305,
    lat: -33,
    lon: -57.5,
  },
  {
    id: 5,
    code: '1-5',
    name: 'RECOLETA',
    subtitle: 'Balcones y termos',
    theme: 'morning',
    enemies: ['termo', 'cono'],
    seed: 20270412,
    lat: -38.5,
    lon: -69.5,
  },
  {
    id: 6,
    code: '1-6',
    name: 'PUERTO MADERO',
    subtitle: 'Puentes sobre el río',
    theme: 'river',
    enemies: ['carpincho', 'mosquito'],
    seed: 20270518,
    lat: -43.5,
    lon: -56,
  },
  {
    id: 7,
    code: '1-7',
    name: 'EL MONUMENTAL',
    subtitle: 'Cancha de River y gloria',
    theme: 'monumental',
    enemies: ['paloma', 'termo'],
    seed: 20270525,
    lat: -48.5,
    lon: -69,
  },
  {
    id: 8,
    code: '1-8',
    name: 'SUBTE AL AMOR',
    subtitle: 'Gran final porteña',
    theme: 'finale',
    enemies: ['tero', 'termo'],
    seed: 20270621,
    lat: -53.5,
    lon: -61,
  },
];

export type TileKind =
  | 'empty'
  | 'cobble_top'
  | 'cobble_fill'
  | 'baldosa_top'
  | 'baldosa_fill'
  | 'asphalt_top'
  | 'asphalt_crosswalk'
  | 'asphalt_pothole'
  | 'underground'
  | 'platform_stone'
  | 'scaffold'
  | 'brick'
  | 'brick_cracked'
  | 'question'
  | 'used';

export type QuestionReward = 'heart' | 'star' | 'alfajor' | 'mate';

export type CollectibleKind = 'heart' | 'star' | 'alfajor' | 'mate' | 'pastelito';

export type EnemyKind =
  | 'carpincho'
  | 'tero'
  | 'paloma'
  | 'cono'
  | 'mosquito'
  | 'pichicho'
  | 'termo';

export type PropKind =
  | 'farol'
  | 'jacaranda'
  | 'jacaranda_small'
  | 'kiosco'
  | 'parada'
  | 'bench'
  | 'planter'
  | 'barrier'
  | 'trash'
  | 'railing'
  | 'bollard'
  | 'pole'
  | 'building_front'
  | 'flag_ar'
  | 'flag_heart'
  | 'subte';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TileMeta {
  reward?: QuestionReward;
  bumpOffset: number;
  bumpVel: number;
  hitFlash: number;
}

export interface PropEntity {
  kind: PropKind;
  x: number;
  y: number; // bottom-center anchor Y in world px
  variant?: number;
}

export interface Collectible {
  id: number;
  kind: CollectibleKind;
  x: number;
  y: number;
  baseY: number;
  vy: number;
  vx: number;
  collected: boolean;
  spawnedFromBlock: boolean;
  bobPhase: number;
  life: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  dir: 1 | -1;
  alive: boolean;
  koTimer: number;
  animTime: number;
  state: 'patrol' | 'telegraph' | 'action' | 'idle';
  stateTimer: number;
  baseX: number;
  baseY: number;
  minX: number;
  maxX: number;
  onGround: boolean;
  hitFlash: number;
  speechText?: string;
  speechTimer?: number;
  speechShown?: boolean;
}

export interface Player {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  invulnTimer: number;
  animDist: number;
  scaleX: number;
  scaleY: number;
  hitFlash: number;
  celebrating: boolean;
  celebrateTimer: number;
  crouching: boolean;
  dropThroughTimer: number;
  airJumpsLeft: number;
  safeX: number;
  safeY: number;
}

export interface GoalState {
  flagX: number;
  nataliX: number;
  nataliY: number;
  subteX: number;
  groundY: number;
  reached: boolean;
}

export interface LevelData {
  cols: number;
  rows: number;
  tiles: TileKind[][];
  tileMeta: Map<string, TileMeta>;
  props: PropEntity[];
  collectibles: Collectible[];
  enemies: Enemy[];
  spawnX: number;
  spawnY: number;
  goal: GoalState;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  lives: number;
  stars: number;
  heartsCollected: number;
  alfajores: number;
  timeLeft: number;
  muted: boolean;
  progress: number; // 0..1
  combo: number;
  isTouchHint: boolean;
  playerSkin: 'hero' | 'sheet';
  levelId: number;
  levelCode: string;
  levelName: string;
  powerUps: PowerUpState;
  shopReturnPhase: 'worldmap' | 'victory';
  abilityCharge: number; // 0..100
  abilityActive: boolean;
  abilityTimeLeft: number;
}

export interface VictorySnapshot {
  score: number;
  bestScore: number;
  stars: number;
  timeUsed: number;
  livesLeft: number;
  progress: number;
}

export const PALETTE = {
  ink: '#2b2130',
  cream: '#fff6e6',
  skyTop: '#8e7bb8',
  skyMid: '#d59cae',
  skyLow: '#f8cb9c',
  cloudFill: '#fde8c5',
  cloudShade: '#e8a8a8',
  cloudRim: '#fff7e8',
  gold: '#ffd54a',
  goldDark: '#d98a1c',
  pink: '#ff649b',
  pinkLight: '#ffb3ce',
  pinkDark: '#c4316b',
  celeste: '#74b9e8',
  celesteDark: '#4a8ec2',
  jacarandaLight: '#cca0ef',
  jacarandaMid: '#9f6cd1',
  jacarandaDark: '#6b3e96',
  greenScaff: '#539464',
  greenScaffDark: '#315e3e',
  brick: '#be6742',
  brickDark: '#874025',
  brickLight: '#de8b5f',
  baldosa: '#e5d4b7',
  baldosaShade: '#c2ae91',
  cobble: '#8d847e',
  cobbleDark: '#5b5350',
  asphalt: '#6a6a74',
  asphaltDark: '#484852',
} as const;

export function tileKey(col: number, row: number): string {
  return `${col},${row}`;
}

export function isSolidTile(kind: TileKind): boolean {
  return kind !== 'empty' && kind !== 'asphalt_pothole';
}

export function isOneWayTile(kind: TileKind): boolean {
  return kind === 'scaffold' || kind === 'platform_stone';
}
