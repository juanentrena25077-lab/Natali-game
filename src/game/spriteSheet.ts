/**
 * Runtime sprite sheet slicer & flood-fill background remover for:
 * - Natalia's attached 5-frame sprite sheet
 * - Juan's 4 attached animation sprite sheets (18 poses total:
 *   6-frame run cycle, 4-frame jump/fall/land, 4-frame idle/blink/crouch/hurt,
 *   and 4-frame victory/heart celebration).
 *
 * Isolates each pose cleanly on a transparent canvas using a shared sheet-wide
 * scale so crouching, anticipation, and landing stay naturally proportional to
 * standing height, while keeping floating heart sparkles attached to their frame.
 */

import { loadImageSafely } from './assetUrl';

export type AnimatedPose = 'idle' | 'run1' | 'run2' | 'jump' | 'celebrate';

/** Offscreen sprite resolution multiplier matching the 2x (960x540) HiDPI canvas buffer. */
export const SPRITE_SCALE = 2;

export interface SlicedSpriteSheet {
  ready: boolean;
  frames: Record<AnimatedPose, HTMLCanvasElement>;
}

export interface JuanFullSpriteSet {
  ready: boolean;
  /** 6 frames: contact A, squash A, passing A, contact B, squash B, passing B */
  run: HTMLCanvasElement[];
  /** 4 frames: anticipation, rising jump, falling, landing */
  jump: HTMLCanvasElement[];
  /** 4 frames: idle smiling, blink, true low crouch squat, hurt/knockback */
  states: HTMLCanvasElement[];
  /** 4 frames: joyful hop, presenting heart, holding heart w/ sparkles, winking wave */
  celebrate: HTMLCanvasElement[];
}

export type FullCharacterSpriteSet = JuanFullSpriteSet;

const NATALI_SHEET_URL = './assets/aistudio/Gemini_Generated_Image__1__e6bcf8f5.jpeg';
const HERO_SHEET_URL = './src/assets/images/hero_sprite_sheet_1798276103160.jpg';

// Juan's 4 attached multi-frame animation sprite sheets (18 poses total)
const JUAN_RUN_URL = './assets/aistudio/Gemini_Generated_Image__11__ef9cc849.jpeg';
const JUAN_STATES_URL = './assets/aistudio/Gemini_Generated_Image__9__b5324dc1.jpeg';
const JUAN_CELEBRATE_URL = './assets/aistudio/Gemini_Generated_Image__10__9e1342ed.jpeg';
const JUAN_JUMP_URL = './assets/aistudio/Gemini_Generated_Image__8__954b45ed.jpeg';

// Natalia's 4 attached multi-frame animation sprite sheets (18 poses total)
const NATALIA_RUN_URL = './assets/aistudio/Gemini_Generated_Image__12__eed0f579.jpeg';
const NATALIA_STATES_URL = './assets/aistudio/Gemini_Generated_Image__14__57a16b45.jpeg';
const NATALIA_CELEBRATE_URL = './assets/aistudio/Gemini_Generated_Image__15__5b040904.jpeg';
const NATALIA_JUMP_URL = './assets/aistudio/Gemini_Generated_Image__13__7cbe1f7f.jpeg';

const POSE_ORDER: AnimatedPose[] = ['idle', 'run1', 'run2', 'jump', 'celebrate'];

function colorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Removes only exterior pixels connected to the image edges whose color matches
 * the warm cream sheet background, preventing interior whites (glasses, soles)
 * from becoming transparent.
 */
