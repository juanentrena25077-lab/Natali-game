import {
  Collectible,
  CollectibleKind,
  Enemy,
  EnemyKind,
  GROUND_ROW,
  LEVEL_COLS,
  LEVEL_ROWS,
  LevelData,
  PropEntity,
  QuestionReward,
  TILE,
  tileKey,
  TileKind,
  TileMeta,
  WORLD_LEVELS,
} from './types';

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function getEnemyDims(kind: EnemyKind): { w: number; h: number } {
  switch (kind) {
    case 'carpincho':
      return { w: 22, h: 17 };
    case 'tero':
      return { w: 18, h: 18 };
    case 'paloma':
      return { w: 16, h: 14 };
    case 'cono':
      return { w: 15, h: 18 };
    case 'mosquito':
      return { w: 18, h: 12 };
    case 'pichicho':
      return { w: 20, h: 16 };
    case 'termo':
      return { w: 16, h: 21 };
  }
}

interface LevelBuilder {
  tiles: TileKind[][];
  tileMeta: Map<string, TileMeta>;
  props: PropEntity[];
  collectibles: Collectible[];
  enemies: Enemy[];
  setTile: (col: number, row: number, kind: TileKind, reward?: QuestionReward) => void;
  fillGround: (
    startCol: number,
    endCol: number,
    style: 'baldosa' | 'cobble' | 'asphalt',
    topRow?: number,
  ) => void;
  addPlatform: (
    startCol: number,
    endCol: number,
    row: number,
    kind: 'scaffold' | 'platform_stone',
  ) => void;
  addCollectible: (kind: CollectibleKind, col: number, row: number, yOffset?: number) => void;
  addStarArc: (startCol: number, peakRow: number, count?: number) => void;
  addEnemy: (
    kind: EnemyKind,
    col: number,
    groundRow?: number,
    patrolSpanTiles?: number,
  ) => void;
  addSubteGoal: () => LevelData['goal'];
}

function createLevelBuilder(seed: number, allowedEnemies: readonly EnemyKind[]): LevelBuilder {
  const rng = createRng(seed);
  const tiles: TileKind[][] = Array.from({ length: LEVEL_ROWS }, () =>
    Array.from({ length: LEVEL_COLS }, () => 'empty' as TileKind),
  );
  const tileMeta = new Map<string, TileMeta>();
  const props: PropEntity[] = [];
  const collectibles: Collectible[] = [];
  const enemies: Enemy[] = [];

  let nextItemId = 1;
  let nextEnemyId = 1;

  const setTile = (col: number, row: number, kind: TileKind, reward?: QuestionReward) => {
    if (col < 0 || col >= LEVEL_COLS || row < 0 || row >= LEVEL_ROWS) return;
    tiles[row][col] = kind;
    if (kind === 'question') {
      tileMeta.set(tileKey(col, row), {
        reward: reward ?? 'star',
        bumpOffset: 0,
        bumpVel: 0,
        hitFlash: 0,
      });
    }
  };

  const fillGround = (
    startCol: number,
    endCol: number,
    style: 'baldosa' | 'cobble' | 'asphalt',
    topRow = GROUND_ROW,
  ) => {
    for (let c = startCol; c <= endCol; c++) {
      const topKind: TileKind =
        style === 'baldosa'
          ? 'baldosa_top'
          : style === 'cobble'
            ? 'cobble_top'
            : c % 6 === 3
              ? 'asphalt_crosswalk'
              : 'asphalt_top';
      setTile(c, topRow, topKind);
      for (let r = topRow + 1; r < LEVEL_ROWS; r++) {
        const fillKind: TileKind =
          r >= topRow + 2
            ? 'underground'
            : style === 'baldosa'
              ? 'baldosa_fill'
              : 'cobble_fill';
        setTile(c, r, fillKind);
      }
    }
  };

  const addPlatform = (
    startCol: number,
    endCol: number,
    row: number,
    kind: 'scaffold' | 'platform_stone',
  ) => {
    for (let c = startCol; c <= endCol; c++) setTile(c, row, kind);
  };

  const addCollectible = (kind: CollectibleKind, col: number, row: number, yOffset = 0) => {
    const x = col * TILE + 2;
    const y = row * TILE + 2 + yOffset;
    collectibles.push({
      id: nextItemId++,
      kind,
      x,
      y,
      baseY: y,
      vx: 0,
      vy: 0,
      collected: false,
      spawnedFromBlock: false,
      bobPhase: rng() * Math.PI * 2,
      life: 0,
    });
  };

  const addStarArc = (startCol: number, peakRow: number, count = 4) => {
    for (let i = 0; i < count; i++) {
      const arch = Math.sin((i / Math.max(1, count - 1)) * Math.PI) * 14;
      addCollectible('star', startCol + i, peakRow, -arch);
    }
  };

  const addEnemy = (
    rawKind: EnemyKind,
    col: number,
    groundRow = GROUND_ROW,
    patrolSpanTiles = 4,
  ) => {
    const kind: EnemyKind = allowedEnemies.includes(rawKind)
      ? rawKind
      : allowedEnemies[(nextEnemyId - 1) % allowedEnemies.length];
    const dims = getEnemyDims(kind);
    const x = col * TILE;
    const y = kind === 'mosquito' ? (groundRow - 2.65) * TILE : groundRow * TILE - dims.h;
    const minX = Math.max(TILE * 2, (col - patrolSpanTiles) * TILE);
    const maxX = Math.min((LEVEL_COLS - 20) * TILE, (col + patrolSpanTiles) * TILE);
    const startDir: 1 | -1 = rng() > 0.5 ? -1 : 1;
    const speed =
      kind === 'carpincho'
        ? 44
        : kind === 'termo'
          ? 34
          : kind === 'pichicho'
            ? 38
            : kind === 'tero'
              ? 36
              : kind === 'paloma'
                ? 24
                : kind === 'mosquito'
                  ? 32
                  : 0;
    enemies.push({
      id: nextEnemyId++,
      kind,
      x,
      y,
      w: dims.w,
      h: dims.h,
      vx: startDir * speed,
      vy: 0,
      dir: startDir,
      alive: true,
      koTimer: 0,
      animTime: rng() * 5,
      state: 'patrol',
      stateTimer: 0.9 + rng() * 1.4,
      baseX: x,
      baseY: y,
      minX,
      maxX,
      onGround: kind !== 'mosquito',
      hitFlash: 0,
    });
  };

  const addSubteGoal = (): LevelData['goal'] => {
    fillGround(264, LEVEL_COLS - 1, 'baldosa', GROUND_ROW);
    for (let c = 264; c <= 267; c++) {
      setTile(c, GROUND_ROW, 'cobble_top');
    }
    const flagX = 273 * TILE;
    const nataliX = 276 * TILE + 2;
    const subteX = 281 * TILE + 6;
    const groundY = GROUND_ROW * TILE;

    props.push({ kind: 'railing', x: 269 * TILE, y: groundY });
    props.push({ kind: 'planter', x: 269.2 * TILE, y: groundY });
    props.push({ kind: 'barrier', x: 271.4 * TILE, y: groundY });
    props.push({ kind: 'barrier', x: 274.4 * TILE, y: groundY });
    props.push({ kind: 'flag_ar', x: flagX, y: groundY });
    props.push({ kind: 'flag_heart', x: flagX, y: groundY - 22 });
    props.push({ kind: 'subte', x: subteX, y: groundY });
    props.push({ kind: 'planter', x: 279.2 * TILE, y: groundY });
    props.push({ kind: 'farol', x: 285 * TILE, y: groundY });
    props.push({ kind: 'jacaranda', x: 288 * TILE, y: groundY });

    return {
      flagX,
      nataliX,
      nataliY: groundY - 28,
      subteX,
      groundY,
      reached: false,
    };
  };

  return {
    tiles,
    tileMeta,
    props,
    collectibles,
    enemies,
    setTile,
    fillGround,
    addPlatform,
    addCollectible,
    addStarArc,
    addEnemy,
    addSubteGoal,
  };
}

