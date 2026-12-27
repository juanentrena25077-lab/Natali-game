import { isMobileViewport, loadImageSafely } from './assetUrl';
import { INTERNAL_H, INTERNAL_W, LevelTheme } from './types';

function createOffscreen(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

function fillPixelEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  topHalfOnly = false,
) {
  ctx.fillStyle = color;
  const rxi = Math.floor(rx);
  const ryi = Math.floor(ry);
  const endY = topHalfOnly ? 0 : ryi;
  for (let dy = -ryi; dy <= endY; dy++) {
    const t = 1 - (dy * dy) / Math.max(1, ryi * ryi);
    if (t < 0) continue;
    const hw = Math.floor(Math.sqrt(t) * rxi);
    ctx.fillRect(Math.floor(cx - hw), Math.floor(cy + dy), hw * 2, 1);
  }
}

function drawPixelCloud(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1) {
  const s = scale;
  // Soft pink underside puffs
  fillPixelEllipse(ctx, x + 15 * s, y + 6 * s, 15 * s, 4 * s, '#e5a4a9');
  // Main warm cream fluffy puffs
  fillPixelEllipse(ctx, x + 7 * s, y + 5 * s, 8 * s, 4 * s, '#fde7c3');
  fillPixelEllipse(ctx, x + 15 * s, y + 3 * s, 9 * s, 5 * s, '#fde7c3');
  fillPixelEllipse(ctx, x + 23 * s, y + 5 * s, 7 * s, 3.5 * s, '#fde7c3');
  // Sunlit top rim
  fillPixelEllipse(ctx, x + 13 * s, y + 1.5 * s, 6 * s, 2.5 * s, '#fff7e8');
  fillPixelEllipse(ctx, x + 7 * s, y + 3.5 * s, 4 * s, 1.8 * s, '#fff7e8');
  fillPixelEllipse(ctx, x + 22 * s, y + 3.5 * s, 4 * s, 1.6 * s, '#fff7e8');
}

function drawStarSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, alpha: number) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  ctx.fillStyle = '#fff8c8';
  ctx.fillRect(cx, cy - size, 1, size * 2 + 1);
  ctx.fillRect(cx - size, cy, size * 2 + 1, 1);
  ctx.fillStyle = '#ffd95e';
  ctx.fillRect(cx, cy, 1, 1);
  ctx.restore();
}

function drawMiniJacaranda(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  // Trunk
  px(ctx, x - 2, y - r, 4, r + 4, '#5a3d3f');
  px(ctx, x - 1, y - r, 1, r + 2, '#7d5654');
  const cy = y - r * 1.4;
  // Shadow canopy cluster
  fillPixelEllipse(ctx, x, cy + 2, r * 0.95, r * 0.65, '#64378c');
  fillPixelEllipse(ctx, x - r * 0.55, cy + 3, r * 0.52, r * 0.42, '#64378c');
  fillPixelEllipse(ctx, x + r * 0.55, cy + 2, r * 0.48, r * 0.4, '#64378c');
  // Mid blossom puffs
  fillPixelEllipse(ctx, x - r * 0.42, cy, r * 0.58, r * 0.45, '#9d68cf');
  fillPixelEllipse(ctx, x + r * 0.36, cy - 1, r * 0.55, r * 0.42, '#9d68cf');
  fillPixelEllipse(ctx, x, cy - r * 0.35, r * 0.6, r * 0.46, '#a875db');
  // Highlight lilac tops
  fillPixelEllipse(ctx, x - r * 0.25, cy - r * 0.45, r * 0.38, r * 0.28, '#cca0ef');
  fillPixelEllipse(ctx, x + r * 0.28, cy - r * 0.22, r * 0.28, r * 0.2, '#dcb8ff');
}