function removeBackgroundFloodFill(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): Uint8Array {
  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;

  // Sample border average background color (top-left corner cluster)
  let br = 0;
  let bg = 0;
  let bb = 0;
  let samples = 0;
  for (let y = 0; y < Math.min(8, h); y++) {
    for (let x = 0; x < Math.min(8, w); x++) {
      const idx = (y * w + x) * 4;
      br += data[idx];
      bg += data[idx + 1];
      bb += data[idx + 2];
      samples++;
    }
  }
  br /= samples;
  bg /= samples;
  bb /= samples;

  const isBg = new Uint8Array(w * h);
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const pushIfBg = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const p = y * w + x;
    if (visited[p]) return;
    const idx = p * 4;
    const d = colorDist(data[idx], data[idx + 1], data[idx + 2], br, bg, bb);
    if (d <= 44) {
      visited[p] = 1;
      isBg[p] = 1;
      queue[tail++] = p;
    }
  };

  // Seed flood fill from all four edges
  for (let x = 0; x < w; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushIfBg(0, y);
    pushIfBg(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    pushIfBg(x + 1, y);
    pushIfBg(x - 1, y);
    pushIfBg(x, y + 1);
    pushIfBg(x, y - 1);
  }

  // Clear exterior background and feather edge-adjacent cream anti-aliasing halo
  for (let i = 0; i < w * h; i++) {
    if (isBg[i]) {
      data[i * 4 + 3] = 0;
      continue;
    }
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const d = colorDist(r, g, b, br, bg, bb);
    if (d < 56) {
      const x = i % w;
      const y = (i - x) / w;
      const touchesBg =
        (x > 0 && isBg[i - 1]) ||
        (x + 1 < w && isBg[i + 1]) ||
        (y > 0 && isBg[i - w]) ||
        (y + 1 < h && isBg[i + w]);
      if (touchesBg) {
        data[i * 4 + 3] = 0;
        isBg[i] = 1;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  return isBg;
}

interface CropBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  cropW: number;
  cropH: number;
  empty: boolean;
}

function measureSpanBox(
  isBg: Uint8Array,
  srcW: number,
  x0: number,
  x1: number,
  srcH: number,
): CropBox {
  let minX = x1;
  let maxX = x0;
  let minY = srcH;
  let maxY = 0;

  for (let y = 0; y < srcH; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!isBg[y * srcW + x]) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0, cropW: 1, cropH: 1, empty: true };
  }

  return {
    minX,
    maxX,
    minY,
    maxY,
    cropW: maxX - minX + 1,
    cropH: maxY - minY + 1,
    empty: false,
  };
}

function renderBoxToCanvas(
  source: HTMLCanvasElement,
  box: CropBox,
  scale: number,
  smooth = false,
): HTMLCanvasElement {
  const outW = Math.max(1, Math.round(box.cropW * scale));
  const outH = Math.max(1, Math.round(box.cropH * scale));
  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  if (box.empty) return out;

  if (!smooth || scale >= 0.5) {
    const octx = out.getContext('2d')!;
    octx.imageSmoothingEnabled = smooth;
    if (smooth) {
      octx.imageSmoothingQuality = 'high';
    }
    octx.drawImage(source, box.minX, box.minY, box.cropW, box.cropH, 0, 0, outW, outH);
    return out;
  }

  // Multi-step halving mipmap pass keeps dark pixel outlines crisp & vibrant
  // instead of blurry single-pass downscaling.
  let curW = box.cropW;
  let curH = box.cropH;
  let cur = document.createElement('canvas');
  cur.width = curW;
  cur.height = curH;
  const c0 = cur.getContext('2d')!;
  c0.drawImage(source, box.minX, box.minY, box.cropW, box.cropH, 0, 0, curW, curH);

  while (curW * 0.5 > outW && curH * 0.5 > outH) {
    const nextW = Math.max(outW, Math.round(curW * 0.5));
    const nextH = Math.max(outH, Math.round(curH * 0.5));
    const next = document.createElement('canvas');
    next.width = nextW;
    next.height = nextH;
    const nctx = next.getContext('2d')!;
    nctx.imageSmoothingEnabled = true;
    nctx.imageSmoothingQuality = 'high';
    nctx.drawImage(cur, 0, 0, curW, curH, 0, 0, nextW, nextH);
    cur.width = 0;
    cur.height = 0;
    cur = next;
    curW = nextW;
    curH = nextH;
  }

  const octx = out.getContext('2d')!;
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(cur, 0, 0, curW, curH, 0, 0, outW, outH);
  cur.width = 0;
  cur.height = 0;
  return out;
}

/**
 * Finds horizontal sprite islands separated by empty background gaps.
 * Merges islands separated by small gaps (< mergeGapPx) so detached sparkles
 * or dust right next to a character stay bundled with that character's frame.
 */
