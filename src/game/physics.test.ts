import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aabbOverlap,
  computeProgress,
  computeStompScore,
  hasGroundAhead,
  isGapJumpable,
  isStandingOnlyOnOneWay,
  isStompCollision,
  resolveHorizontalMove,
  resolveVerticalMove,
} from './physics';
import { generateBuenosAiresLevel } from './level';
import { applyShopPurchase, canBuyShopItem, createEmptyPowerUps } from './shop';
import { createDefaultSave, normalizeSavedState } from './storage';
import { resolveJoystickDirs } from '../components/VirtualJoystick';
import { resolveAssetUrl } from './assetUrl';
import {
  applyHandHoldTether,
  ARENA_HAND_HOLD,
  circleHitsRect,
  computeBossPhase,
  COOP_BOSSES,
  COOP_SKINS,
  findNearbyBossNode,
  generateShortRoomCode,
  loadCoopSkins,
  MAP_HAND_HOLD,
  mergeGuestMotion,
  normalizeRoomCode,
  pickRandomBossAttack,
  randomRange,
  toPeerId,
} from './coopCore';
import {
  getCharacterAbilityBubble,
  getConsumableAbilityGain,
  GROUND_ROW,
  isSolidTile,
  LEVEL_COLS,
  MAX_LIVES,
  TILE,
  WORLD_LEVELS,
} from './types';

test('AABB overlap detects true overlaps and ignores separated boxes', () => {
  assert.equal(
    aabbOverlap({ x: 0, y: 0, w: 16, h: 16 }, { x: 8, y: 8, w: 16, h: 16 }),
    true,
  );
  assert.equal(
    aabbOverlap({ x: 0, y: 0, w: 16, h: 16 }, { x: 16, y: 0, w: 16, h: 16 }),
    false,
  );
});

test('Stomp collision favors downward jumps and rejects upward/side bumps', () => {
  const enemy = { x: 100, y: 190, w: 20, h: 18 };
  assert.equal(
    isStompCollision({ x: 102, y: 168, w: 14, h: 24, vy: 120 }, enemy),
    true,
  );
  assert.equal(
    isStompCollision({ x: 102, y: 186, w: 14, h: 24, vy: -80 }, enemy),
    false,
  );
  assert.equal(
    isStompCollision({ x: 88, y: 186, w: 14, h: 24, vy: 0 }, enemy),
    false,
  );
});

test('Stomp score scales with combo and caps at 5x', () => {
  assert.equal(computeStompScore(1), 100);
  assert.equal(computeStompScore(3), 300);
  assert.equal(computeStompScore(9), 500);
});

test('Horizontal and vertical tile collisions resolve cleanly against solid ground', () => {
  const level = generateBuenosAiresLevel(12345);
  const startY = GROUND_ROW * TILE - 24;
  const landed = resolveVerticalMove(
    level.tiles,
    { x: 4 * TILE, y: startY - 4, w: 14, h: 24 },
    180,
    0.05,
  );
  assert.equal(landed.onGround, true);
  assert.equal(landed.y, startY);

  const clampedLeft = resolveHorizontalMove(
    level.tiles,
    { x: 4, y: startY, w: 14, h: 24 },
    -200,
    0.05,
    LEVEL_COLS * TILE,
  );
  assert.equal(clampedLeft.hitLeft, true);
  assert.equal(clampedLeft.x, 2);
});

