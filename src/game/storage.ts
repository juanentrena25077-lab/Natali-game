import { MAX_LIVES, PowerUpState, START_LIVES } from './types';

export const SAVE_KEY = 'buenos_aires_natalia_save_v1';
const LEGACY_BEST_SCORE_KEY = 'buenos_aires_natalia_best_v1';
const LEGACY_UNLOCKED_KEY = 'buenos_aires_natalia_unlocked_v1';
const LEGACY_STARS_KEY = 'buenos_aires_natalia_stars_v1';
const LEGACY_POWERUPS_KEY = 'buenos_aires_natalia_powerups_v1';

export interface SavedGameState {
  version: 1;
  bestScore: number;
  unlockedUpTo: number;
  stars: number;
  lives: number;
  activeLevelId: number;
  playerSkin: 'hero' | 'sheet';
  powerUps: PowerUpState;
  completedLevels: number[];
  muted: boolean;
}

export function createDefaultSave(maxLevels: number): SavedGameState {
  return {
    version: 1,
    bestScore: 0,
    unlockedUpTo: Math.max(1, maxLevels - 1),
    stars: 0,
    lives: START_LIVES,
    activeLevelId: 1,
    playerSkin: 'hero',
    powerUps: {
      shield: false,
      speed: false,
      magnet: false,
      doubleJump: false,
    },
    completedLevels: [],
    muted: false,
  };
}

export function normalizeSavedState(raw: unknown, maxLevels: number): SavedGameState {
  const base = createDefaultSave(maxLevels);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const bestScore =
    typeof obj.bestScore === 'number' && Number.isFinite(obj.bestScore)
      ? Math.max(0, Math.floor(obj.bestScore))
      : 0;

  const minUnlocked = Math.max(1, maxLevels - 1);
  const unlockedUpTo =
    typeof obj.unlockedUpTo === 'number' && Number.isFinite(obj.unlockedUpTo)
      ? Math.max(minUnlocked, Math.min(maxLevels, Math.floor(obj.unlockedUpTo)))
      : minUnlocked;

  const stars =
    typeof obj.stars === 'number' && Number.isFinite(obj.stars)
      ? Math.max(0, Math.floor(obj.stars))
      : 0;

  const lives =
    typeof obj.lives === 'number' && Number.isFinite(obj.lives)
      ? Math.max(START_LIVES, Math.min(MAX_LIVES, Math.floor(obj.lives)))
      : START_LIVES;

  const activeLevelId =
    typeof obj.activeLevelId === 'number' && Number.isFinite(obj.activeLevelId)
      ? Math.max(1, Math.min(unlockedUpTo, Math.floor(obj.activeLevelId)))
      : 1;

  const playerSkin: 'hero' | 'sheet' = obj.playerSkin === 'sheet' ? 'sheet' : 'hero';

  const rawPups = (obj.powerUps && typeof obj.powerUps === 'object'
    ? obj.powerUps
    : {}) as Partial<PowerUpState>;
  const powerUps: PowerUpState = {
    shield: !!rawPups.shield,
    speed: !!rawPups.speed,
    magnet: !!rawPups.magnet,
    doubleJump: !!rawPups.doubleJump,
  };

  const completedLevels = Array.isArray(obj.completedLevels)
    ? Array.from(
        new Set(
          obj.completedLevels
            .filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
            .map((n) => Math.floor(n))
            .filter((n) => n >= 1 && n <= maxLevels),
        ),
      ).sort((a, b) => a - b)
    : [];

  const muted = typeof obj.muted === 'boolean' ? obj.muted : false;

  return {
    version: 1,
    bestScore,
    unlockedUpTo,
    stars,
    lives,
    activeLevelId,
    playerSkin,
    powerUps,
    completedLevels,
    muted,
  };
}

export function loadSavedGame(maxLevels: number): SavedGameState {
  if (typeof localStorage === 'undefined') return createDefaultSave(maxLevels);
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      return normalizeSavedState(JSON.parse(raw), maxLevels);
    }

    // One-time migration from earlier per-field keys so existing players keep their progress
    const legacyBest = localStorage.getItem(LEGACY_BEST_SCORE_KEY);
    const legacyUnlock = localStorage.getItem(LEGACY_UNLOCKED_KEY);
    const legacyStars = localStorage.getItem(LEGACY_STARS_KEY);
    const legacyPups = localStorage.getItem(LEGACY_POWERUPS_KEY);
    if (legacyBest || legacyUnlock || legacyStars || legacyPups) {
      const migrated = normalizeSavedState(
        {
          bestScore: legacyBest ? parseInt(legacyBest, 10) : 0,
          unlockedUpTo: legacyUnlock ? parseInt(legacyUnlock, 10) : maxLevels - 1,
          stars: legacyStars ? parseInt(legacyStars, 10) : 0,
          powerUps: legacyPups ? JSON.parse(legacyPups) : {},
        },
        maxLevels,
      );
      persistSavedGame(migrated);
      return migrated;
    }
  } catch {
    // Ignore storage errors (private browsing, quota, etc.)
  }
  return createDefaultSave(maxLevels);
}

export function persistSavedGame(state: SavedGameState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function clearSavedGame(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(LEGACY_BEST_SCORE_KEY);
    localStorage.removeItem(LEGACY_UNLOCKED_KEY);
    localStorage.removeItem(LEGACY_STARS_KEY);
    localStorage.removeItem(LEGACY_POWERUPS_KEY);
  } catch {
    // Ignore storage errors
  }
}