function findHorizontalSpans(
  isBg: Uint8Array,
  sw: number,
  sh: number,
  expectedCount: number,
  mergeGapPx = 12,
  minSpanWidth = 14,
): Array<[number, number]> {
  const colHasPixel = new Uint8Array(sw);
  for (let x = 0; x < sw; x++) {
    for (let y = 0; y < sh; y++) {
      if (!isBg[y * sw + x]) {
        colHasPixel[x] = 1;
        break;
      }
    }
  }

  const raw: Array<[number, number]> = [];
  let inSpan = false;
  let sStart = 0;
  for (let x = 0; x < sw; x++) {
    if (colHasPixel[x] && !inSpan) {
      inSpan = true;
      sStart = x;
    } else if (!colHasPixel[x] && inSpan) {
      raw.push([sStart, x - 1]);
      inSpan = false;
    }
  }
  if (inSpan) {
    raw.push([sStart, sw - 1]);
  }

  // Merge tiny gaps (keeps floating sparkles/hearts attached to their pose)
  const merged: Array<[number, number]> = [];
  for (const span of raw) {
    const prev = merged[merged.length - 1];
    if (prev && span[0] - prev[1] <= mergeGapPx) {
      prev[1] = span[1];
    } else {
      merged.push([span[0], span[1]]);
    }
  }

  // Drop single-pixel dust specks (< 2px wide) only if we have excess islands
  let spans = merged.filter(([a, b]) => b - a + 1 >= 2);

  // Iteratively merge the pair of adjacent spans with the smallest gap until
  // floating hearts/sparkles belong to their neighboring character pose.
  while (spans.length > expectedCount) {
    let bestIdx = 0;
    let bestGap = Infinity;
    for (let i = 0; i < spans.length - 1; i++) {
      const gap = spans[i + 1][0] - spans[i][1];
      if (gap < bestGap) {
        bestGap = gap;
        bestIdx = i;
      }
    }
    spans[bestIdx] = [spans[bestIdx][0], spans[bestIdx + 1][1]];
    spans.splice(bestIdx + 1, 1);
  }

  if (spans.length === expectedCount) {
    return spans;
  }

  const filtered = merged.filter(([a, b]) => b - a + 1 >= minSpanWidth);
  if (filtered.length === expectedCount) {
    return filtered;
  }

  return Array.from({ length: expectedCount }, (_, i) => [
    Math.floor((i * sw) / expectedCount),
    Math.floor(((i + 1) * sw) / expectedCount) - 1,
  ]);
}