test('Generated Buenos Aires level has spawn safety, Natalia goal, no spam, and jumpable gaps', () => {
  const level = generateBuenosAiresLevel(20261225, 1);
  const kinds = new Set(level.enemies.map((e) => e.kind));
  assert.equal(kinds.size >= 1 && kinds.size <= 2, true, `Level 1 should have 1-2 enemies, got ${kinds.size}`);
  assert.equal(kinds.has('paloma'), true, 'Level 1 Plaza de Mayo should feature paloma');

  // Ensure every contiguous gap at GROUND_ROW or lower is strictly jumpable
  let gapStart = -1;
  for (let c = 0; c < level.cols; c++) {
    let hasColumnSupport = false;
    for (let r = GROUND_ROW - 4; r < level.rows; r++) {
      if (isSolidTile(level.tiles[r][c])) {
        hasColumnSupport = true;
        break;
      }
    }
    if (!hasColumnSupport) {
      if (gapStart === -1) gapStart = c;
    } else if (gapStart !== -1) {
      const gapWidth = c - gapStart;
      assert.equal(
        isGapJumpable(gapWidth),
        true,
        `Gap at col ${gapStart} width ${gapWidth} is too wide!`,
      );
      gapStart = -1;
    }
  }

  // Ensure spawn has safe ground and goal is reachable
  assert.equal(hasGroundAhead(level.tiles, level.spawnX + 7, level.spawnY + 24), true);
  assert.equal(computeProgress(level.goal.nataliX, level.spawnX, level.goal.nataliX), 1);
  assert.equal(computeProgress(level.spawnX, level.spawnX, level.goal.nataliX), 0);

  // Ensure no enemy spam (balanced total count + generous horizontal spacing)
  assert.equal(level.enemies.length <= 16, true, `Too many enemies: ${level.enemies.length}`);
  const sorted = [...level.enemies].sort((a, b) => a.x - b.x);
  for (let i = 1; i < sorted.length; i++) {
    const gapTiles = (sorted[i].x - sorted[i - 1].x) / TILE;
    assert.equal(gapTiles >= 12, true, `Enemies too close (${gapTiles.toFixed(1)} tiles apart)`);
  }

  // Ensure jump reaches cleanly onto 4-tile elevated platforms
  const maxH = (322 * 322) / (2 * 740);
  assert.equal(maxH > 4 * TILE, true, `Jump height too low: ${maxH.toFixed(1)}px`);

  // Ensure ignoreOneWay allows dropping cleanly through scaffolding
  const scafY = (GROUND_ROW - 3) * TILE;
  const testTiles = level.tiles.map((row) => [...row]);
  testTiles[GROUND_ROW - 3][5] = 'scaffold';
  const dropRes = resolveVerticalMove(
    testTiles,
    { x: 5 * TILE + 1, y: scafY - 24, w: 14, h: 24 },
    100,
    0.05,
    true,
  );
  assert.equal(dropRes.onGround, false);
});

test('All 8 levels have unique layouts, jumpable gaps, max 2 enemy kinds each, and cover all 7 Argentine enemies', () => {
  assert.equal(WORLD_LEVELS.length, 8);
  const signatures = new Set<string>();
  const globalKinds = new Set<string>();

  for (const lv of WORLD_LEVELS) {
    const data = generateBuenosAiresLevel(lv.seed, lv.id);
    const sig = data.tiles
      .slice(GROUND_ROW - 6, GROUND_ROW + 1)
      .map((r) => r.join(','))
      .join('|');
    assert.equal(signatures.has(sig), false, `Level ${lv.code} layout should be unique`);
    signatures.add(sig);

    const kinds = new Set(data.enemies.map((e) => e.kind));
    assert.equal(
      kinds.size >= 1 && kinds.size <= 2,
      true,
      `Level ${lv.code} must have 1-2 enemy kinds max, got ${[...kinds].join(', ')}`,
    );
    for (const k of kinds) {
      assert.equal(
        lv.enemies.includes(k),
        true,
        `Level ${lv.code} spawned unexpected enemy ${k}`,
      );
      globalKinds.add(k);
    }

    assert.equal(data.enemies.length <= 16, true, `Level ${lv.code} too many enemies: ${data.enemies.length}`);

    let gapStart = -1;
    for (let c = 0; c < LEVEL_COLS; c++) {
      const hasGround =
        isSolidTile(data.tiles[GROUND_ROW][c]) ||
        isSolidTile(data.tiles[GROUND_ROW - 1][c]) ||
        isSolidTile(data.tiles[GROUND_ROW - 2][c]) ||
        isSolidTile(data.tiles[GROUND_ROW - 3][c]);
      if (!hasGround && gapStart === -1) gapStart = c;
      if (hasGround && gapStart !== -1) {
        const gapWidth = c - gapStart;
        assert.equal(
          isGapJumpable(gapWidth),
          true,
          `Level ${lv.code} gap of ${gapWidth} tiles at col ${gapStart} must be jumpable`,
        );
        gapStart = -1;
      }
    }
  }

  for (const expected of [
    'carpincho',
    'tero',
    'paloma',
    'cono',
    'mosquito',
    'pichicho',
    'termo',
  ]) {
    assert.equal(globalKinds.has(expected), true, `Missing global enemy kind: ${expected}`);
  }

  // Verify one-way detection on scaffold vs solid ground
  const l1 = generateBuenosAiresLevel(WORLD_LEVELS[0].seed, 1);
  assert.equal(
    isStandingOnlyOnOneWay(l1.tiles, { x: 74 * TILE, y: (GROUND_ROW - 3) * TILE - 24, w: 14, h: 24 }),
    true,
  );
  assert.equal(
    isStandingOnlyOnOneWay(l1.tiles, { x: 4 * TILE, y: GROUND_ROW * TILE - 24, w: 14, h: 24 }),
    false,
  );
});

