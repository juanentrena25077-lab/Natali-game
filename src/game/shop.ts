import { MAX_LIVES, PowerUpId, PowerUpState } from './types';

export interface ShopItemDef {
  id: PowerUpId;
  name: string;
  desc: string;
  cost: number;
  badgeColor: string;
  shortLabel: string;
}

export const SHOP_ITEMS: ShopItemDef[] = [
  {
    id: 'extraLife',
    name: '+1 CORAZÓN',
    desc: 'Recuperá una vida extra (máx. 5).',
    cost: 4,
    badgeColor: '#ff649b',
    shortLabel: '♥',
  },
  {
    id: 'shield',
    name: 'ESCUDO CELESTE',
    desc: 'Absorbe 1 golpe de enemigo.',
    cost: 5,
    badgeColor: '#74b9e8',
    shortLabel: '⛨',
  },
  {
    id: 'speed',
    name: 'MATE TURBO',
    desc: 'Corré un 25% más rápido.',
    cost: 5,
    badgeColor: '#67b064',
    shortLabel: '»',
  },
  {
    id: 'magnet',
    name: 'IMÁN PORTEÑO',
    desc: 'Atrae estrellas y premios cercanos.',
    cost: 6,
    badgeColor: '#ffd54a',
    shortLabel: 'U',
  },
  {
    id: 'doubleJump',
    name: 'DOBLE SALTO',
    desc: 'Un segundo salto en el aire.',
    cost: 8,
    badgeColor: '#c38ef5',
    shortLabel: '▲▲',
  },
];

export function createEmptyPowerUps(): PowerUpState {
  return {
    shield: false,
    speed: false,
    magnet: false,
    doubleJump: false,
  };
}

export function canBuyShopItem(
  itemId: PowerUpId,
  stars: number,
  lives: number,
  powerUps: PowerUpState,
): { ok: boolean; reason?: 'owned' | 'max_lives' | 'stars' } {
  const def = SHOP_ITEMS.find((s) => s.id === itemId);
  if (!def) return { ok: false, reason: 'stars' };
  if (itemId === 'extraLife') {
    if (lives >= MAX_LIVES) return { ok: false, reason: 'max_lives' };
  } else if (powerUps[itemId]) {
    return { ok: false, reason: 'owned' };
  }
  if (stars < def.cost) return { ok: false, reason: 'stars' };
  return { ok: true };
}

export function applyShopPurchase(
  itemId: PowerUpId,
  stars: number,
  lives: number,
  powerUps: PowerUpState,
): { stars: number; lives: number; powerUps: PowerUpState; bought: boolean } {
  const check = canBuyShopItem(itemId, stars, lives, powerUps);
  if (!check.ok) {
    return { stars, lives, powerUps, bought: false };
  }
  const def = SHOP_ITEMS.find((s) => s.id === itemId)!;
  const nextPowerUps: PowerUpState = { ...powerUps };
  let nextLives = lives;
  if (itemId === 'extraLife') {
    nextLives = Math.min(MAX_LIVES, lives + 1);
  } else {
    nextPowerUps[itemId] = true;
  }
  return {
    stars: stars - def.cost,
    lives: nextLives,
    powerUps: nextPowerUps,
    bought: true,
  };
}