function drawMiniTreeGreen(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  px(ctx, x - 2, y - r, 4, r + 4, '#5c4138');
  const cy = y - r * 1.38;
  fillPixelEllipse(ctx, x, cy + 2, r * 0.92, r * 0.64, '#466f4b');
  fillPixelEllipse(ctx, x - r * 0.48, cy + 2, r * 0.48, r * 0.4, '#466f4b');
  fillPixelEllipse(ctx, x + r * 0.48, cy + 2, r * 0.45, r * 0.38, '#466f4b');
  fillPixelEllipse(ctx, x - r * 0.28, cy - 2, r * 0.55, r * 0.45, '#689960');
  fillPixelEllipse(ctx, x + r * 0.28, cy - 1, r * 0.5, r * 0.4, '#689960');
  fillPixelEllipse(ctx, x - r * 0.16, cy - r * 0.38, r * 0.4, r * 0.28, '#8ebc75');
}

const THEME_BG_URLS: Record<LevelTheme, string> = {
  sunset: './assets/aistudio/Gemini_Generated_Image__16__5f94708d.jpeg',
  golden: './assets/aistudio/Gemini_Generated_Image__17__4b6e1d30.jpeg',
  twilight: './assets/aistudio/Gemini_Generated_Image__18__134a6a41.jpeg',
  caminito: './assets/aistudio/Gemini_Generated_Image__19__2f5185a2.jpeg',
  morning: './assets/aistudio/Gemini_Generated_Image__20__bb24419d.jpeg',
  river: './assets/aistudio/Gemini_Generated_Image__21__38e3c863.jpeg',
  monumental: './assets/aistudio/Gemini_Generated_Image__23__092a6b51.jpeg',
  finale: './assets/aistudio/Gemini_Generated_Image__22__3dcb4ba8.jpeg',
};

const THEME_HORIZON_OFFSET: Record<LevelTheme, number> = {
  sunset: -39,
  golden: -38,
  twilight: -38,
  caminito: -38,
  morning: -39,
  river: -38,
  monumental: -39,
  finale: -39,
};

function downscaleCrispBackground(img: HTMLImageElement, targetW: number, targetH: number): HTMLCanvasElement {
  let src: HTMLImageElement | HTMLCanvasElement = img;
  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;

  // Multi-step halving mipmap preserves sharp pixel-art edges without shimmer or blur
  while (w * 0.5 > targetW && h * 0.5 > targetH) {
    const nw = Math.max(targetW, Math.round(w * 0.5));
    const nh = Math.max(targetH, Math.round(h * 0.5));
    const step = createOffscreen(nw, nh);
    const sctx = step.getContext('2d');
    if (!sctx) break;
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(src, 0, 0, w, h, 0, 0, nw, nh);
    if (src instanceof HTMLCanvasElement) {
      src.width = 0;
      src.height = 0;
    }
    src = step;
    w = nw;
    h = nh;
  }

  const out = createOffscreen(targetW, targetH);
  const octx = out.getContext('2d')!;
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(src, 0, 0, w, h, 0, 0, targetW, targetH);
  if (src instanceof HTMLCanvasElement) {
    src.width = 0;
    src.height = 0;
  }
  return out;
}

export class BuenosAiresBackground {
  private farLayer: HTMLCanvasElement;
  private midLayer: HTMLCanvasElement;
  private skyCanvas: HTMLCanvasElement;
  private scrimCanvas: HTMLCanvasElement;
  private readonly farW = 640;
  private readonly midW = 640;
  private imageCache = new Map<LevelTheme, HTMLCanvasElement>();
  private loadingThemes = new Set<LevelTheme>();
  private preloadQueue: LevelTheme[] = [];
  private preloadScheduled = false;

  private stars = [
    { x: 38, y: 24, s: 1, p: 0.4 },
    { x: 112, y: 18, s: 2, p: 1.7 },
    { x: 188, y: 40, s: 1, p: 2.9 },
    { x: 242, y: 16, s: 1, p: 4.1 },
    { x: 318, y: 31, s: 2, p: 0.8 },
    { x: 392, y: 22, s: 1, p: 3.4 },
    { x: 446, y: 44, s: 1, p: 5.2 },
    { x: 84, y: 54, s: 1, p: 2.1 },
  ];