test('Kiosco shop validates stars, max lives, and owned power-ups correctly', () => {
  const empty = createEmptyPowerUps();
  // Not enough stars
  assert.equal(canBuyShopItem('shield', 2, 3, empty).ok, false);
  // Buy shield with enough stars
  const boughtShield = applyShopPurchase('shield', 12, 3, empty);
  assert.equal(boughtShield.bought, true);
  assert.equal(boughtShield.stars, 7);
  assert.equal(boughtShield.powerUps.shield, true);
  // Cannot re-buy already active shield
  assert.equal(canBuyShopItem('shield', 20, 3, boughtShield.powerUps).reason, 'owned');
  // Extra life respects MAX_LIVES
  const life1 = applyShopPurchase('extraLife', 20, MAX_LIVES - 1, boughtShield.powerUps);
  assert.equal(life1.lives, MAX_LIVES);
  assert.equal(canBuyShopItem('extraLife', 20, life1.lives, life1.powerUps).reason, 'max_lives');
});

test('Consumables charge special ability bar and characters have custom speech bubbles', () => {
  const mate = getConsumableAbilityGain('mate');
  const alfajor = getConsumableAbilityGain('alfajor');
  const pastelito = getConsumableAbilityGain('pastelito');
  assert.equal(mate > 0 && alfajor > 0 && pastelito > 0, true);
  assert.equal(mate + alfajor + pastelito >= 95, true);
  assert.equal(mate * 3 >= 100 && alfajor * 3 >= 100, true);
  assert.equal(getConsumableAbilityGain('star'), 0);

  assert.equal(getCharacterAbilityBubble('hero'), '¡Amor, voy por vos!');
  assert.equal(getCharacterAbilityBubble('sheet'), '¡Voy por ustedes, mieldas!');
});

test('Local save state normalizes partial or corrupted data safely', () => {
  const def = createDefaultSave(8);
  assert.equal(def.unlockedUpTo, 7);
  assert.equal(def.playerSkin, 'hero');
  assert.deepEqual(def.completedLevels, []);

  const bad = normalizeSavedState(null, 8);
  assert.deepEqual(bad, def);

  const clamped = normalizeSavedState(
    {
      bestScore: 4250.9,
      unlockedUpTo: 99,
      stars: -5,
      lives: 99,
      activeLevelId: 8,
      playerSkin: 'sheet',
      powerUps: { shield: true, speed: 1, magnet: false, doubleJump: true },
      completedLevels: [7, 1, 7, 99, -2, 3],
      muted: true,
    },
    8,
  );
  assert.equal(clamped.bestScore, 4250);
  assert.equal(clamped.unlockedUpTo, 8);
  assert.equal(clamped.stars, 0);
  assert.equal(clamped.lives, MAX_LIVES);
  assert.equal(clamped.activeLevelId, 8);
  assert.equal(clamped.playerSkin, 'sheet');
  assert.equal(clamped.powerUps.shield, true);
  assert.equal(clamped.powerUps.speed, true);
  assert.equal(clamped.powerUps.doubleJump, true);
  assert.deepEqual(clamped.completedLevels, [1, 3, 7]);
  assert.equal(clamped.muted, true);
});

test('Virtual joystick resolves deadzone, left/right, up, and diagonal crouch accurately', () => {
  assert.deepEqual(resolveJoystickDirs(0, 0), { left: false, right: false, down: false, up: false });
  assert.deepEqual(resolveJoystickDirs(-0.15, 0.2), { left: false, right: false, down: false, up: false });
  assert.deepEqual(resolveJoystickDirs(-0.8, 0), { left: true, right: false, down: false, up: false });
  assert.deepEqual(resolveJoystickDirs(0.8, 0), { left: false, right: true, down: false, up: false });
  assert.deepEqual(resolveJoystickDirs(0, 0.85), { left: false, right: false, down: true, up: false });
  assert.deepEqual(resolveJoystickDirs(0, -0.85), { left: false, right: false, down: false, up: true });
  assert.deepEqual(resolveJoystickDirs(0.6, 0.7), { left: false, right: true, down: true, up: false });
});