// Serialize sprite-sheet decoding so mobile Safari/Android never spikes canvas RAM
// with 8-10 simultaneous full-resolution offscreen canvases + flood-fill buffers.
let decodeChain: Promise<unknown> = Promise.resolve();
function enqueueDecode<T>(task: () => Promise<T>): Promise<T> {
  const next = decodeChain.then(task, task);
  decodeChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function loadHorizontalSheet(
  url: string,
  expectedCount: number,
  targetMaxH: number,
  maxWorkW: number,
  mergeGapPx: number,
  smoothScale: boolean,
): Promise<HTMLCanvasElement[] | null> {
  return enqueueDecode(
    () =>
      new Promise((resolve) => {
        const started = loadImageSafely(
          url,
          (img) => {
            let tmp: HTMLCanvasElement | null = null;
            try {
              const w = img.naturalWidth;
              const h = img.naturalHeight;
              const workScale = Math.min(1, maxWorkW / Math.max(1, w));
              const sw = Math.max(1, Math.round(w * workScale));
              const sh = Math.max(1, Math.round(h * workScale));

              tmp = document.createElement('canvas');
              tmp.width = sw;
              tmp.height = sh;
              const tctx = tmp.getContext('2d', { willReadFrequently: true });
              if (!tctx) {
                resolve(null);
                return;
              }
              tctx.drawImage(img, 0, 0, sw, sh);

              const isBg = removeBackgroundFloodFill(tctx, sw, sh);
              const spans = findHorizontalSpans(isBg, sw, sh, expectedCount, mergeGapPx, 10);
              const boxes = spans.map(([x0, x1]) => measureSpanBox(isBg, sw, x0, x1, sh));

              // Shared sheet-wide scale keeps crouch/anticipation/land truly proportional!
              const maxCropH = Math.max(1, ...boxes.map((b) => (b.empty ? 0 : b.cropH)));
              const sharedScale = targetMaxH / maxCropH;

              const frames = boxes.map((box) =>
                renderBoxToCanvas(tmp!, box, sharedScale, smoothScale),
              );
              resolve(frames);
            } catch {
              resolve(null);
            } finally {
              if (tmp) {
                tmp.width = 0;
                tmp.height = 0;
              }
            }
          },
          () => resolve(null),
          2,
        );
        if (!started) resolve(null);
      }),
  );
}

function createFiveFrameSheetLoader(url: string) {
  let cached: SlicedSpriteSheet | null = null;
  let promise: Promise<SlicedSpriteSheet | null> | null = null;

  const getLoaded = (): SlicedSpriteSheet | null => cached;

  const preload = (): Promise<SlicedSpriteSheet | null> => {
    if (cached) return Promise.resolve(cached);
    if (promise) return promise;

    promise = enqueueDecode(
      () =>
        new Promise<SlicedSpriteSheet | null>((resolve) => {
          const started = loadImageSafely(
            url,
            (img) => {
              let tmp: HTMLCanvasElement | null = null;
              try {
                const w = img.naturalWidth;
                const h = img.naturalHeight;
                const scale = Math.min(1, 960 / Math.max(1, w));
                const sw = Math.max(1, Math.round(w * scale));
                const sh = Math.max(1, Math.round(h * scale));

                tmp = document.createElement('canvas');
                tmp.width = sw;
                tmp.height = sh;
                const tctx = tmp.getContext('2d', { willReadFrequently: true });
                if (!tctx) {
                  promise = null;
                  resolve(null);
                  return;
                }
                tctx.drawImage(img, 0, 0, sw, sh);

                const isBg = removeBackgroundFloodFill(tctx, sw, sh);
                const finalSpans = findHorizontalSpans(isBg, sw, sh, 5, 8, 12);

                const frames = {} as Record<AnimatedPose, HTMLCanvasElement>;
                POSE_ORDER.forEach((pose, idx) => {
                  const [x0, x1] = finalSpans[idx];
                  const box = measureSpanBox(isBg, sw, x0, x1, sh);
                  const targetH = (pose === 'jump' ? 37 : 34) * SPRITE_SCALE;
                  const frameScale = targetH / Math.max(1, box.cropH);
                  frames[pose] = renderBoxToCanvas(tmp!, box, frameScale, true);
                });

                cached = { ready: true, frames };
                resolve(cached);
              } catch {
                promise = null;
                resolve(null);
              } finally {
                if (tmp) {
                  tmp.width = 0;
                  tmp.height = 0;
                }
              }
            },
            () => {
              promise = null;
              resolve(null);
            },
            2,
          );
          if (!started) {
            promise = null;
            resolve(null);
          }
        }),
    );

    return promise;
  };

  return { getLoaded, preload };
}

// Legacy 5-frame loaders (Natalia active, Hero fallback)
const nataliLoader = createFiveFrameSheetLoader(NATALI_SHEET_URL);
const heroLoader = createFiveFrameSheetLoader(HERO_SHEET_URL);

export const getLoadedNataliSheet = nataliLoader.getLoaded;
export const preloadNataliSpriteSheet = nataliLoader.preload;

export const getLoadedHeroSheet = heroLoader.getLoaded;
export const preloadHeroSpriteSheet = heroLoader.preload;

// Full 4-sheet (18-frame) animated sprite loaders for BOTH Juan and Natalia!
// Semantic celebrate order normalized across both characters:
//   [0] joyful hop, [1] presenting heart, [2] holding heart w/ sparkles, [3] waving smile
function createFullCharacterLoader(urls: {
  run: string;
  jump: string;
  states: string;
  celebrate: string;
  celebrateRemap: [number, number, number, number];
}) {
  let cached: FullCharacterSpriteSet | null = null;
  let promise: Promise<FullCharacterSpriteSet | null> | null = null;

  const getLoaded = (): FullCharacterSpriteSet | null => cached;

  const preload = (): Promise<FullCharacterSpriteSet | null> => {
    if (cached) return Promise.resolve(cached);
    if (promise) return promise;

    promise = (async () => {
      const run = await loadHorizontalSheet(urls.run, 6, 34 * SPRITE_SCALE, 960, 6, true);
      const jump = await loadHorizontalSheet(urls.jump, 4, 37 * SPRITE_SCALE, 960, 6, true);
      const states = await loadHorizontalSheet(urls.states, 4, 34 * SPRITE_SCALE, 960, 6, true);
      const rawCelebrate = await loadHorizontalSheet(
        urls.celebrate,
        4,
        37 * SPRITE_SCALE,
        960,
        6,
        true,
      );
      if (!run || !jump || !states || !rawCelebrate) {
        promise = null;
        return null;
      }
      const celebrate = urls.celebrateRemap.map((i) => rawCelebrate[i] ?? rawCelebrate[0]);
      cached = {
        ready: true,
        run,
        jump,
        states,
        celebrate,
      };
      return cached;
    })();

    return promise;
  };

  return { getLoaded, preload };
}

const juanFullLoader = createFullCharacterLoader({
  run: JUAN_RUN_URL,
  jump: JUAN_JUMP_URL,
  states: JUAN_STATES_URL,
  celebrate: JUAN_CELEBRATE_URL,
  // Juan sheet order: [0] hop, [1] present heart, [2] hold heart, [3] wave
  celebrateRemap: [0, 1, 2, 3],
});

const nataliaFullLoader = createFullCharacterLoader({
  run: NATALIA_RUN_URL,
  jump: NATALIA_JUMP_URL,
  states: NATALIA_STATES_URL,
  celebrate: NATALIA_CELEBRATE_URL,
  // Natalia sheet order: [0] wave, [1] hop, [2] present heart, [3] hold heart
  celebrateRemap: [1, 2, 3, 0],
});

export const getLoadedJuanFullSet = juanFullLoader.getLoaded;
export const preloadJuanFullSheets = juanFullLoader.preload;

export const getLoadedNataliaFullSet = nataliaFullLoader.getLoaded;
export const preloadNataliaFullSheets = nataliaFullLoader.preload;