  private sparkles = [
    { x: 56, y: 48, p: 0.2, sp: 10 },
    { x: 138, y: 66, p: 1.1, sp: 13 },
    { x: 224, y: 38, p: 2.3, sp: 9 },
    { x: 312, y: 58, p: 3.0, sp: 12 },
    { x: 388, y: 44, p: 4.2, sp: 11 },
    { x: 442, y: 68, p: 5.1, sp: 14 },
  ];

  private currentTheme: LevelTheme = 'sunset';

  constructor(theme: LevelTheme = 'sunset') {
    this.skyCanvas = createOffscreen(INTERNAL_W, INTERNAL_H);
    this.scrimCanvas = createOffscreen(INTERNAL_W, 48);
    this.farLayer = createOffscreen(this.farW, INTERNAL_H);
    this.midLayer = createOffscreen(this.midW, INTERNAL_H);

    // Pre-bake subtle top HUD readability scrim once instead of creating a gradient every frame
    const scCtx = this.scrimCanvas.getContext('2d')!;
    const scrim = scCtx.createLinearGradient(0, 0, 0, 48);
    scrim.addColorStop(0, 'rgba(24, 17, 34, 0.34)');
    scrim.addColorStop(1, 'rgba(24, 17, 34, 0)');
    scCtx.fillStyle = scrim;
    scCtx.fillRect(0, 0, INTERNAL_W, 48);

    this.currentTheme = theme;
    this.bakeSky(theme);
    this.bakeFarSkyline();
    this.bakeMidLayer();
    // Load only the active level immediately; on desktop lazily warm others one-by-one.
    // On mobile phones skip eager downloads of unused 2.5MB backgrounds to protect RAM/data.
    this.preloadQueue = isMobileViewport()
      ? []
      : (Object.keys(THEME_BG_URLS) as LevelTheme[]).filter((t) => t !== theme);
    this.ensureThemeLoaded(theme, () => this.scheduleNextPreload());
  }

  private scheduleNextPreload(): void {
    if (this.preloadScheduled || this.preloadQueue.length === 0 || typeof window === 'undefined') {
      return;
    }
    this.preloadScheduled = true;
    const run = () => {
      this.preloadScheduled = false;
      const next = this.preloadQueue.shift();
      if (!next) return;
      if (this.imageCache.has(next)) {
        this.scheduleNextPreload();
      } else {
        this.ensureThemeLoaded(next, () => this.scheduleNextPreload());
      }
    };
    window.setTimeout(run, 600);
  }

  private ensureThemeLoaded(theme: LevelTheme, onDone?: () => void): void {
    if (typeof Image === 'undefined') return;
    if (this.imageCache.has(theme)) {
      onDone?.();
      return;
    }
    if (this.loadingThemes.has(theme)) return;
    this.loadingThemes.add(theme);
    const started = loadImageSafely(
      THEME_BG_URLS[theme],
      (img) => {
        this.loadingThemes.delete(theme);
        try {
          this.imageCache.set(theme, downscaleCrispBackground(img, 960, 540));
        } catch {
          // Keep procedural sky fallback cleanly on memory error
        }
        onDone?.();
      },
      () => {
        this.loadingThemes.delete(theme);
        onDone?.();
      },
      2,
    );
    if (!started) {
      this.loadingThemes.delete(theme);
      onDone?.();
    }
  }

  public setTheme(theme: LevelTheme): void {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    this.bakeSky(theme);
    this.ensureThemeLoaded(theme);
  }