test('Co-op core generates valid room codes, detects nearby boss nodes, phases, and projectile hits', () => {
  const code = generateShortRoomCode(() => 0);
  assert.equal(code.length, 5);
  assert.equal(normalizeRoomCode(' ab-12!cdef '), 'AB12CD');
  assert.equal(toPeerId('ab-12c'), 'ba-nat-coop-AB12C');

  assert.equal(COOP_BOSSES.length, 3);
  const palomon = COOP_BOSSES[0];
  assert.equal(findNearbyBossNode(palomon.mapX + 10, palomon.mapY)?.id, 'palomon');
  assert.equal(findNearbyBossNode(0, 0), null);

  assert.equal(computeBossPhase(80, 100), 1);
  assert.equal(computeBossPhase(50, 100), 2);
  assert.equal(computeBossPhase(10, 100), 2);

  assert.equal(circleHitsRect(10, 10, 5, 12, 8, 20, 20), true);
  assert.equal(circleHitsRect(0, 0, 4, 12, 8, 20, 20), false);
});

test('Co-op keeps Player 2 health authoritative, randomizes attacks without long streaks, and defines valid skins', () => {
  const hostP2 = {
    x: 100,
    y: 180,
    vx: 0,
    vy: 0,
    facing: 1 as const,
    anim: 'idle' as const,
    attacking: false,
    jumping: false,
    hp: 1,
    invuln: 1.2,
    alive: true,
  };
  const staleGuestPacket = { ...hostP2, x: 142, y: 150, hp: 3, invuln: 0, alive: true, anim: 'jump' as const };
  const merged = mergeGuestMotion(hostP2, staleGuestPacket);
  assert.equal(merged.x, 142);
  assert.equal(merged.y, 150);
  assert.equal(merged.anim, 'jump');
  assert.equal(merged.hp, 1);
  assert.equal(merged.invuln, 1.2);
  assert.equal(merged.alive, true);

  // Forced non-repeat after 2 identical attacks in a row
  const forced = pickRandomBossAttack(['volley', 'charge'] as const, 'volley', 2, () => 0);
  assert.equal(forced.attack, 'charge');
  assert.equal(forced.sameStreak, 1);

  assert.equal(randomRange(10, 20, () => 0.5), 15);
  assert.equal(COOP_SKINS.some((s) => s.character === 'juan' && s.unlocked), true);
  assert.equal(COOP_SKINS.some((s) => s.character === 'natalia' && s.unlocked), true);
  assert.deepEqual(loadCoopSkins(), { juan: 'juan-clasico', natalia: 'nat-clasico' });
});

test('Co-op hand-hold tether relaxes inside restLen, pulls on stretch, and tugs upward past maxLen', () => {
  // Inside restLen: zero pull and zero tension
  const relaxed = applyHandHoldTether(
    { x: 100, y: 100, vx: 60, vy: 0 },
    { x: 118, y: 100 },
    { ...MAP_HAND_HOLD, dt: 0.016, verticalPull: true },
  );
  assert.equal(relaxed.tension, 0);
  assert.equal(relaxed.x, 100);
  assert.equal(relaxed.vx, 60);

  // Stretched past restLen while moving away: resists velocity and pulls back toward partner
  const stretched = applyHandHoldTether(
    { x: 100, y: 100, vx: -120, vy: 0 },
    { x: 132, y: 100 },
    { ...MAP_HAND_HOLD, dt: 0.016, verticalPull: true },
  );
  assert.equal(stretched.tension > 0 && stretched.tension < 1, true);
  assert.equal(stretched.x > 100, true);
  assert.equal(stretched.vx > -120, true);

  // Past maxLen with partner jumping above: clamps toward partner and applies upward tug velocity
  const jumpTug = applyHandHoldTether(
    { x: 100, y: 200, vx: 0, vy: 0 },
    { x: 100, y: 130 },
    { ...ARENA_HAND_HOLD, dt: 0.016, verticalPull: true },
  );
  assert.equal(jumpTug.tension, 1);
  assert.equal(jumpTug.y < 195, true);
  assert.equal(jumpTug.vy < 0, true);
});

test('Asset URL resolver handles root URLs, subpaths without trailing slash, and absolute URLs', () => {
  assert.equal(
    resolveAssetUrl('./assets/coop/palomon-idle1.png', 'https://example.run.app/'),
    'https://example.run.app/assets/coop/palomon-idle1.png',
  );
  assert.equal(
    resolveAssetUrl('./assets/coop/ba-coop-map.jpg', 'https://user.github.io/mi-juego'),
    'https://user.github.io/mi-juego/assets/coop/ba-coop-map.jpg',
  );
  assert.equal(
    resolveAssetUrl('./assets/coop/termo-ko.png', 'https://user.github.io/mi-juego/index.html?x=1'),
    'https://user.github.io/mi-juego/assets/coop/termo-ko.png',
  );
  assert.equal(
    resolveAssetUrl('https://cdn.example.com/sprite.png', 'https://user.github.io/mi-juego/'),
    'https://cdn.example.com/sprite.png',
  );
});
