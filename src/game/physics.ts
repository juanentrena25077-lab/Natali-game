import {
  isOneWayTile,
  isSolidTile,
  LEVEL_COLS,
  LEVEL_ROWS,
  PHYSICS,
  Rect,
  TILE,
  TileKind,
} from './types';

export function aabbOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function clamp(val: number, min: number, max: number): number {
  return val < min ? min : val > max ? max : val;
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function getTileAt(tiles: TileKind[][], col: number, row: number): TileKind {
  if (col < 0 || col >= LEVEL_COLS) {
    return row >= 0 && row < LEVEL_ROWS ? 'empty' : 'empty';
  }
  if (row < 0) return 'empty';
  if (row >= LEVEL_ROWS) return 'empty';
  return tiles[row]?.[col] ?? 'empty';
}

export interface HorizontalMoveResult {
  x: number;
  vx: number;
  hitLeft: boolean;
  hitRight: boolean;
}

export function resolveHorizontalMove(
  tiles: TileKind[][],
  entity: Rect,
  vx: number,
  dt: number,
  worldMaxX: number,
): HorizontalMoveResult {
  let x = entity.x + vx * dt;
  let newVx = vx;
  let hitLeft = false;
  let hitRight = false;

  if (x < 2) {
    x = 2;
    newVx = 0;
    hitLeft = true;
  } else if (x + entity.w > worldMaxX) {
    x = worldMaxX - entity.w;
    newVx = 0;
    hitRight = true;
  }

  const topRow = Math.floor((entity.y + 1) / TILE);
  const bottomRow = Math.floor((entity.y + entity.h - 2) / TILE);

  if (newVx > 0) {
    const rightCol = Math.floor((x + entity.w) / TILE);
    for (let r = topRow; r <= bottomRow; r++) {
      const t = getTileAt(tiles, rightCol, r);
      if (isSolidTile(t) && !isOneWayTile(t)) {
        x = rightCol * TILE - entity.w;
        newVx = 0;
        hitRight = true;
        break;
      }
    }
  } else if (newVx < 0) {
    const leftCol = Math.floor(x / TILE);
    for (let r = topRow; r <= bottomRow; r++) {
      const t = getTileAt(tiles, leftCol, r);
      if (isSolidTile(t) && !isOneWayTile(t)) {
        x = (leftCol + 1) * TILE;
        newVx = 0;
        hitLeft = true;
        break;
      }
    }
  }

  return { x, vx: newVx, hitLeft, hitRight };
}

export interface VerticalMoveResult {
  y: number;
  vy: number;
  onGround: boolean;
  hitCeilingTile: { col: number; row: number; kind: TileKind } | null;
}

export function resolveVerticalMove(
  tiles: TileKind[][],
  entity: Rect,
  vy: number,
  dt: number,
  ignoreOneWay = false,
): VerticalMoveResult {
  const prevBottom = entity.y + entity.h;
  let y = entity.y + vy * dt;
  let newVy = vy;
  let onGround = false;
  let hitCeilingTile: { col: number; row: number; kind: TileKind } | null = null;

  const leftCol = Math.floor((entity.x + 2) / TILE);
  const rightCol = Math.floor((entity.x + entity.w - 2) / TILE);

  if (newVy >= 0) {
    const bottomRow = Math.floor((y + entity.h) / TILE);
    for (let c = leftCol; c <= rightCol; c++) {
      const t = getTileAt(tiles, c, bottomRow);
      if (!isSolidTile(t)) continue;
      const tileTop = bottomRow * TILE;
      if (isOneWayTile(t)) {
        if (!ignoreOneWay && prevBottom <= tileTop + 8 && y + entity.h >= tileTop) {
          y = tileTop - entity.h;
          newVy = 0;
          onGround = true;
          break;
        }
      } else if (y + entity.h >= tileTop) {
        y = tileTop - entity.h;
        newVy = 0;
        onGround = true;
        break;
      }
    }
  } else {
    const topRow = Math.floor(y / TILE);
    // Pick the ceiling tile closest to player center X
    const centerX = entity.x + entity.w * 0.5;
    let bestCol = -1;
    let bestDist = Infinity;
    let bestKind: TileKind = 'empty';
    for (let c = leftCol; c <= rightCol; c++) {
      const t = getTileAt(tiles, c, topRow);
      if (isSolidTile(t) && !isOneWayTile(t)) {
        const dist = Math.abs((c + 0.5) * TILE - centerX);
        if (dist < bestDist) {
          bestDist = dist;
          bestCol = c;
          bestKind = t;
        }
      }
    }
    if (bestCol !== -1) {
      y = (topRow + 1) * TILE;
      newVy = 12;
      hitCeilingTile = { col: bestCol, row: topRow, kind: bestKind };
    }
  }

  return { y, vy: newVy, onGround, hitCeilingTile };
}

/**
 * Determines if a player-enemy collision counts as a forgiving stomp vs taking side damage.
 */
export function isStompCollision(
  player: Rect & { vy: number },
  enemy: Rect,
): boolean {
  if (player.vy < -20) return false;
  const playerBottom = player.y + player.h;
  const enemyMid = enemy.y + enemy.h * 0.62;
  return playerBottom <= enemyMid || (player.vy > 45 && playerBottom <= enemy.y + enemy.h * 0.85);
}

/**
 * Compute score earned from stomping enemies with combo multiplier.
 */
export function computeStompScore(combo: number): number {
  const clamped = Math.min(Math.max(1, combo), 5);
  return 100 * clamped;
}

/**
 * Verify peak vertical jump height in pixels.
 */
export function computeMaxJumpHeightPx(): number {
  return (PHYSICS.jumpVel * PHYSICS.jumpVel) / (2 * PHYSICS.gravity);
}

/**
 * Verify a jump gap width in tiles is comfortably jumpable with configured physics.
 */
export function computeMaxJumpDistancePx(): number {
  const airTime = (2 * Math.abs(PHYSICS.jumpVel)) / PHYSICS.gravity;
  return PHYSICS.maxSpeed * airTime;
}

export function isGapJumpable(gapTiles: number): boolean {
  const maxPx = computeMaxJumpDistancePx();
  // Require generous 25% comfort margin for casual players
  return gapTiles * TILE <= maxPx * 0.72;
}

/**
 * Compute safe horizontal progress ratio (0..1) from spawn to Natalia.
 */
export function computeProgress(playerX: number, spawnX: number, goalX: number): number {
  if (goalX <= spawnX) return 1;
  return clamp((playerX - spawnX) / (goalX - spawnX), 0, 1);
}

/**
 * Check if a tile at (col, row) can be stepped onto safely when checking enemy ledge reversal.
 */
export function hasGroundAhead(tiles: TileKind[][], x: number, bottomY: number): boolean {
  const col = Math.floor(x / TILE);
  const row = Math.floor((bottomY + 2) / TILE);
  return isSolidTile(getTileAt(tiles, col, row));
}

/**
 * Returns true when an entity's feet are resting strictly on one-way platform tiles
 * (scaffold / platform_stone) and not overlapping any solid non-one-way tile.
 */
export function isStandingOnlyOnOneWay(
  tiles: TileKind[][],
  entity: Rect,
): boolean {
  const row = Math.floor((entity.y + entity.h + 2) / TILE);
  const leftCol = Math.floor((entity.x + 2) / TILE);
  const rightCol = Math.floor((entity.x + entity.w - 2) / TILE);
  let foundOneWay = false;
  for (let c = leftCol; c <= rightCol; c++) {
    const t = getTileAt(tiles, c, row);
    if (!isSolidTile(t)) continue;
    if (!isOneWayTile(t)) return false;
    foundOneWay = true;
  }
  return foundOneWay;
}