  private bakeSky(theme: LevelTheme) {
    const ctx = this.skyCanvas.getContext('2d')!;
    const palettes: Record<LevelTheme, { bands: Array<[number, number, string]>; cloud: string; rim: string }> = {
      sunset: {
        bands: [
          [0, 32, '#8b77b6'],
          [32, 26, '#9c80bc'],
          [58, 22, '#b389b8'],
          [80, 22, '#cc95b1'],
          [102, 24, '#e2a6a6'],
          [126, 26, '#f2bc9e'],
          [152, 120, '#f9d0a0'],
        ],
        cloud: '#fde6c2',
        rim: '#fff2d8',
      },
      golden: {
        bands: [
          [0, 32, '#6a7db0'],
          [32, 26, '#878ab0'],
          [58, 22, '#b59496'],
          [80, 22, '#d6a488'],
          [102, 24, '#ebbc82'],
          [126, 26, '#f7d28b'],
          [152, 120, '#ffe4a6'],
        ],
        cloud: '#fff0c9',
        rim: '#fff9e6',
      },
      twilight: {
        bands: [
          [0, 32, '#433b70'],
          [32, 26, '#564785'],
          [58, 22, '#6f5496'],
          [80, 22, '#8f65a6'],
          [102, 24, '#b37ab0'],
          [126, 26, '#d697b5'],
          [152, 120, '#ebbbb9'],
        ],
        cloud: '#e6c2dc',
        rim: '#f7e1ef',
      },
      caminito: {
        bands: [
          [0, 32, '#3a6ea5'],
          [32, 26, '#5c8ec2'],
          [58, 22, '#8fb2d4'],
          [80, 22, '#d9b193'],
          [102, 24, '#f0a67f'],
          [126, 26, '#f7c583'],
          [152, 120, '#fce09b'],
        ],
        cloud: '#fff1cc',
        rim: '#fffaf0',
      },
      morning: {
        bands: [
          [0, 32, '#5a94c9'],
          [32, 26, '#76aed9'],
          [58, 22, '#96c4e6'],
          [80, 22, '#b8d7ed'],
          [102, 24, '#d9e3eb'],
          [126, 26, '#f2e0d0'],
          [152, 120, '#fae8d4'],
        ],
        cloud: '#fffaf2',
        rim: '#ffffff',
      },
      river: {
        bands: [
          [0, 32, '#2d577d'],
          [32, 26, '#3f7299'],
          [58, 22, '#5a8eb0'],
          [80, 22, '#7ba8bd'],
          [102, 24, '#a6bfbd'],
          [126, 26, '#d9c5a8'],
          [152, 120, '#f2d9b6'],
        ],
        cloud: '#e3f0f5',
        rim: '#f5fbff',
      },
      monumental: {
        bands: [
          [0, 32, '#7d6e9c'],
          [32, 26, '#a67b96'],
          [58, 22, '#c98991'],
          [80, 22, '#e39e8c'],
          [102, 24, '#f0b88f'],
          [126, 26, '#f7cf9c'],
          [152, 120, '#fce0b0'],
        ],
        cloud: '#ffead8',
        rim: '#fff8f0',
      },
      finale: {
        bands: [
          [0, 32, '#634d8a'],
          [32, 26, '#875c96'],
          [58, 22, '#b56e9c'],
          [80, 22, '#d9849e'],
          [102, 24, '#f0a299'],
          [126, 26, '#fac398'],
          [152, 120, '#ffe0b0'],
        ],
        cloud: '#ffe6d4',
        rim: '#fff5eb',
      },
    };
    const pal = palettes[theme];
    const bands = pal.bands;
    bands.forEach(([y, h, c], idx) => {
      px(ctx, 0, y, INTERNAL_W, h, c);
      if (idx > 0) {
        ctx.fillStyle = bands[idx - 1][2];
        for (let x = 0; x < INTERNAL_W; x += 4) {
          ctx.fillRect(x + (idx % 2) * 2, y, 2, 1);
          ctx.fillRect(x + ((idx + 1) % 2) * 2, y + 2, 1, 1);
        }
      }
    });

    // Rounded warm horizon clouds
    for (let x = -12; x < INTERNAL_W + 60; x += 58) {
      const h = 14 + Math.sin(x * 0.09) * 8;
      fillPixelEllipse(ctx, x + 28, 152, 38, 28 + h * 0.5, pal.cloud);
      fillPixelEllipse(ctx, x + 28, 146 - h * 0.3, 24, 14, pal.rim);
    }
    px(ctx, 0, 156, INTERNAL_W, 120, bands[bands.length - 1][2]);
  }