// =========================================================================
// LEVEL 1: 1-1 PLAZA DE MAYO (Classic Balanced Opening Plaza)
// =========================================================================
function buildPlazaDeMayo(b: LevelBuilder): LevelData['goal'] {
  // Zone 0: Iconic Opening Plaza
  b.fillGround(0, 34, 'baldosa', GROUND_ROW);
  b.props.push({ kind: 'building_front', x: 3 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'railing', x: 1.5 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda', x: 6.5 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 9 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'planter', x: 11.5 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'kiosco', x: 16 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 21 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'parada', x: 26 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'bench', x: 30 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'trash', x: 32.5 * TILE, y: GROUND_ROW * TILE });

  b.setTile(11, GROUND_ROW - 3, 'brick');
  b.setTile(12, GROUND_ROW - 3, 'question', 'star');
  b.setTile(13, GROUND_ROW - 3, 'question', 'heart');
  b.setTile(14, GROUND_ROW - 3, 'brick');
  b.addCollectible('star', 12, GROUND_ROW - 5);
  b.addCollectible('star', 13, GROUND_ROW - 5);
  b.addCollectible('alfajor', 17.5, GROUND_ROW - 4);
  b.addCollectible('star', 19, GROUND_ROW - 3);
  b.addCollectible('star', 20, GROUND_ROW - 2);
  b.addEnemy('paloma', 24, GROUND_ROW, 3);

  // Zone 1: Avenida de Mayo Cobblestones
  b.fillGround(37, 52, 'cobble', GROUND_ROW);
  b.props.push({ kind: 'pole', x: 38.5 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 44 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda_small', x: 49 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'planter', x: 41 * TILE, y: GROUND_ROW * TILE });
  b.addStarArc(34.5, GROUND_ROW - 3, 3);
  b.addPlatform(40, 44, GROUND_ROW - 3, 'platform_stone');
  b.addCollectible('star', 41, GROUND_ROW - 4);
  b.addCollectible('mate', 42, GROUND_ROW - 4);
  b.addCollectible('star', 43, GROUND_ROW - 4);
  b.setTile(47, GROUND_ROW - 4, 'brick_cracked');
  b.setTile(48, GROUND_ROW - 4, 'question', 'alfajor');
  b.setTile(49, GROUND_ROW - 4, 'brick');
  b.addEnemy('carpincho', 46, GROUND_ROW, 4);

  b.fillGround(55, 68, 'asphalt', GROUND_ROW);
  b.addStarArc(52.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'barrier', x: 58 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 63 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'bollard', x: 67 * TILE, y: GROUND_ROW * TILE });
  b.addEnemy('cono', 62, GROUND_ROW, 0);
  b.addCollectible('pastelito', 60, GROUND_ROW - 2);
  b.addCollectible('star', 64, GROUND_ROW - 4);

  // Zone 2: Obra en Construcción
  b.fillGround(71, 88, 'baldosa', GROUND_ROW);
  b.addStarArc(68.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'barrier', x: 72.5 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda', x: 76 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'kiosco', x: 83 * TILE, y: GROUND_ROW * TILE });
  b.addPlatform(73, 76, GROUND_ROW - 3, 'scaffold');
  b.addPlatform(78, 81, GROUND_ROW - 5, 'scaffold');
  b.addPlatform(83, 86, GROUND_ROW - 3, 'scaffold');
  b.addCollectible('star', 74, GROUND_ROW - 4);
  b.addCollectible('star', 75, GROUND_ROW - 4);
  b.addCollectible('heart', 79.5, GROUND_ROW - 6);
  b.addCollectible('star', 84, GROUND_ROW - 4);
  b.addCollectible('alfajor', 85, GROUND_ROW - 4);
  b.setTile(79, GROUND_ROW - 2, 'question', 'star');
  b.addEnemy('mosquito', 81, GROUND_ROW, 4);

  b.fillGround(91, 104, 'cobble', GROUND_ROW - 1);
  b.addStarArc(88.5, GROUND_ROW - 4, 3);
  b.props.push({ kind: 'farol', x: 93 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.props.push({ kind: 'parada', x: 99 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.setTile(95, GROUND_ROW - 5, 'brick');
  b.setTile(96, GROUND_ROW - 5, 'question', 'mate');
  b.setTile(97, GROUND_ROW - 5, 'brick_cracked');
  b.setTile(98, GROUND_ROW - 5, 'question', 'star');
  b.addEnemy('tero', 98, GROUND_ROW - 1, 3);

  // Zone 3: Barrio de los Jacarandás
  b.fillGround(107, 122, 'baldosa', GROUND_ROW);
  b.addStarArc(104.5, GROUND_ROW - 4, 3);
  b.props.push({ kind: 'jacaranda', x: 110 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'bench', x: 113 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 116 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda_small', x: 120 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'planter', x: 118 * TILE, y: GROUND_ROW * TILE });
  b.addEnemy('pichicho', 115, GROUND_ROW, 4);
  b.addCollectible('pastelito', 111, GROUND_ROW - 2);
  b.addCollectible('star', 114, GROUND_ROW - 4);
  b.addCollectible('star', 115, GROUND_ROW - 4);
  b.addCollectible('mate', 119, GROUND_ROW - 2);

  b.setTile(124, GROUND_ROW - 1, 'cobble_top');
  b.setTile(125, GROUND_ROW - 1, 'cobble_top');
  b.setTile(125, GROUND_ROW - 2, 'cobble_top');
  b.fillGround(124, 142, 'asphalt', GROUND_ROW);
  b.addPlatform(127, 130, GROUND_ROW - 3, 'scaffold');
  b.addPlatform(132, 135, GROUND_ROW - 5, 'platform_stone');
  b.addPlatform(137, 140, GROUND_ROW - 3, 'scaffold');
  b.props.push({ kind: 'pole', x: 128 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'barrier', x: 133 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 141 * TILE, y: GROUND_ROW * TILE });
  b.addEnemy('termo', 134, GROUND_ROW, 3);
  b.addCollectible('star', 128, GROUND_ROW - 4);
  b.addCollectible('alfajor', 133, GROUND_ROW - 6);
  b.addCollectible('star', 134, GROUND_ROW - 6);
  b.addCollectible('heart', 138.5, GROUND_ROW - 4);

  // Zone 4: Recta Final
  b.fillGround(145, 162, 'cobble', GROUND_ROW);
  b.addStarArc(142.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'farol', x: 147 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'building_front', x: 152 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'railing', x: 156 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda', x: 160 * TILE, y: GROUND_ROW * TILE });
  b.setTile(148, GROUND_ROW - 4, 'brick');
  b.setTile(149, GROUND_ROW - 4, 'question', 'star');
  b.setTile(150, GROUND_ROW - 4, 'brick_cracked');
  b.setTile(151, GROUND_ROW - 4, 'question', 'heart');
  b.setTile(152, GROUND_ROW - 4, 'brick');
  b.addEnemy('mosquito', 154, GROUND_ROW, 4);

  b.fillGround(165, 179, 'baldosa', GROUND_ROW);
  b.addStarArc(162.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'jacaranda_small', x: 167 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 170 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'planter', x: 173 * TILE, y: GROUND_ROW * TILE });
  b.setTile(172, GROUND_ROW - 4, 'brick');
  b.setTile(173, GROUND_ROW - 4, 'question', 'star');
  b.setTile(174, GROUND_ROW - 4, 'question', 'star');
  b.setTile(175, GROUND_ROW - 4, 'brick');
  b.addCollectible('star', 173, GROUND_ROW - 6);
  b.addCollectible('star', 174, GROUND_ROW - 6);
  b.addCollectible('pastelito', 177, GROUND_ROW - 2);
  b.addEnemy('carpincho', 172, GROUND_ROW, 3);

  // Zone 5: Paseo de la Recoleta (cols 182..222)
  b.fillGround(182, 222, 'cobble', GROUND_ROW);
  b.addStarArc(179.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'building_front', x: 185 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 191 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda', x: 196 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'bench', x: 203 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'kiosco', x: 210 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 218 * TILE, y: GROUND_ROW * TILE });
  b.addPlatform(186, 192, GROUND_ROW - 3, 'platform_stone');
  b.addPlatform(195, 201, GROUND_ROW - 5, 'platform_stone');
  b.addPlatform(205, 211, GROUND_ROW - 3, 'scaffold');
  b.setTile(197, GROUND_ROW - 2, 'question', 'star');
  b.setTile(198, GROUND_ROW - 2, 'question', 'alfajor');
  b.addCollectible('star', 188, GROUND_ROW - 4);
  b.addCollectible('star', 190, GROUND_ROW - 4);
  b.addCollectible('mate', 198, GROUND_ROW - 6);
  b.addCollectible('heart', 208, GROUND_ROW - 4);
  b.addCollectible('star', 214, GROUND_ROW - 2);
  b.addEnemy('tero', 199, GROUND_ROW, 4);
  b.addEnemy('paloma', 216, GROUND_ROW, 3);

  // Zone 6: Cruce 9 de Julio hacia el Subte (cols 225..261)
  b.fillGround(225, 261, 'asphalt', GROUND_ROW);
  b.addStarArc(222.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'barrier', x: 228 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'parada', x: 234 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 242 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda_small', x: 249 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 256 * TILE, y: GROUND_ROW * TILE });
  b.addPlatform(229, 236, GROUND_ROW - 3, 'scaffold');
  b.addPlatform(239, 246, GROUND_ROW - 5, 'scaffold');
  b.addPlatform(249, 256, GROUND_ROW - 3, 'platform_stone');
  b.setTile(241, GROUND_ROW - 2, 'brick');
  b.setTile(242, GROUND_ROW - 2, 'question', 'star');
  b.setTile(243, GROUND_ROW - 2, 'question', 'heart');
  b.setTile(244, GROUND_ROW - 2, 'brick');
  b.addCollectible('star', 231, GROUND_ROW - 4);
  b.addCollectible('star', 233, GROUND_ROW - 4);
  b.addCollectible('alfajor', 242, GROUND_ROW - 6);
  b.addCollectible('star', 244, GROUND_ROW - 6);
  b.addCollectible('pastelito', 253, GROUND_ROW - 4);
  b.addEnemy('termo', 239, GROUND_ROW, 4);
  b.addEnemy('mosquito', 255, GROUND_ROW, 4);

  return b.addSubteGoal();
}

// =========================================================================
// LEVEL 2: 1-2 SAN TELMO (Historic Cobblestones, Balconies & Feria Patios)
// =========================================================================
function buildSanTelmo(b: LevelBuilder): LevelData['goal'] {
  // Opening Antique Patio: cobblestone street + twin stone balconies + hanging lanterns
  b.fillGround(0, 26, 'cobble', GROUND_ROW);
  b.props.push({ kind: 'building_front', x: 2 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 7.5 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'railing', x: 10 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'planter', x: 14 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 18 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'bench', x: 22 * TILE, y: GROUND_ROW * TILE });

  b.addPlatform(9, 13, GROUND_ROW - 3, 'platform_stone');
  b.addPlatform(15, 19, GROUND_ROW - 5, 'platform_stone');
  b.addCollectible('alfajor', 10.5, GROUND_ROW - 4);
  b.addCollectible('star', 11.5, GROUND_ROW - 4);
  b.addCollectible('mate', 16.5, GROUND_ROW - 6);
  b.addCollectible('heart', 17.5, GROUND_ROW - 6);
  b.addEnemy('carpincho', 20, GROUND_ROW, 3);

  // Market Arcade (short hops across alternating cobblestone islands)
  b.fillGround(29, 44, 'cobble', GROUND_ROW - 1);
  b.addStarArc(26.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'kiosco', x: 32 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.props.push({ kind: 'farol', x: 39 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.props.push({ kind: 'planter', x: 42 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.setTile(35, GROUND_ROW - 4, 'question', 'mate');
  b.setTile(36, GROUND_ROW - 4, 'brick_cracked');
  b.setTile(37, GROUND_ROW - 4, 'question', 'star');
  b.addPlatform(39, 43, GROUND_ROW - 4, 'platform_stone');
  b.addCollectible('star', 40, GROUND_ROW - 5);
  b.addCollectible('pastelito', 41.5, GROUND_ROW - 5);
  b.addEnemy('termo', 37, GROUND_ROW - 1, 3);

  // Plaza Dorrego (Wide sunk street flanked by raised antique galleries)
  b.fillGround(47, 74, 'cobble', GROUND_ROW);
  b.addStarArc(44.5, GROUND_ROW - 4, 3);
  b.props.push({ kind: 'building_front', x: 50 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda_small', x: 57 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'parada', x: 64 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 70 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'railing', x: 72 * TILE, y: GROUND_ROW * TILE });

  b.addPlatform(49, 53, GROUND_ROW - 3, 'platform_stone');
  b.addPlatform(55, 60, GROUND_ROW - 3, 'platform_stone');
  b.addPlatform(57, 62, GROUND_ROW - 6, 'platform_stone');
  b.addPlatform(64, 68, GROUND_ROW - 3, 'platform_stone');
  b.addCollectible('star', 50, GROUND_ROW - 4);
  b.addCollectible('star', 51.5, GROUND_ROW - 4);
  b.addCollectible('alfajor', 58, GROUND_ROW - 7);
  b.addCollectible('star', 59.5, GROUND_ROW - 7);
  b.addCollectible('star', 66, GROUND_ROW - 4);
  b.addEnemy('paloma', 54, GROUND_ROW, 3);
  b.addEnemy('pichicho', 69, GROUND_ROW, 3);

  // Calle Defensa Crosswalk & Rooftop Hop
  b.fillGround(77, 94, 'asphalt', GROUND_ROW);
  b.addStarArc(74.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'barrier', x: 79 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'bollard', x: 84 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 89 * TILE, y: GROUND_ROW * TILE });
  b.setTile(82, GROUND_ROW - 3, 'brick');
  b.setTile(83, GROUND_ROW - 3, 'question', 'alfajor');
  b.setTile(84, GROUND_ROW - 3, 'brick');
  b.addPlatform(87, 92, GROUND_ROW - 3, 'scaffold');
  b.addCollectible('star', 88.5, GROUND_ROW - 4);
  b.addCollectible('star', 90, GROUND_ROW - 4);
  b.addEnemy('cono', 86, GROUND_ROW, 0);

  // Elevated San Telmo Terrace
  b.fillGround(97, 122, 'cobble', GROUND_ROW - 2);
  b.addStarArc(94.5, GROUND_ROW - 4, 3);
  b.props.push({ kind: 'farol', x: 99 * TILE, y: (GROUND_ROW - 2) * TILE });
  b.props.push({ kind: 'building_front', x: 105 * TILE, y: (GROUND_ROW - 2) * TILE });
  b.props.push({ kind: 'bench', x: 112 * TILE, y: (GROUND_ROW - 2) * TILE });
  b.props.push({ kind: 'jacaranda', x: 118 * TILE, y: (GROUND_ROW - 2) * TILE });
  b.addPlatform(101, 105, GROUND_ROW - 5, 'platform_stone');
  b.addPlatform(108, 113, GROUND_ROW - 5, 'platform_stone');
  b.addCollectible('star', 102, GROUND_ROW - 6);
  b.addCollectible('heart', 103.5, GROUND_ROW - 6);
  b.addCollectible('mate', 110, GROUND_ROW - 6);
  b.addCollectible('star', 111.5, GROUND_ROW - 6);
  b.addEnemy('tero', 109, GROUND_ROW - 2, 3);

  // Lower Cobblestone Alley with Aerial Mosquito
  b.fillGround(125, 152, 'cobble', GROUND_ROW);
  b.addStarArc(122.5, GROUND_ROW - 4, 3);
  b.props.push({ kind: 'railing', x: 127 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'planter', x: 132 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 138 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'kiosco', x: 144 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'trash', x: 150 * TILE, y: GROUND_ROW * TILE });

  b.addPlatform(128, 132, GROUND_ROW - 3, 'platform_stone');
  b.addPlatform(135, 139, GROUND_ROW - 5, 'platform_stone');
  b.addPlatform(142, 147, GROUND_ROW - 3, 'platform_stone');
  b.setTile(135, GROUND_ROW - 2, 'question', 'star');
  b.setTile(136, GROUND_ROW - 2, 'question', 'alfajor');
  b.addCollectible('pastelito', 130, GROUND_ROW - 4);
  b.addCollectible('star', 136.5, GROUND_ROW - 6);
  b.addCollectible('star', 144, GROUND_ROW - 4);
  b.addEnemy('mosquito', 136, GROUND_ROW, 4);

  // Final Old-Town Gallery approaching Subte
  b.fillGround(155, 179, 'cobble', GROUND_ROW);
  b.addStarArc(152.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'farol', x: 158 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda_small', x: 164 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'bench', x: 170 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 176 * TILE, y: GROUND_ROW * TILE });
  b.addPlatform(160, 165, GROUND_ROW - 3, 'platform_stone');
  b.addPlatform(168, 173, GROUND_ROW - 3, 'platform_stone');
  b.addCollectible('star', 162, GROUND_ROW - 4);
  b.addCollectible('heart', 170, GROUND_ROW - 4);
  b.addCollectible('star', 172, GROUND_ROW - 4);
  b.addEnemy('carpincho', 167, GROUND_ROW, 4);

  // Mercado de Antigüedades (cols 182..222)
  b.fillGround(182, 222, 'cobble', GROUND_ROW - 1);
  b.addStarArc(179.5, GROUND_ROW - 4, 3);
  b.props.push({ kind: 'building_front', x: 185 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.props.push({ kind: 'farol', x: 193 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.props.push({ kind: 'kiosco', x: 201 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.props.push({ kind: 'railing', x: 209 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.props.push({ kind: 'farol', x: 217 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.addPlatform(187, 194, GROUND_ROW - 4, 'platform_stone');
  b.addPlatform(197, 204, GROUND_ROW - 6, 'platform_stone');
  b.addPlatform(208, 216, GROUND_ROW - 4, 'platform_stone');
  b.setTile(199, GROUND_ROW - 3, 'question', 'star');
  b.setTile(200, GROUND_ROW - 3, 'question', 'mate');
  b.addCollectible('star', 189, GROUND_ROW - 5);
  b.addCollectible('alfajor', 192, GROUND_ROW - 5);
  b.addCollectible('star', 200, GROUND_ROW - 7);
  b.addCollectible('heart', 212, GROUND_ROW - 5);
  b.addCollectible('star', 214, GROUND_ROW - 5);
  b.addEnemy('pichicho', 198, GROUND_ROW - 1, 4);
  b.addEnemy('cono', 215, GROUND_ROW - 1, 0);

  // Pasaje de los Faroles (cols 225..261)
  b.fillGround(225, 261, 'cobble', GROUND_ROW);
  b.addStarArc(222.5, GROUND_ROW - 4, 3);
  b.props.push({ kind: 'farol', x: 228 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda', x: 235 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'bench', x: 243 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 251 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'planter', x: 257 * TILE, y: GROUND_ROW * TILE });
  b.addPlatform(230, 237, GROUND_ROW - 3, 'platform_stone');
  b.addPlatform(240, 248, GROUND_ROW - 5, 'scaffold');
  b.addPlatform(251, 257, GROUND_ROW - 3, 'platform_stone');
  b.addCollectible('star', 232, GROUND_ROW - 4);
  b.addCollectible('star', 234, GROUND_ROW - 4);
  b.addCollectible('pastelito', 243, GROUND_ROW - 6);
  b.addCollectible('star', 245, GROUND_ROW - 6);
  b.addCollectible('mate', 254, GROUND_ROW - 4);
  b.addEnemy('termo', 236, GROUND_ROW, 4);
  b.addEnemy('mosquito', 253, GROUND_ROW, 4);

  return b.addSubteGoal();
}

// =========================================================================
// LEVEL 3: 1-3 PALERMO (Twilight Jacarandá Park & Multi-Tier Sky Bridges)
// =========================================================================
function buildPalermo(b: LevelBuilder): LevelData['goal'] {
  // Lush Twilight Park Entrance: Twin jacarandás framing a climbable 2-tier scaffold
  b.fillGround(0, 30, 'baldosa', GROUND_ROW);
  b.props.push({ kind: 'jacaranda', x: 2 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'bench', x: 6 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda_small', x: 10 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 14 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda', x: 19 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'planter', x: 24 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 28 * TILE, y: GROUND_ROW * TILE });

  b.addPlatform(8, 13, GROUND_ROW - 3, 'scaffold');
  b.addPlatform(15, 21, GROUND_ROW - 5, 'scaffold');
  b.addPlatform(23, 27, GROUND_ROW - 3, 'scaffold');
  b.addCollectible('star', 9.5, GROUND_ROW - 4);
  b.addCollectible('star', 11, GROUND_ROW - 4);
  b.addCollectible('heart', 17.5, GROUND_ROW - 6);
  b.addCollectible('alfajor', 19, GROUND_ROW - 6);
  b.addCollectible('star', 25, GROUND_ROW - 4);
  b.addEnemy('pichicho', 18, GROUND_ROW, 4);

  // Rosedal Skyway (Long multi-tier suspended park boardwalk!)
  b.fillGround(33, 66, 'baldosa', GROUND_ROW);
  b.addStarArc(30.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'jacaranda', x: 36 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'railing', x: 42 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 48 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda', x: 54 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'bench', x: 60 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda_small', x: 64 * TILE, y: GROUND_ROW * TILE });

  b.addPlatform(35, 42, GROUND_ROW - 3, 'scaffold');
  b.addPlatform(44, 52, GROUND_ROW - 3, 'scaffold');
  b.addPlatform(40, 49, GROUND_ROW - 6, 'scaffold');
  b.addPlatform(55, 62, GROUND_ROW - 3, 'scaffold');
  b.addCollectible('mate', 38, GROUND_ROW - 4);
  b.addCollectible('star', 42, GROUND_ROW - 7);
  b.addCollectible('star', 44, GROUND_ROW - 7);
  b.addCollectible('star', 46, GROUND_ROW - 7);
  b.addCollectible('pastelito', 58, GROUND_ROW - 4);
  b.addEnemy('mosquito', 46, GROUND_ROW, 4);
  b.addEnemy('paloma', 61, GROUND_ROW, 3);

  // Plaza Serrano Crossings (asphalt breaks with elevated scaffold overpasses!)
  b.fillGround(69, 86, 'asphalt', GROUND_ROW);
  b.addStarArc(66.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'parada', x: 72 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 79 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'barrier', x: 84 * TILE, y: GROUND_ROW * TILE });
  b.addPlatform(71, 77, GROUND_ROW - 4, 'platform_stone');
  b.setTile(79, GROUND_ROW - 3, 'question', 'star');
  b.setTile(80, GROUND_ROW - 3, 'question', 'mate');
  b.addCollectible('star', 73, GROUND_ROW - 5);
  b.addCollectible('alfajor', 75, GROUND_ROW - 5);
  b.addEnemy('cono', 78, GROUND_ROW, 0);

  // Canopy Towers (3-tier vertical scaffold tower!)
  b.fillGround(89, 120, 'baldosa', GROUND_ROW);
  b.addStarArc(86.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'jacaranda', x: 92 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 99 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'kiosco', x: 106 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda', x: 115 * TILE, y: GROUND_ROW * TILE });
  b.addPlatform(93, 99, GROUND_ROW - 3, 'scaffold');
  b.addPlatform(97, 105, GROUND_ROW - 6, 'scaffold');
  b.addPlatform(103, 110, GROUND_ROW - 3, 'scaffold');
  b.addPlatform(112, 118, GROUND_ROW - 4, 'scaffold');
  b.addCollectible('star', 95, GROUND_ROW - 4);
  b.addCollectible('heart', 100, GROUND_ROW - 7);
  b.addCollectible('star', 102, GROUND_ROW - 7);
  b.addCollectible('mate', 107, GROUND_ROW - 4);
  b.addCollectible('star', 115, GROUND_ROW - 5);
  b.addEnemy('tero', 98, GROUND_ROW, 3);
  b.addEnemy('termo', 113, GROUND_ROW, 3);

  // Botanical Garden Terrace
  b.fillGround(123, 150, 'baldosa', GROUND_ROW - 1);
  b.addStarArc(120.5, GROUND_ROW - 4, 3);
  b.props.push({ kind: 'jacaranda_small', x: 126 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.props.push({ kind: 'bench', x: 132 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.props.push({ kind: 'jacaranda', x: 139 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.props.push({ kind: 'farol', x: 145 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.addPlatform(128, 134, GROUND_ROW - 4, 'scaffold');
  b.addPlatform(137, 144, GROUND_ROW - 4, 'scaffold');
  b.addCollectible('pastelito', 130, GROUND_ROW - 5);
  b.addCollectible('star', 132, GROUND_ROW - 5);
  b.addCollectible('alfajor', 140, GROUND_ROW - 5);
  b.addEnemy('carpincho', 135, GROUND_ROW - 1, 4);

  // Final Twilight Bridge to Subte
  b.fillGround(153, 179, 'cobble', GROUND_ROW);
  b.addStarArc(150.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'farol', x: 156 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda', x: 163 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'planter', x: 170 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda_small', x: 176 * TILE, y: GROUND_ROW * TILE });
  b.addPlatform(158, 165, GROUND_ROW - 3, 'scaffold');
  b.addPlatform(167, 174, GROUND_ROW - 5, 'scaffold');
  b.addCollectible('star', 160, GROUND_ROW - 4);
  b.addCollectible('star', 162, GROUND_ROW - 4);
  b.addCollectible('heart', 170, GROUND_ROW - 6);
  b.addEnemy('mosquito', 168, GROUND_ROW, 4);

  // Bosques de Palermo (cols 182..222)
  b.fillGround(182, 222, 'baldosa', GROUND_ROW);
  b.addStarArc(179.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'jacaranda', x: 185 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'bench', x: 192 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 199 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda', x: 207 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda_small', x: 215 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 220 * TILE, y: GROUND_ROW * TILE });
  b.addPlatform(186, 195, GROUND_ROW - 3, 'scaffold');
  b.addPlatform(192, 203, GROUND_ROW - 6, 'scaffold');
  b.addPlatform(205, 214, GROUND_ROW - 3, 'scaffold');
  b.addCollectible('star', 188, GROUND_ROW - 4);
  b.addCollectible('star', 190, GROUND_ROW - 4);
  b.addCollectible('alfajor', 196, GROUND_ROW - 7);
  b.addCollectible('star', 198, GROUND_ROW - 7);
  b.addCollectible('heart', 209, GROUND_ROW - 4);
  b.addCollectible('star', 212, GROUND_ROW - 4);
  b.addEnemy('tero', 194, GROUND_ROW, 4);
  b.addEnemy('paloma', 212, GROUND_ROW, 3);

  // Lago de Regatas Pier Bridges (cols 225..261)
  b.fillGround(225, 261, 'asphalt', GROUND_ROW);
  b.addStarArc(222.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'railing', x: 228 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 235 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda', x: 244 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'planter', x: 252 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 258 * TILE, y: GROUND_ROW * TILE });
  b.addPlatform(228, 234, GROUND_ROW - 3, 'scaffold');
  b.addPlatform(237, 244, GROUND_ROW - 5, 'scaffold');
  b.addPlatform(247, 255, GROUND_ROW - 3, 'scaffold');
  b.setTile(239, GROUND_ROW - 2, 'question', 'star');
  b.setTile(240, GROUND_ROW - 2, 'question', 'heart');
  b.addCollectible('mate', 231, GROUND_ROW - 4);
  b.addCollectible('star', 239, GROUND_ROW - 6);
  b.addCollectible('star', 241, GROUND_ROW - 6);
  b.addCollectible('pastelito', 251, GROUND_ROW - 4);
  b.addEnemy('carpincho', 237, GROUND_ROW, 4);
  b.addEnemy('pichicho', 254, GROUND_ROW, 4);

  return b.addSubteGoal();
}

// =========================================================================
// LEVEL 4: 1-4 SUBTE AL AMOR (Festive Grand Boulevard & Finale Gauntlet)
// =========================================================================
function buildSubteAlAmor(b: LevelBuilder): LevelData['goal'] {
  // Grand Opening Boulevard: festive crosswalk + double `?` treasure arch
  b.fillGround(0, 28, 'asphalt', GROUND_ROW);
  b.props.push({ kind: 'farol', x: 3 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'building_front', x: 7 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda', x: 14 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 20 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'parada', x: 25 * TILE, y: GROUND_ROW * TILE });
  b.setTile(10, GROUND_ROW - 3, 'question', 'star');
  b.setTile(11, GROUND_ROW - 3, 'question', 'heart');
  b.setTile(12, GROUND_ROW - 3, 'question', 'alfajor');
  b.addPlatform(17, 23, GROUND_ROW - 3, 'platform_stone');
  b.addCollectible('star', 18, GROUND_ROW - 4);
  b.addCollectible('star', 20, GROUND_ROW - 4);
  b.addCollectible('heart', 22, GROUND_ROW - 4);
  b.addEnemy('carpincho', 16, GROUND_ROW, 3);

  // Rising Celebration Terraces (stepped cobblestone & asphalt skyline!)
  b.fillGround(31, 44, 'cobble', GROUND_ROW);
  b.addStarArc(28.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'farol', x: 34 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'barrier', x: 41 * TILE, y: GROUND_ROW * TILE });
  b.addPlatform(34, 40, GROUND_ROW - 3, 'scaffold');
  b.addCollectible('mate', 36.5, GROUND_ROW - 4);
  b.addEnemy('cono', 38, GROUND_ROW, 0);

  b.fillGround(47, 64, 'baldosa', GROUND_ROW - 1);
  b.addStarArc(44.5, GROUND_ROW - 4, 3);
  b.props.push({ kind: 'jacaranda', x: 50 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.props.push({ kind: 'kiosco', x: 57 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.addPlatform(51, 56, GROUND_ROW - 4, 'platform_stone');
  b.addCollectible('star', 52, GROUND_ROW - 5);
  b.addCollectible('pastelito', 54, GROUND_ROW - 5);
  b.addEnemy('tero', 55, GROUND_ROW - 1, 3);

  b.fillGround(67, 86, 'cobble', GROUND_ROW - 2);
  b.addStarArc(64.5, GROUND_ROW - 5, 3);
  b.props.push({ kind: 'farol', x: 70 * TILE, y: (GROUND_ROW - 2) * TILE });
  b.props.push({ kind: 'railing', x: 75 * TILE, y: (GROUND_ROW - 2) * TILE });
  b.props.push({ kind: 'jacaranda_small', x: 82 * TILE, y: (GROUND_ROW - 2) * TILE });
  b.addPlatform(71, 79, GROUND_ROW - 5, 'scaffold');
  b.addCollectible('star', 73, GROUND_ROW - 6);
  b.addCollectible('heart', 75, GROUND_ROW - 6);
  b.addCollectible('star', 77, GROUND_ROW - 6);
  b.addEnemy('mosquito', 76, GROUND_ROW - 2, 4);

  // Avenue of Hearts (sweeping street plaza packed with rewards & multi-tier bridges)
  b.fillGround(89, 124, 'asphalt', GROUND_ROW);
  b.addStarArc(86.5, GROUND_ROW - 4, 3);
  b.props.push({ kind: 'farol', x: 92 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'building_front', x: 98 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda', x: 108 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 115 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'planter', x: 120 * TILE, y: GROUND_ROW * TILE });

  b.addPlatform(92, 97, GROUND_ROW - 3, 'scaffold');
  b.addPlatform(100, 108, GROUND_ROW - 5, 'platform_stone');
  b.addPlatform(111, 118, GROUND_ROW - 3, 'scaffold');
  b.setTile(102, GROUND_ROW - 2, 'brick');
  b.setTile(103, GROUND_ROW - 2, 'question', 'star');
  b.setTile(104, GROUND_ROW - 2, 'question', 'heart');
  b.setTile(105, GROUND_ROW - 2, 'brick');
  b.addCollectible('alfajor', 101.5, GROUND_ROW - 6);
  b.addCollectible('star', 104, GROUND_ROW - 6);
  b.addCollectible('mate', 106.5, GROUND_ROW - 6);
  b.addEnemy('pichicho', 101, GROUND_ROW, 3);
  b.addEnemy('termo', 117, GROUND_ROW, 3);

  // Grand Finale Archway before Natalia!
  b.fillGround(127, 152, 'baldosa', GROUND_ROW);
  b.addStarArc(124.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'jacaranda', x: 130 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'bench', x: 136 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 142 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda', x: 148 * TILE, y: GROUND_ROW * TILE });
  b.addPlatform(131, 137, GROUND_ROW - 3, 'platform_stone');
  b.addPlatform(139, 146, GROUND_ROW - 5, 'scaffold');
  b.addCollectible('star', 133, GROUND_ROW - 4);
  b.addCollectible('star', 135, GROUND_ROW - 4);
  b.addCollectible('heart', 142.5, GROUND_ROW - 6);
  b.addCollectible('alfajor', 144, GROUND_ROW - 6);
  b.addEnemy('paloma', 138, GROUND_ROW, 3);

  // Final Victory Steps
  b.fillGround(155, 179, 'cobble', GROUND_ROW);
  b.addStarArc(152.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'farol', x: 158 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'railing', x: 164 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'planter', x: 170 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 175 * TILE, y: GROUND_ROW * TILE });
  b.setTile(161, GROUND_ROW - 3, 'brick');
  b.setTile(162, GROUND_ROW - 3, 'question', 'star');
  b.setTile(163, GROUND_ROW - 3, 'question', 'star');
  b.setTile(164, GROUND_ROW - 3, 'brick');
  b.addCollectible('star', 162, GROUND_ROW - 5);
  b.addCollectible('star', 163, GROUND_ROW - 5);
  b.addCollectible('pastelito', 171, GROUND_ROW - 2);
  b.addCollectible('heart', 174, GROUND_ROW - 2);
  b.addEnemy('carpincho', 168, GROUND_ROW, 4);

  // Avenida Corrientes Bonus Stretch (cols 182..222)
  b.fillGround(182, 222, 'asphalt', GROUND_ROW);
  b.addStarArc(179.5, GROUND_ROW - 3, 3);
  b.props.push({ kind: 'farol', x: 185 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'kiosco', x: 192 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'building_front', x: 200 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 209 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda', x: 217 * TILE, y: GROUND_ROW * TILE });
  b.addPlatform(186, 193, GROUND_ROW - 3, 'platform_stone');
  b.addPlatform(196, 205, GROUND_ROW - 5, 'platform_stone');
  b.addPlatform(208, 215, GROUND_ROW - 3, 'scaffold');
  b.setTile(198, GROUND_ROW - 2, 'question', 'star');
  b.setTile(199, GROUND_ROW - 2, 'question', 'alfajor');
  b.setTile(200, GROUND_ROW - 2, 'question', 'star');
  b.addCollectible('star', 188, GROUND_ROW - 4);
  b.addCollectible('star', 190, GROUND_ROW - 4);
  b.addCollectible('heart', 200, GROUND_ROW - 6);
  b.addCollectible('star', 202, GROUND_ROW - 6);
  b.addCollectible('mate', 211, GROUND_ROW - 4);
  b.addEnemy('termo', 196, GROUND_ROW, 4);
  b.addEnemy('mosquito', 214, GROUND_ROW, 4);

  // Gran Paseo Final (cols 225..261)
  b.fillGround(225, 261, 'baldosa', GROUND_ROW - 1);
  b.addStarArc(222.5, GROUND_ROW - 4, 3);
  b.props.push({ kind: 'jacaranda', x: 228 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.props.push({ kind: 'farol', x: 235 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.props.push({ kind: 'bench', x: 243 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.props.push({ kind: 'jacaranda', x: 251 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.props.push({ kind: 'farol', x: 257 * TILE, y: (GROUND_ROW - 1) * TILE });
  b.addPlatform(230, 237, GROUND_ROW - 4, 'scaffold');
  b.addPlatform(240, 247, GROUND_ROW - 6, 'platform_stone');
  b.addPlatform(250, 257, GROUND_ROW - 4, 'scaffold');
  b.addCollectible('star', 232, GROUND_ROW - 5);
  b.addCollectible('star', 234, GROUND_ROW - 5);
  b.addCollectible('alfajor', 243, GROUND_ROW - 7);
  b.addCollectible('heart', 245, GROUND_ROW - 7);
  b.addCollectible('pastelito', 253, GROUND_ROW - 5);
  b.addEnemy('tero', 237, GROUND_ROW - 1, 3);
  b.addEnemy('carpincho', 254, GROUND_ROW - 1, 4);

  return b.addSubteGoal();
}

// =========================================================================
// LEVEL 4: 1-4 LA BOCA (Zig-Zag Terraced Caminito Balconies & Short Hops)
// =========================================================================
function buildLaBoca(b: LevelBuilder): LevelData['goal'] {
  // Caminito rhythmic up-and-down island hop sequence!
  const segments: Array<{ start: number; end: number; row: number; style: 'baldosa' | 'cobble' | 'asphalt' }> = [
    { start: 0, end: 22, row: GROUND_ROW, style: 'cobble' },
    { start: 25, end: 40, row: GROUND_ROW - 2, style: 'baldosa' },
    { start: 43, end: 60, row: GROUND_ROW, style: 'asphalt' },
    { start: 63, end: 80, row: GROUND_ROW - 2, style: 'cobble' },
    { start: 83, end: 102, row: GROUND_ROW - 1, style: 'baldosa' },
    { start: 105, end: 124, row: GROUND_ROW - 3, style: 'cobble' },
    { start: 127, end: 146, row: GROUND_ROW - 1, style: 'asphalt' },
    { start: 149, end: 170, row: GROUND_ROW, style: 'cobble' },
    { start: 173, end: 194, row: GROUND_ROW - 2, style: 'baldosa' },
    { start: 197, end: 218, row: GROUND_ROW, style: 'cobble' },
    { start: 221, end: 242, row: GROUND_ROW - 2, style: 'baldosa' },
    { start: 245, end: 261, row: GROUND_ROW - 1, style: 'cobble' },
  ];

  segments.forEach((seg, idx) => {
    b.fillGround(seg.start, seg.end, seg.style, seg.row);
    const mid = Math.floor((seg.start + seg.end) * 0.5);
    const gy = seg.row * TILE;

    // Festive colorful building fronts, faroles, railings & jacarandás
    b.props.push({ kind: idx % 2 === 0 ? 'building_front' : 'kiosco', x: (seg.start + 3) * TILE, y: gy });
    b.props.push({ kind: 'farol', x: (seg.end - 2) * TILE, y: gy });
    if (idx % 3 === 1) {
      b.props.push({ kind: 'jacaranda', x: (mid + 2) * TILE, y: gy });
    } else {
      b.props.push({ kind: 'railing', x: (mid - 1) * TILE, y: gy });
    }

    // Elevated Caminito twin balcony hop
    const platRow = seg.row - 3;
    b.addPlatform(mid - 3, mid + 2, platRow, idx % 2 === 0 ? 'platform_stone' : 'scaffold');
    b.addCollectible('star', mid - 2, platRow - 1);
    b.addCollectible(idx % 3 === 0 ? 'alfajor' : idx % 3 === 1 ? 'mate' : 'heart', mid, platRow - 1);
    b.addCollectible('star', mid + 1, platRow - 1);

    // Surprise `?` block on alternating decks
    if (idx % 2 === 1) {
      b.setTile(seg.start + 4, seg.row - 3, 'question', idx % 4 === 1 ? 'star' : 'heart');
    }

    // Jump arc stars across the gap to the next island
    if (idx < segments.length - 1) {
      b.addStarArc(seg.end + 0.5, Math.min(seg.row, segments[idx + 1].row) - 2, 3);
    }

    // Balanced enemy cadence (1–2 types only: tero & paloma, generously spaced!)
    if (idx === 1 || idx === 3 || idx === 5 || idx === 7 || idx === 9 || idx === 11) {
      const kind: EnemyKind = idx % 4 === 1 ? 'tero' : 'paloma';
      b.addEnemy(kind, mid + 1, seg.row, 3);
    }
  });

  // High scenic overlook over Caminito midsection
  b.addPlatform(90, 96, GROUND_ROW - 5, 'scaffold');
  b.addCollectible('heart', 93, GROUND_ROW - 6);
  b.addPlatform(180, 187, GROUND_ROW - 5, 'platform_stone');
  b.addCollectible('pastelito', 183, GROUND_ROW - 6);

  return b.addSubteGoal();
}

// =========================================================================
// LEVEL 5: 1-5 RECOLETA (Grand Stone Colonnades & Vaulted Sunken Patios)
// =========================================================================
function buildRecoleta(b: LevelBuilder): LevelData['goal'] {
  // Long regal stone avenues separated by crisp 2-tile sunken steps and tall arches
  b.fillGround(0, 34, 'baldosa', GROUND_ROW);
  b.props.push({ kind: 'building_front', x: 3 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda', x: 11 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 18 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'bench', x: 25 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'farol', x: 31 * TILE, y: GROUND_ROW * TILE });
  b.addPlatform(12, 18, GROUND_ROW - 3, 'platform_stone');
  b.addPlatform(15, 22, GROUND_ROW - 6, 'platform_stone');
  b.addPlatform(22, 29, GROUND_ROW - 3, 'platform_stone');
  b.addCollectible('star', 14, GROUND_ROW - 4);
  b.addCollectible('heart', 18, GROUND_ROW - 7);
  b.addCollectible('star', 25, GROUND_ROW - 4);
  b.addEnemy('termo', 24, GROUND_ROW, 4);

  // Colonnade Courtyard 1 (brick archway vaults overhead!)
  for (let block = 0; block < 4; block++) {
    const start = 37 + block * 56;
    const end = start + 52;
    const elev = block % 2 === 0 ? GROUND_ROW - 1 : GROUND_ROW;
    b.fillGround(start, end, block % 2 === 0 ? 'baldosa' : 'cobble', elev);
    b.addStarArc(start - 2.5, elev - 3, 3);

    const gy = elev * TILE;
    b.props.push({ kind: 'farol', x: (start + 3) * TILE, y: gy });
    b.props.push({ kind: 'building_front', x: (start + 12) * TILE, y: gy });
    b.props.push({ kind: 'jacaranda_small', x: (start + 24) * TILE, y: gy });
    b.props.push({ kind: 'railing', x: (start + 32) * TILE, y: gy });
    b.props.push({ kind: 'kiosco', x: (start + 40) * TILE, y: gy });
    b.props.push({ kind: 'farol', x: (end - 3) * TILE, y: gy });

    // Overhead symmetric stone colonnade arches
    for (let c = start + 7; c <= start + 15; c++) {
      b.setTile(c, elev - 4, c % 2 === 0 ? 'brick' : 'question', c % 4 === 0 ? 'star' : 'alfajor');
    }
    b.addPlatform(start + 19, start + 27, elev - 3, 'platform_stone');
    b.addPlatform(start + 24, start + 34, elev - 6, 'platform_stone');
    b.addPlatform(start + 31, start + 41, elev - 3, 'platform_stone');

    b.addCollectible('star', start + 21, elev - 4);
    b.addCollectible('mate', start + 26, elev - 7);
    b.addCollectible('heart', start + 30, elev - 7);
    b.addCollectible('pastelito', start + 36, elev - 4);
    b.addCollectible('star', start + 45, elev - 2);

    // Strictly termo & cono, generously spaced (>= 24 tiles apart)
    b.addEnemy('cono', start + 16, elev, 0);
    b.addEnemy('termo', start + 42, elev, 4);
  }

  // Connector bridge into Subte Goal
  b.fillGround(259, 263, 'baldosa', GROUND_ROW);
  b.addStarArc(256.5, GROUND_ROW - 3, 3);

  return b.addSubteGoal();
}

// =========================================================================
// LEVEL 6: 1-6 PUERTO MADERO (Dock Piers & Suspended River Skybridges)
// =========================================================================
function buildPuertoMadero(b: LevelBuilder): LevelData['goal'] {
  // Repeating waterfront piers separated by clean jumpable water channels
  // with long elevated scaffold skybridges spanning the harbor!
  const piers: Array<[number, number, number]> = [
    [0, 28, GROUND_ROW],
    [31, 56, GROUND_ROW],
    [59, 86, GROUND_ROW - 1],
    [89, 114, GROUND_ROW],
    [117, 144, GROUND_ROW],
    [147, 174, GROUND_ROW - 1],
    [177, 204, GROUND_ROW],
    [207, 234, GROUND_ROW],
    [237, 261, GROUND_ROW],
  ];

  piers.forEach(([start, end, row], idx) => {
    b.fillGround(start, end, idx % 2 === 0 ? 'asphalt' : 'baldosa', row);
    const mid = Math.floor((start + end) * 0.5);
    const gy = row * TILE;

    b.props.push({ kind: 'railing', x: (start + 2) * TILE, y: gy });
    b.props.push({ kind: 'farol', x: (start + 7) * TILE, y: gy });
    b.props.push({ kind: idx % 2 === 0 ? 'parada' : 'bench', x: mid * TILE, y: gy });
    b.props.push({ kind: 'farol', x: (end - 4) * TILE, y: gy });
    b.props.push({ kind: 'bollard', x: (end - 1) * TILE, y: gy });

    // Overhead Mujer-style crisp suspended scaffold skybridges!
    const lowBridge = row - 3;
    const highBridge = row - 6;
    b.addPlatform(start + 5, end - 5, lowBridge, 'scaffold');
    if (idx % 2 === 1) {
      b.addPlatform(mid - 5, mid + 5, highBridge, 'scaffold');
      b.addCollectible('heart', mid, highBridge - 1);
      b.addCollectible('star', mid - 3, highBridge - 1);
      b.addCollectible('star', mid + 3, highBridge - 1);
    }

    b.addCollectible('star', start + 7, lowBridge - 1);
    b.addCollectible(idx % 2 === 0 ? 'alfajor' : 'mate', mid, lowBridge - 1);
    b.addCollectible('star', end - 7, lowBridge - 1);

    // Floating bridge reward block underneath the middle deck
    b.setTile(mid, lowBridge, 'question', idx % 3 === 0 ? 'heart' : 'star');

    // Star jump arcs over every harbor gap
    if (idx < piers.length - 1) {
      b.addStarArc(end + 0.5, Math.min(row, piers[idx + 1][2]) - 3, 3);
    }

    // Strictly carpincho & mosquito, spacious harbor rhythm
    if (idx === 0) {
      b.addEnemy('carpincho', end - 7, row, 4);
    } else if (idx === 2 || idx === 5 || idx === 8) {
      b.addEnemy('mosquito', mid, row, 4);
    } else if (idx === 3 || idx === 6) {
      b.addEnemy('carpincho', mid + 2, row, 4);
    }
  });

  return b.addSubteGoal();
}

// =========================================================================
// LEVEL 7: 1-7 EL MONUMENTAL (Grand River Plate Stadium Concourses & Tiers)
// =========================================================================
function buildMonumental(b: LevelBuilder): LevelData['goal'] {
  // Opening matchday avenue along Avenida Figueroa Alcorta
  b.fillGround(0, 32, 'asphalt', GROUND_ROW);
  b.props.push({ kind: 'farol', x: 5 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'parada', x: 11 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'jacaranda_small', x: 20 * TILE, y: GROUND_ROW * TILE });
  b.props.push({ kind: 'kiosco', x: 26 * TILE, y: GROUND_ROW * TILE });
  b.addPlatform(12, 19, GROUND_ROW - 3, 'scaffold');
  b.addCollectible('star', 14, GROUND_ROW - 4);
  b.addCollectible('mate', 17, GROUND_ROW - 4);
  b.addEnemy('paloma', 22, GROUND_ROW, 4);

  // 4 grand ascending bleacher concourses (Tribunas Baja -> Media -> Alta)
  for (let sec = 0; sec < 4; sec++) {
    const start = 35 + sec * 56;
    const end = start + 52;
    const baseRow = sec % 2 === 0 ? GROUND_ROW : GROUND_ROW - 1;
    b.fillGround(start, end, 'baldosa', baseRow);
    b.addStarArc(start - 2.5, baseRow - 3, 3);

    const gy = baseRow * TILE;
    b.props.push({ kind: 'railing', x: (start + 2) * TILE, y: gy });
    b.props.push({ kind: 'farol', x: (start + 6) * TILE, y: gy });
    b.props.push({ kind: 'bench', x: (start + 18) * TILE, y: gy });
    b.props.push({ kind: 'farol', x: (start + 32) * TILE, y: gy });
    b.props.push({ kind: 'bollard', x: (end - 3) * TILE, y: gy });

    // Tiered stadium bleachers stepping up & down like the Monumental ring
    b.addPlatform(start + 6, start + 15, baseRow - 2, 'platform_stone');
    b.addPlatform(start + 12, start + 24, baseRow - 4, 'platform_stone');
    b.addPlatform(start + 18, start + 30, baseRow - 6, 'scaffold'); // Floodlight gantry
    b.addPlatform(start + 29, start + 39, baseRow - 4, 'platform_stone');
    b.addPlatform(start + 37, start + 46, baseRow - 2, 'platform_stone');

    // Matchday reward blocks in the center
    b.setTile(start + 22, baseRow - 2, 'question', sec % 2 === 0 ? 'alfajor' : 'mate');
    b.setTile(start + 24, baseRow - 2, 'brick');
    b.setTile(start + 26, baseRow - 2, 'question', sec % 2 === 0 ? 'heart' : 'star');

    // Generous star ribbons & Argentine snacks along the gantries
    b.addCollectible('star', start + 9, baseRow - 3);
    b.addCollectible('star', start + 16, baseRow - 5);
    b.addCollectible('pastelito', start + 21, baseRow - 7);
    b.addCollectible('heart', start + 24, baseRow - 7);
    b.addCollectible('star', start + 27, baseRow - 7);
    b.addCollectible('star', start + 34, baseRow - 5);
    b.addCollectible('mate', start + 42, baseRow - 3);

    // Strictly paloma & termo, generously spaced (>= 22 tiles apart)
    b.addEnemy('termo', start + 14, baseRow, 4);
    b.addEnemy('paloma', start + 40, baseRow, 5);
  }

  // Final celebratory ramp toward the Subte entrance
  b.fillGround(259, 263, 'asphalt', GROUND_ROW);
  b.addStarArc(256.5, GROUND_ROW - 3, 3);
  return b.addSubteGoal();
}

export function generateBuenosAiresLevel(seed = 20261225, levelId = 1): LevelData {
  const def = WORLD_LEVELS.find((l) => l.id === levelId) ?? WORLD_LEVELS[0];
  const b = createLevelBuilder(seed, def.enemies);
  let goal: LevelData['goal'];
  switch (levelId) {
    case 2:
      goal = buildSanTelmo(b);
      break;
    case 3:
      goal = buildPalermo(b);
      break;
    case 4:
      goal = buildLaBoca(b);
      break;
    case 5:
      goal = buildRecoleta(b);
      break;
    case 6:
      goal = buildPuertoMadero(b);
      break;
    case 7:
      goal = buildMonumental(b);
      break;
    case 8:
      goal = buildSubteAlAmor(b);
      break;
    default:
      goal = buildPlazaDeMayo(b);
      break;
  }

  return {
    cols: LEVEL_COLS,
    rows: LEVEL_ROWS,
    tiles: b.tiles,
    tileMeta: b.tileMeta,
    props: b.props,
    collectibles: b.collectibles,
    enemies: b.enemies,
    spawnX: 3.5 * TILE,
    spawnY: GROUND_ROW * TILE - 24,
    goal,
  };
}