  private bakeFarSkyline() {
    const ctx = this.farLayer.getContext('2d')!;
    const baseY = 212;

    const towers = [
      [10, 128, 26],
      [34, 146, 22],
      [52, 136, 18],
      [86, 118, 20],
      [112, 138, 24],
      [152, 142, 22],
      [212, 126, 18],
      [272, 134, 24],
      [304, 148, 20],
      [342, 132, 22],
      [388, 122, 18],
      [414, 140, 26],
      [476, 116, 24],
      [548, 108, 18],
      [570, 114, 16],
      [602, 132, 28],
    ];
    towers.forEach(([x, top, w]) => {
      px(ctx, x, top, w, baseY - top, '#cb9ab0');
      px(ctx, x, top, 2, baseY - top, '#ddb0bd');
      for (let wy = top + 6; wy < baseY - 12; wy += 6) {
        for (let wx = x + 4; wx < x + w - 4; wx += 5) {
          if ((wx + wy) % 3 !== 0) {
            px(ctx, wx, wy, 2, 2, '#f4d3b0');
          }
        }
      }
    });

    // === CONGRESO NACIONAL (smooth rounded oxidized green dome!) ===
    const congX = 248;
    px(ctx, congX - 36, 142, 72, 68, '#b99ca8');
    px(ctx, congX - 24, 128, 48, 20, '#d2b6bd');
    px(ctx, congX - 26, 126, 52, 4, '#a68794');
    for (let cx = congX - 28; cx <= congX + 26; cx += 6) {
      px(ctx, cx, 146, 3, 28, '#e3cbca');
    }
    // Smooth classical green copper dome (top hemisphere sitting flush on drum)
    fillPixelEllipse(ctx, congX, 126, 16, 28, '#6f9d8c', true);
    fillPixelEllipse(ctx, congX + 3, 126, 9, 25, '#88b3a2', true);
    px(ctx, congX - 16, 124, 32, 4, '#629180');
    px(ctx, congX - 3, 90, 6, 9, '#7ab09c');
    px(ctx, congX - 1, 78, 2, 13, '#5a8275');
    // Ribs
    px(ctx, congX - 6, 104, 1, 22, '#4e7568');
    px(ctx, congX + 5, 104, 1, 22, '#9ac4b4');

    // === PUENTE DE LA MUJER (Puerto Madero!) ===
    const brX = 485;
    px(ctx, brX - 28, 166, 98, 34, '#cc9fb8');
    px(ctx, brX - 28, 166, 98, 2, '#f5d2be');
    px(ctx, brX - 24, 158, 76, 4, '#f4ebe3');
    px(ctx, brX - 24, 162, 76, 2, '#a38d9f');
    ctx.strokeStyle = '#fff5ea';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(brX + 6, 160);
    ctx.lineTo(brX + 34, 116);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,244,230,0.72)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(brX + 34 - i * 3, 118 + i * 5);
      ctx.lineTo(brX - 14 + i * 7, 158);
      ctx.stroke();
    }

    // === OBELISCO DE BUENOS AIRES ===
    const obX = 182;
    const obBase = 194;
    for (let i = 0; i < 126; i++) {
      const t = i / 126;
      const halfW = Math.round(13 - t * 6);
      const y = obBase - i;
      px(ctx, obX - halfW, y, halfW, 1, '#c8adb2');
      px(ctx, obX, y, halfW, 1, '#f3dfd4');
      px(ctx, obX - halfW, y, 1, 1, '#7a5c6c');
      px(ctx, obX + halfW - 1, y, 1, 1, '#7a5c6c');
    }
    for (let i = 0; i < 14; i++) {
      const hw = Math.max(0, 7 - Math.floor(i * 0.5));
      const y = obBase - 126 - i;
      px(ctx, obX - hw, y, hw, 1, '#d3b5ba');
      px(ctx, obX, y, hw, 1, '#fff0e2');
    }
    px(ctx, obX - 3, obBase - 120, 2, 3, '#574254');
    px(ctx, obX + 1, obBase - 120, 2, 3, '#574254');
    for (let y = obBase - 14; y > obBase - 118; y -= 18) {
      px(ctx, obX - 9, y, 18, 1, 'rgba(110,82,95,0.28)');
    }
    px(ctx, obX - 24, obBase - 2, 48, 8, '#9e8896');
    for (let fx = obX - 22; fx <= obX + 22; fx += 4) {
      px(ctx, fx, obBase - 7, 1, 9, '#4c3a4f');
    }
    [obX - 32, obX + 28].forEach((fx) => {
      px(ctx, fx, obBase - 22, 1, 24, '#5e4b5b');
      px(ctx, fx + 1, obBase - 22, 11, 2, '#78b8e8');
      px(ctx, fx + 1, obBase - 20, 11, 2, '#ffffff');
      px(ctx, fx + 1, obBase - 18, 11, 2, '#78b8e8');
      px(ctx, fx + 5, obBase - 20, 2, 2, '#ffd44d');
    });

    // Historic Clock Tower
    const twX = 336;
    px(ctx, twX - 11, 114, 22, 92, '#d5b9b4');
    px(ctx, twX - 11, 114, 8, 92, '#b999a3');
    px(ctx, twX - 8, 102, 16, 12, '#cbb0b0');
    fillPixelEllipse(ctx, twX, 102, 6, 9, '#dfcabd', true);
    px(ctx, twX - 1, 82, 2, 12, '#a38995');
    px(ctx, twX - 4, 122, 8, 8, '#fff4dc');
    px(ctx, twX - 3, 123, 6, 6, '#e2c5a6');
    px(ctx, twX, 124, 1, 3, '#4c3a4f');
  }

  private bakeMidLayer() {
    const ctx = this.midLayer.getContext('2d')!;
    const baseY = 212;

    const drawPortenoBuilding = (
      x: number,
      w: number,
      h: number,
      wallColor: string,
      shadeColor: string,
      hasDome: boolean,
      awning?: string,
    ) => {
      const top = baseY - h;
      px(ctx, x - 1, top - 12, w + 2, 12, '#515a6e');
      px(ctx, x + 2, top - 14, w - 4, 3, '#6c778f');
      px(ctx, x - 2, top - 2, w + 4, 4, '#f0ddc8');
      px(ctx, x, top, w, h, wallColor);
      px(ctx, x, top, 8, h, shadeColor);
      px(ctx, x, top, 1, h, '#48394c');
      px(ctx, x + w - 1, top, 1, h, '#48394c');

      for (let wy = top + 9; wy < baseY - 22; wy += 16) {
        for (let wx = x + 6; wx < x + w - 10; wx += 13) {
          const lit = (wx * 7 + wy * 3) % 5 !== 0;
          px(ctx, wx - 1, wy - 1, 8, 12, '#5c4a55');
          px(ctx, wx, wy, 6, 10, lit ? '#ffda78' : '#7a758c');
          if (lit) px(ctx, wx + 1, wy + 1, 2, 4, '#fff4cc');
          px(ctx, wx - 2, wy + 9, 10, 2, '#433849');
          px(ctx, wx - 1, wy + 7, 8, 1, '#584b5c');
        }
      }

      px(ctx, x + Math.floor(w * 0.5) - 6, baseY - 18, 12, 18, '#5f463e');
      if (awning) {
        px(ctx, x + 4, baseY - 20, w - 8, 4, awning);
      }

      if (hasDome) {
        const dx = x + Math.floor(w * 0.5);
        fillPixelEllipse(ctx, dx, top - 12, 14, 24, '#4c576b', true);
        fillPixelEllipse(ctx, dx + 3, top - 12, 8, 20, '#66758f', true);
        px(ctx, dx - 14, top - 13, 28, 3, '#3c4557');
        px(ctx, dx - 1, top - 44, 2, 10, '#3f4959');
      }
    };

    drawPortenoBuilding(8, 66, 76, '#e2c9b3', '#caa996', true, '#4b7a5d');
    drawPortenoBuilding(102, 54, 62, '#d9bca9', '#bf9c8e', false, '#9c4b4b');
    drawPortenoBuilding(278, 72, 82, '#e6cdb6', '#caa995', true, '#496f57');
    drawPortenoBuilding(368, 56, 66, '#d8b4a0', '#be9789', false);
    drawPortenoBuilding(448, 60, 70, '#dfbfa9', '#c49d8d', false, '#566d91');
    drawPortenoBuilding(550, 72, 74, '#e5cab2', '#c7a492', true);

    drawMiniTreeGreen(ctx, 84, baseY - 4, 17);
    drawMiniJacaranda(ctx, 174, baseY - 2, 19);
    drawMiniTreeGreen(ctx, 210, baseY - 2, 15);
    drawMiniJacaranda(ctx, 256, baseY - 2, 15);
    drawMiniTreeGreen(ctx, 356, baseY - 4, 16);
    drawMiniJacaranda(ctx, 432, baseY - 2, 18);
    drawMiniJacaranda(ctx, 526, baseY - 2, 17);
    drawMiniTreeGreen(ctx, 628, baseY - 4, 15);

    px(ctx, 0, baseY - 6, this.midW, 8, '#b8a096');
    px(ctx, 0, baseY - 8, this.midW, 2, '#e5d0bd');
    for (let x = 2; x < this.midW; x += 6) {
      px(ctx, x, baseY - 5, 2, 5, '#8c726c');
    }
  }

  public render(ctx: CanvasRenderingContext2D, camX: number, time: number, maxCamX = 4256): void {
    const bgImg = this.imageCache.get(this.currentTheme);
    if (bgImg) {
      // Smooth camera-driven panoramic parallax pan keeping native 16:9 crispness and zero seams
      const drawW = 524;
      const drawH = Math.round((drawW * 9) / 16); // 295
      const panRange = drawW - INTERNAL_W; // 44px gentle panoramic travel across the whole level
      const progress = Math.max(0, Math.min(1, camX / Math.max(1, maxCamX)));
      const drawX = -Math.round(progress * panRange);
      const drawY = THEME_HORIZON_OFFSET[this.currentTheme] ?? -39;

      ctx.save();
      ctx.fillStyle = '#2b2130';
      ctx.fillRect(0, 0, INTERNAL_W, INTERNAL_H);
      // Already pre-downscaled with high quality mipmap; standard blit keeps mobile 60fps silky!
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(bgImg, 0, 0, bgImg.width, bgImg.height, drawX, drawY, drawW, drawH);

      // Blit pre-baked top HUD readability scrim
      ctx.drawImage(this.scrimCanvas, 0, 0);

      // Subtle living sky details matched to each Buenos Aires neighborhood
      if (this.currentTheme === 'twilight' || this.currentTheme === 'finale') {
        this.stars.forEach((s) => {
          const alpha = 0.35 + 0.55 * Math.sin(time * 2.4 + s.p);
          drawStarSparkle(ctx, s.x, s.y, s.s, alpha);
        });
      }
      if (this.currentTheme === 'finale') {
        this.sparkles.forEach((h) => {
          const hx = (h.x + Math.sin(time * 0.9 + h.p) * 10 + INTERNAL_W) % INTERNAL_W;
          const hy = 96 - ((time * h.sp + h.p * 18) % 88);
          ctx.globalAlpha = 0.55 + 0.3 * Math.sin(time * 3 + h.p);
          ctx.fillStyle = '#ff7fa9';
          ctx.fillRect(Math.floor(hx), Math.floor(hy), 2, 2);
          ctx.fillRect(Math.floor(hx + 2), Math.floor(hy), 2, 2);
          ctx.fillRect(Math.floor(hx + 1), Math.floor(hy + 1), 2, 2);
        });
        ctx.globalAlpha = 1;
      } else if (this.currentTheme === 'monumental') {
        // Gentle celebratory River Plate red-and-white confetti sparkles over El Monumental!
        this.sparkles.forEach((sp, i) => {
          const sx = (sp.x + Math.sin(time * 1.1 + sp.p) * 16 + INTERNAL_W) % INTERNAL_W;
          const sy = ((time * sp.sp + sp.p * 26) % 106) + 14;
          ctx.globalAlpha = 0.45 + 0.45 * Math.sin(time * 3.5 + sp.p);
          ctx.fillStyle = i % 2 === 0 ? '#e32636' : '#fff8ee';
          ctx.fillRect(Math.floor(sx), Math.floor(sy), 2, 2);
        });
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      return;
    }

    // Fallback procedural 3-layer parallax while image finishes decoding
    ctx.drawImage(this.skyCanvas, 0, 0);

    // Twinkling golden stars
    this.stars.forEach((s) => {
      const alpha = 0.45 + 0.55 * Math.sin(time * 2.4 + s.p);
      drawStarSparkle(ctx, s.x, s.y, s.s, alpha);
    });

    // Slowly drifting pixel clouds
    const cloudScroll = (camX * 0.08 + time * 5.5) % (INTERNAL_W + 120);
    const cloudDefs = [
      { x: 54, y: 26, s: 1.0 },
      { x: 196, y: 44, s: 0.78 },
      { x: 344, y: 22, s: 1.15 },
      { x: 486, y: 50, s: 0.85 },
    ];
    cloudDefs.forEach((c) => {
      let cx = (c.x - cloudScroll) % (INTERNAL_W + 120);
      if (cx < -60) cx += INTERNAL_W + 120;
      drawPixelCloud(ctx, cx, c.y, c.s);
    });

    // Layer 1: Far Buenos Aires skyline (Obelisco, Congreso, Puente de la Mujer)
    const farOffset = -(((camX * 0.16) % this.farW) + this.farW) % this.farW;
    ctx.drawImage(this.farLayer, Math.floor(farOffset), 0);
    if (farOffset + this.farW < INTERNAL_W) {
      ctx.drawImage(this.farLayer, Math.floor(farOffset + this.farW), 0);
    }

    // Layer 2: Mid porteño buildings + jacarandás
    const midOffset = -(((camX * 0.36) % this.midW) + this.midW) % this.midW;
    ctx.drawImage(this.midLayer, Math.floor(midOffset), 0);
    if (midOffset + this.midW < INTERNAL_W) {
      ctx.drawImage(this.midLayer, Math.floor(midOffset + this.midW), 0);
    }

    // Tiny nostalgic Buenos Aires colectivo passing slowly along distant avenue
    const busPeriod = INTERNAL_W + 160;
    const busX = busPeriod - (((time * 18 + camX * 0.32) % busPeriod) + 60);
    const busY = 198;
    px(ctx, busX, busY, 26, 9, '#f0e2c6');
    px(ctx, busX, busY + 5, 26, 2, '#5a8f64');
    px(ctx, busX, busY + 7, 26, 2, '#b84b44');
    px(ctx, busX + 2, busY + 1, 5, 3, '#7294a8');
    px(ctx, busX + 9, busY + 1, 4, 3, '#7294a8');
    px(ctx, busX + 15, busY + 1, 4, 3, '#7294a8');
    px(ctx, busX + 21, busY + 1, 3, 3, '#7294a8');
    px(ctx, busX + 4, busY + 8, 4, 3, '#2b2130');
    px(ctx, busX + 18, busY + 8, 4, 3, '#2b2130');
  }
}
