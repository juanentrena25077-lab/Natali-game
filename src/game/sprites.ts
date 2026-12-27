import { CollectibleKind, Enemy, PALETTE, PlayerAnimState, PropEntity, TILE, TileKind } from './types';
import { drawAnimatedBeardedPlayer } from './playerSprite';
import { drawAnimatedEnemy } from './enemySprites';
import {
  getLoadedHeroSheet,
  getLoadedJuanFullSet,
  getLoadedNataliaFullSet,
  getLoadedNataliSheet,
  SPRITE_SCALE,
} from './spriteSheet';

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

function outlinedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  outline: string = PALETTE.ink,
) {
  px(ctx, x, y, w, h, outline);
  px(ctx, x + 1, y + 1, Math.max(0, w - 2), Math.max(0, h - 2), fill);
}

// ============================================================================
// TILES (16x16 porteño pixel art tiles)
// ============================================================================
export function drawTile(
  ctx: CanvasRenderingContext2D,
  kind: TileKind,
  x: number,
  y: number,
  col: number,
  time: number,
) {
  if (kind === 'empty') return;

  switch (kind) {
    case 'baldosa_top': {
      // Iconic Buenos Aires vanilla sidewalk tile ("baldosa vainilla")
      px(ctx, x, y, TILE, TILE, '#c2ae91');
      px(ctx, x, y, TILE, 12, '#e6d6bc');
      px(ctx, x, y, TILE, 2, '#f5ebd8');
      px(ctx, x, y + 12, TILE, 4, '#a69279');
      // Subtle vainilla recessed grid squares
      px(ctx, x + 2, y + 3, 5, 4, '#d3c1a6');
      px(ctx, x + 9, y + 3, 5, 4, '#d3c1a6');
      px(ctx, x + 2, y + 8, 5, 3, '#d3c1a6');
      px(ctx, x + 9, y + 8, 5, 3, '#d3c1a6');
      px(ctx, x, y, 1, TILE, 'rgba(70,52,44,0.28)');
      px(ctx, x, y + 11, TILE, 1, '#7a6857');
      if (col % 5 === 2) {
        // Storm vent detail
        px(ctx, x + 3, y + 13, 10, 2, '#433849');
        px(ctx, x + 5, y + 13, 1, 2, '#7c7682');
        px(ctx, x + 8, y + 13, 1, 2, '#7c7682');
        px(ctx, x + 11, y + 13, 1, 2, '#7c7682');
      }
      break;
    }

    case 'baldosa_fill': {
      px(ctx, x, y, TILE, TILE, '#8c7668');
      px(ctx, x + 1, y + 1, 6, 6, '#a58e7e');
      px(ctx, x + 8, y + 1, 7, 6, '#9c8575');
      px(ctx, x + 1, y + 8, 10, 7, '#998272');
      px(ctx, x + 12, y + 8, 3, 7, '#a89080');
      px(ctx, x + 2, y + 2, 4, 1, '#bfa998');
      px(ctx, x + 2, y + 9, 6, 1, '#baa291');
      break;
    }

    case 'cobble_top': {
      px(ctx, x, y, TILE, TILE, '#4a4341');
      // Rounded multi-tone cobblestones
      const stones: Array<[number, number, number, number, string]> = [
        [1, 1, 6, 5, '#9d938b'],
        [8, 1, 7, 5, '#867d77'],
        [1, 7, 4, 4, '#8d847d'],
        [6, 7, 5, 4, '#a69b91'],
        [12, 7, 3, 4, '#7d7570'],
        [1, 12, 7, 3, '#7b736f'],
        [9, 12, 6, 3, '#938982'],
      ];
      stones.forEach(([sx, sy, sw, sh, sc]) => {
        px(ctx, x + sx, y + sy, sw, sh, sc);
        px(ctx, x + sx, y + sy, sw - 1, 1, '#beb3a7');
      });
      break;
    }

    case 'cobble_fill': {
      px(ctx, x, y, TILE, TILE, '#524947');
      px(ctx, x + 1, y + 1, 6, 6, '#6e6561');
      px(ctx, x + 8, y + 1, 7, 6, '#635a56');
      px(ctx, x + 2, y + 8, 7, 7, '#6b625d');
      px(ctx, x + 10, y + 8, 5, 7, '#5c5450');
      break;
    }

    case 'asphalt_top':
    case 'asphalt_crosswalk': {
      px(ctx, x, y, TILE, TILE, '#55545e');
      px(ctx, x, y, TILE, 3, '#787784');
      px(ctx, x, y + 14, TILE, 2, '#3d3c46');
      // Subtle speckle
      px(ctx, x + 3, y + 6, 2, 1, '#686773');
      px(ctx, x + 11, y + 9, 2, 1, '#44434e');
      if (kind === 'asphalt_crosswalk') {
        px(ctx, x + 2, y + 2, 12, 8, '#f0cb5e');
        px(ctx, x + 2, y + 2, 12, 2, '#ffe58c');
      } else if (col % 3 === 0) {
        px(ctx, x + 4, y + 6, 8, 2, '#e2be52');
      }
      break;
    }

    case 'underground': {
      px(ctx, x, y, TILE, TILE, '#3d333c');
      px(ctx, x + 1, y + 1, 6, 6, '#5c4b4e');
      px(ctx, x + 9, y + 1, 6, 6, '#514144');
      px(ctx, x + 1, y + 9, 10, 6, '#4c3e42');
      px(ctx, x + 12, y + 9, 3, 6, '#5f4d4f');
      // Drain pipe accents
      if (col % 4 === 0) {
        px(ctx, x + 2, y + 4, 12, 2, '#706875');
        px(ctx, x + 2, y + 10, 12, 2, '#625a68');
      }
      break;
    }

    case 'platform_stone': {
      // Elevated Buenos Aires stone slab with iron truss underneath
      px(ctx, x, y, TILE, 7, PALETTE.ink);
      px(ctx, x, y + 1, TILE, 5, '#e5d4b7');
      px(ctx, x, y + 1, TILE, 2, '#f7ecda');
      px(ctx, x, y + 5, TILE, 2, '#a89278');
      // Dark steel bracket under slab
      px(ctx, x + 2, y + 7, 2, 7, '#433849');
      px(ctx, x + 12, y + 7, 2, 7, '#433849');
      px(ctx, x + 1, y + 10, 14, 2, '#5a4d60');
      break;
    }

    case 'scaffold': {
      // Classic green Buenos Aires obra construction scaffolding
      px(ctx, x, y, TILE, 4, PALETTE.ink);
      px(ctx, x, y + 1, TILE, 2, '#6cc07c');
      px(ctx, x, y + 3, TILE, 1, '#315e3e');
      // Vertical steel legs
      px(ctx, x + 1, y + 4, 2, 12, '#315e3e');
      px(ctx, x + 13, y + 4, 2, 12, '#315e3e');
      px(ctx, x + 2, y + 4, 1, 12, '#59a66b');
      // Diagonal X brace
      ctx.strokeStyle = '#3c734c';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 4);
      ctx.lineTo(x + 14, y + 15);
      ctx.moveTo(x + 14, y + 4);
      ctx.lineTo(x + 2, y + 15);
      ctx.stroke();
      break;
    }

    case 'brick':
    case 'brick_cracked': {
      outlinedRect(ctx, x, y, TILE, TILE, '#ba643f');
      // Top bevel highlight
      px(ctx, x + 1, y + 1, TILE - 2, 2, '#e39162');
      // Mortar lines
      px(ctx, x + 1, y + 5, TILE - 2, 1, '#6e311d');
      px(ctx, x + 1, y + 10, TILE - 2, 1, '#6e311d');
      px(ctx, x + 8, y + 1, 1, 4, '#6e311d');
      px(ctx, x + 4, y + 6, 1, 4, '#6e311d');
      px(ctx, x + 12, y + 6, 1, 4, '#6e311d');
      px(ctx, x + 8, y + 11, 1, 4, '#6e311d');
      if (kind === 'brick_cracked') {
        px(ctx, x + 5, y + 2, 1, 4, '#2b2130');
        px(ctx, x + 6, y + 5, 2, 2, '#2b2130');
        px(ctx, x + 7, y + 7, 1, 4, '#2b2130');
        px(ctx, x + 10, y + 8, 2, 2, '#2b2130');
      }
      break;
    }

    case 'question': {
      const shimmer = Math.sin(time * 6) > 0.2;
      outlinedRect(ctx, x, y, TILE, TILE, shimmer ? '#ffd94e' : '#f4b838');
      px(ctx, x + 1, y + 1, TILE - 2, 2, '#fff5b0');
      px(ctx, x + 1, y + 13, TILE - 2, 2, '#c87118');
      // Corner rivets
      px(ctx, x + 2, y + 2, 1, 1, '#9c4e12');
      px(ctx, x + 13, y + 2, 1, 1, '#9c4e12');
      px(ctx, x + 2, y + 13, 1, 1, '#9c4e12');
      px(ctx, x + 13, y + 13, 1, 1, '#9c4e12');
      // Crisp white `?` glyph with dark drop shadow
      const drawQ = (ox: number, oy: number, c: string) => {
        px(ctx, x + 5 + ox, y + 3 + oy, 6, 2, c);
        px(ctx, x + 9 + ox, y + 5 + oy, 2, 3, c);
        px(ctx, x + 7 + ox, y + 7 + oy, 3, 2, c);
        px(ctx, x + 7 + ox, y + 9 + oy, 2, 1, c);
        px(ctx, x + 7 + ox, y + 11 + oy, 2, 2, c);
      };
      drawQ(1, 1, '#9c4e12');
      drawQ(0, 0, '#fffaf0');
      break;
    }

    case 'used': {
      outlinedRect(ctx, x, y, TILE, TILE, '#9397a3');
      px(ctx, x + 1, y + 1, TILE - 2, 2, '#bcc1cc');
      px(ctx, x + 1, y + 13, TILE - 2, 2, '#646875');
      px(ctx, x + 2, y + 2, 1, 1, '#4b4e59');
      px(ctx, x + 13, y + 2, 1, 1, '#4b4e59');
      px(ctx, x + 2, y + 13, 1, 1, '#4b4e59');
      px(ctx, x + 13, y + 13, 1, 1, '#4b4e59');
      break;
    }
  }
}

// ============================================================================
// PROPS & BUENOS AIRES LANDMARKS
// ============================================================================
export function drawProp(ctx: CanvasRenderingContext2D, prop: PropEntity, time: number) {
  const x = Math.floor(prop.x);
  const y = Math.floor(prop.y);

  switch (prop.kind) {
    case 'farol': {
      // Warm evening amber halo glow
      const g = ctx.createRadialGradient(x, y - 42, 2, x, y - 42, 24);
      g.addColorStop(0, 'rgba(255, 232, 128, 0.62)');
      g.addColorStop(0.5, 'rgba(255, 210, 96, 0.22)');
      g.addColorStop(1, 'rgba(255, 200, 90, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 24, y - 66, 48, 48);
      // Pole & wrought iron base
      px(ctx, x - 3, y - 6, 6, 6, '#2b2130');
      px(ctx, x - 2, y - 40, 4, 34, '#3a3242');
      px(ctx, x - 1, y - 38, 1, 32, '#62566e');
      // Curved bracket arms
      px(ctx, x - 9, y - 38, 18, 2, '#2b2130');
      px(ctx, x - 10, y - 41, 2, 3, '#2b2130');
      px(ctx, x + 8, y - 41, 2, 3, '#2b2130');
      // Bright glowing glass lantern globes
      px(ctx, x - 11, y - 46, 6, 6, '#2b2130');
      px(ctx, x - 10, y - 45, 4, 4, '#ffe57a');
      px(ctx, x - 9, y - 45, 2, 2, '#fff9d1');
      px(ctx, x + 5, y - 46, 6, 6, '#2b2130');
      px(ctx, x + 6, y - 45, 4, 4, '#ffe57a');
      px(ctx, x + 7, y - 45, 2, 2, '#fff9d1');
      px(ctx, x - 3, y - 49, 6, 6, '#2b2130');
      px(ctx, x - 2, y - 48, 4, 4, '#ffeb8c');
      px(ctx, x - 1, y - 48, 2, 2, '#fffbe0');
      break;
    }

    case 'jacaranda':
    case 'jacaranda_small': {
      const s = prop.kind === 'jacaranda' ? 1 : 0.72;
      const th = Math.floor(42 * s);
      // Curved bark trunk + roots
      px(ctx, x - Math.floor(7 * s), y - 3, Math.floor(14 * s), 3, '#4c3234');
      px(ctx, x - Math.floor(4 * s), y - th, Math.floor(8 * s), th, '#5c3f3d');
      px(ctx, x - Math.floor(2 * s), y - th, Math.floor(3 * s), th - 2, '#825a52');
      // Subtle branches
      px(ctx, x - Math.floor(12 * s), y - th - 2, Math.floor(9 * s), 3, '#5c3f3d');
      px(ctx, x + Math.floor(3 * s), y - th - 4, Math.floor(9 * s), 3, '#5c3f3d');
      const sway = Math.round(Math.sin(time * 1.4 + x * 0.05));
      const cy = y - th - Math.floor(14 * s);
      const puff = (ox: number, oy: number, rx: number, ry: number, c: string) => {
        ctx.fillStyle = c;
        const rxi = Math.max(2, Math.floor(rx * s));
        const ryi = Math.max(2, Math.floor(ry * s));
        for (let dy = -ryi; dy <= ryi; dy++) {
          const t = 1 - (dy * dy) / Math.max(1, ryi * ryi);
          const hw = Math.floor(Math.sqrt(Math.max(0, t)) * rxi);
          ctx.fillRect(Math.floor(x + ox * s + sway - hw), Math.floor(cy + oy * s + dy), hw * 2, 1);
        }
      };
      // Deep jacarandá shadow base clusters
      puff(0, 6, 26, 14, '#5a3182');
      puff(-18, 4, 15, 11, '#5a3182');
      puff(18, 3, 15, 11, '#5a3182');
      puff(-8, -8, 17, 13, '#63378e');
      puff(10, -7, 16, 12, '#63378e');
      // Mid vibrant purple blossoms
      puff(-14, 1, 14, 10, '#9b64cf');
      puff(14, 0, 14, 10, '#9b64cf');
      puff(0, -4, 18, 13, '#a46ed9');
      puff(-6, -12, 14, 10, '#ab78e0');
      puff(9, -10, 12, 9, '#a874dc');
      // Sunlit lilac crown highlights
      puff(-10, -10, 10, 6, '#cb9ef0');
      puff(6, -11, 8, 5, '#d5aef7');
      puff(-17, -2, 6, 4, '#cb9ef0');
      puff(16, -2, 6, 4, '#d9b5f7');
      puff(-3, -15, 7, 4, '#e7d0ff');
      break;
    }

    case 'kiosco': {
      // Classic green chapa Buenos Aires newsstand!
      outlinedRect(ctx, x - 24, y - 34, 48, 34, '#366348');
      px(ctx, x - 26, y - 36, 52, 5, '#2b2130');
      px(ctx, x - 25, y - 35, 50, 3, '#529468');
      // Interior dark display
      px(ctx, x - 20, y - 28, 40, 22, '#28222e');
      // Colorful magazines & newspapers rack
      const magColors = ['#e8685c', '#ffd44d', '#75b8e8', '#fff4dc', '#ff87b2', '#70c482'];
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 6; col++) {
          const mc = magColors[(row * 3 + col) % magColors.length];
          px(ctx, x - 18 + col * 6, y - 25 + row * 9, 5, 7, mc);
          px(ctx, x - 18 + col * 6, y - 25 + row * 9, 5, 2, '#fff8ee');
        }
      }
      // Side doors
      px(ctx, x - 28, y - 30, 5, 28, '#2b2130');
      px(ctx, x - 27, y - 29, 3, 26, '#447a58');
      px(ctx, x + 23, y - 30, 5, 28, '#2b2130');
      px(ctx, x + 24, y - 29, 3, 26, '#447a58');
      // Counter shelf
      px(ctx, x - 22, y - 9, 44, 3, '#c89b6e');
      break;
    }

    case 'parada': {
      // Classic Línea 60 bus stop with fileteado top sign!
      px(ctx, x - 1, y - 42, 3, 42, '#2b2130');
      px(ctx, x, y - 41, 1, 40, '#8d92a0');
      outlinedRect(ctx, x - 9, y - 48, 20, 12, '#fff4dc');
      px(ctx, x - 8, y - 47, 18, 4, '#4e79c4'); // Blue top band
      px(ctx, x - 8, y - 43, 18, 2, '#c84b44'); // Red fileteado accent
      px(ctx, x - 5, y - 40, 12, 2, '#2b2130'); // Tiny bus text
      // Shelter bench
      px(ctx, x + 4, y - 8, 18, 3, '#6e4e3d');
      px(ctx, x + 6, y - 5, 2, 5, '#3b3342');
      px(ctx, x + 18, y - 5, 2, 5, '#3b3342');
      break;
    }

    case 'bench': {
      px(ctx, x - 12, y - 9, 24, 3, '#9a6443');
      px(ctx, x - 12, y - 14, 24, 3, '#b57b52');
      px(ctx, x - 10, y - 14, 2, 14, '#2b2130');
      px(ctx, x + 8, y - 14, 2, 14, '#2b2130');
      break;
    }

    case 'planter': {
      outlinedRect(ctx, x - 11, y - 8, 22, 8, '#a0958f');
      px(ctx, x - 10, y - 7, 20, 2, '#cfc3b9');
      // Flowers & leaves
      px(ctx, x - 9, y - 12, 18, 5, '#4b824f');
      px(ctx, x - 7, y - 13, 4, 3, '#6ba664');
      px(ctx, x + 2, y - 13, 5, 3, '#6ba664');
      px(ctx, x - 6, y - 14, 2, 2, '#ff649b');
      px(ctx, x, y - 15, 2, 2, '#ffd44d');
      px(ctx, x + 5, y - 14, 2, 2, '#ff8eb6');
      break;
    }

    case 'barrier': {
      // Classic green porteño municipal pedestrian barrier
      outlinedRect(ctx, x - 14, y - 16, 28, 12, '#3d7d64');
      px(ctx, x - 12, y - 14, 24, 8, '#539c7e');
      px(ctx, x - 2, y - 12, 4, 4, '#fff4dc'); // Little emblem
      px(ctx, x - 12, y - 4, 3, 4, '#2b2130');
      px(ctx, x + 9, y - 4, 3, 4, '#2b2130');
      break;
    }

    case 'trash': {
      outlinedRect(ctx, x - 5, y - 12, 10, 12, '#4b8c58');
      px(ctx, x - 6, y - 14, 12, 3, '#2b2130');
      px(ctx, x - 5, y - 13, 10, 2, '#64ad70');
      px(ctx, x - 2, y - 9, 4, 4, '#fff4dc');
      break;
    }

    case 'railing': {
      px(ctx, x - 18, y - 16, 36, 2, '#2e5942');
      px(ctx, x - 18, y - 3, 36, 2, '#2e5942');
      for (let rx = x - 16; rx <= x + 16; rx += 5) {
        px(ctx, rx, y - 16, 2, 16, '#3e7356');
      }
      break;
    }

    case 'bollard': {
      px(ctx, x - 2, y - 11, 5, 11, '#2b2130');
      px(ctx, x - 1, y - 10, 3, 9, '#5e5b69');
      px(ctx, x - 2, y - 12, 5, 2, '#7d7a8a');
      break;
    }

    case 'pole': {
      px(ctx, x - 2, y - 62, 4, 62, '#4f3a34');
      px(ctx, x - 1, y - 62, 2, 62, '#705348');
      px(ctx, x - 10, y - 56, 20, 2, '#3d2c28');
      px(ctx, x - 8, y - 58, 2, 2, '#9ca2b0');
      px(ctx, x + 6, y - 58, 2, 2, '#9ca2b0');
      break;
    }

    case 'building_front': {
      // Decorative porteño entrance doorway behind spawn/mid plazas
      outlinedRect(ctx, x - 18, y - 48, 36, 48, '#d9bfa8');
      px(ctx, x - 20, y - 50, 40, 4, '#8d7267');
      px(ctx, x - 11, y - 36, 22, 36, '#5c3f34');
      px(ctx, x - 9, y - 34, 8, 34, '#755243');
      px(ctx, x + 1, y - 34, 8, 34, '#755243');
      px(ctx, x - 8, y - 30, 6, 12, '#ffd978');
      px(ctx, x + 2, y - 30, 6, 12, '#ffd978');
      px(ctx, x - 16, y - 44, 32, 3, '#f0dccc');
      break;
    }

    case 'flag_ar': {
      // Tall flagpole reaching up for Argentine + Heart flags!
      px(ctx, x - 3, y - 6, 8, 6, '#5a5763');
      px(ctx, x, y - 78, 3, 74, '#b8bdcc');
      px(ctx, x, y - 78, 1, 74, '#eef1f8');
      px(ctx, x - 1, y - 81, 5, 4, '#ffd44d'); // Gold finial
      const wave = Math.round(Math.sin(time * 5.2) * 2);
      const fx = x + 3;
      const fy = y - 76;
      // Celeste-White-Celeste flag with Sol de Mayo
      px(ctx, fx, fy, 26, 6, '#6ab2e8');
      px(ctx, fx + 14, fy + Math.sign(wave), 12, 6, '#6ab2e8');
      px(ctx, fx, fy + 6, 26, 6, '#ffffff');
      px(ctx, fx + 14, fy + 6 + Math.sign(wave), 12, 6, '#ffffff');
      px(ctx, fx, fy + 12, 26, 6, '#6ab2e8');
      px(ctx, fx + 14, fy + 12 + Math.sign(wave), 12, 6, '#6ab2e8');
      // Sol de Mayo
      px(ctx, fx + 11, fy + 7, 4, 4, '#f5c230');
      px(ctx, fx + 12, fy + 8, 2, 2, '#ffe878');
      // Subtle outline
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1;
      ctx.strokeRect(fx - 0.5, fy - 0.5, 27, 19);
      break;
    }

    case 'flag_heart': {
      const wave = Math.round(Math.sin(time * 5.2 + 1.2) * 2);
      const fx = x + 3;
      const fy = y - 34;
      outlinedRect(ctx, fx, fy, 22, 14, '#ff9ec2');
      px(ctx, fx + 12, fy + 1 + Math.sign(wave), 9, 12, '#ff85b3');
      // Crisp pink heart in center
      drawMiniHeart(ctx, fx + 11, fy + 7, '#ff3f80', '#fff0f6');
      break;
    }

    case 'subte': {
      // Iconic Art-Nouveau Boca de Subte porteña decorated with hearts!
      outlinedRect(ctx, x - 30, y - 48, 60, 48, '#7c5d49');
      // Arched brass/green roof canopy
      px(ctx, x - 32, y - 52, 64, 6, '#2b2130');
      px(ctx, x - 30, y - 51, 60, 4, '#a68265');
      px(ctx, x - 26, y - 55, 52, 4, '#7d5f4a');
      // Heart banner plaque
      outlinedRect(ctx, x - 24, y - 45, 48, 10, '#f4dec8');
      drawMiniHeart(ctx, x - 14, y - 40, '#ff4d8d', '#ffcce0');
      drawMiniHeart(ctx, x, y - 40, '#ff4d8d', '#ffcce0');
      drawMiniHeart(ctx, x + 14, y - 40, '#ff4d8d', '#ffcce0');
      // Interior dark stairwell
      px(ctx, x - 24, y - 33, 48, 33, '#2d2633');
      // Warm glass side windows
      px(ctx, x - 22, y - 30, 8, 18, '#ffd98a');
      px(ctx, x + 14, y - 30, 8, 18, '#ffd98a');
      drawMiniHeart(ctx, x - 18, y - 21, '#ff4d8d', '#fff0f6');
      drawMiniHeart(ctx, x + 18, y - 21, '#ff4d8d', '#fff0f6');
      // Descending silver handrails & stairs
      px(ctx, x - 10, y - 14, 20, 14, '#473e50');
      for (let s = 0; s < 4; s++) {
        px(ctx, x - 9, y - 12 + s * 3, 18, 2, '#62576b');
      }
      px(ctx, x - 6, y - 18, 2, 18, '#a6aab8');
      px(ctx, x + 4, y - 18, 2, 18, '#a6aab8');
      break;
    }
  }
}

export function drawMiniHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  fill: string,
  highlight: string,
) {
  const x = Math.floor(cx);
  const y = Math.floor(cy);
  px(ctx, x - 3, y - 2, 2, 2, fill);
  px(ctx, x + 1, y - 2, 2, 2, fill);
  px(ctx, x - 3, y - 1, 6, 2, fill);
  px(ctx, x - 2, y + 1, 4, 1, fill);
  px(ctx, x - 1, y + 2, 2, 1, fill);
  px(ctx, x - 2, y - 2, 1, 1, highlight);
}

// ============================================================================
// COLLECTIBLES (Heart, Star, Alfajor, Mate, Pastelito)
// ============================================================================
export function drawCollectible(
  ctx: CanvasRenderingContext2D,
  kind: CollectibleKind,
  x: number,
  y: number,
  time: number,
) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);

  switch (kind) {
    case 'heart': {
      // Glowing pink pixel heart matching reference
      const pulse = Math.sin(time * 7) > 0.35;
      // Outline
      px(ctx, ix + 1, iy + 1, 4, 3, PALETTE.ink);
      px(ctx, ix + 7, iy + 1, 4, 3, PALETTE.ink);
      px(ctx, ix, iy + 2, 12, 4, PALETTE.ink);
      px(ctx, ix + 1, iy + 6, 10, 2, PALETTE.ink);
      px(ctx, ix + 2, iy + 8, 8, 2, PALETTE.ink);
      px(ctx, ix + 4, iy + 10, 4, 1, PALETTE.ink);
      // Fill
      const c = pulse ? '#ff79aa' : '#ff5692';
      px(ctx, ix + 2, iy + 2, 3, 2, c);
      px(ctx, ix + 7, iy + 2, 3, 2, c);
      px(ctx, ix + 1, iy + 3, 10, 3, c);
      px(ctx, ix + 2, iy + 6, 8, 2, '#e03978');
      px(ctx, ix + 4, iy + 8, 4, 2, '#c72c67');
      // Highlight sparkle
      px(ctx, ix + 2, iy + 2, 2, 2, '#ffd4e6');
      break;
    }

    case 'star': {
      const spin = Math.abs(Math.cos(time * 4 + ix * 0.1));
      const w = Math.max(4, Math.round(11 * (0.45 + 0.55 * spin)));
      const ox = ix + Math.floor((12 - w) * 0.5);
      // Dark outline star
      px(ctx, ox + Math.floor(w * 0.3), iy, Math.max(2, Math.floor(w * 0.4)), 11, PALETTE.ink);
      px(ctx, ox, iy + 3, w, 4, PALETTE.ink);
      px(ctx, ox + 1, iy + 7, Math.max(2, w - 2), 3, PALETTE.ink);
      // Golden interior
      px(ctx, ox + Math.floor(w * 0.35), iy + 1, Math.max(2, Math.floor(w * 0.3)), 8, '#ffd942');
      px(ctx, ox + 1, iy + 4, Math.max(2, w - 2), 3, '#ffd942');
      px(ctx, ox + Math.floor(w * 0.4), iy + 2, 2, 3, '#fff6b0');
      break;
    }

    case 'alfajor': {
      // Classic chocolate & dulce de leche alfajor!
      outlinedRect(ctx, ix + 1, iy + 2, 11, 8, '#c98e54');
      px(ctx, ix + 2, iy + 3, 9, 2, '#e0ac73'); // top cookie highlight
      px(ctx, ix + 2, iy + 5, 9, 2, '#69341b'); // thick dulce de leche center!
      px(ctx, ix + 2, iy + 7, 9, 2, '#9e6939'); // bottom cookie
      break;
    }

    case 'mate': {
      // Traditional Argentine gourd mate with silver bombilla!
      // Silver bombilla straw
      px(ctx, ix + 8, iy, 2, 5, '#dce2eb');
      px(ctx, ix + 9, iy, 1, 2, '#2b2130');
      // Gourd body
      outlinedRect(ctx, ix + 2, iy + 4, 8, 8, '#7a4f34');
      px(ctx, ix + 3, iy + 5, 6, 2, '#5a8f46'); // green yerba mate!
      px(ctx, ix + 3, iy + 7, 6, 2, '#a3a8b5'); // metallic rim
      px(ctx, ix + 4, iy + 9, 4, 2, '#9e6a46');
      break;
    }

    case 'pastelito': {
      // Golden flaky pastelito / factura!
      px(ctx, ix + 1, iy + 3, 10, 7, PALETTE.ink);
      px(ctx, ix + 2, iy + 4, 8, 5, '#e8a848');
      px(ctx, ix + 3, iy + 3, 6, 3, '#f7cd6d');
      px(ctx, ix + 4, iy + 5, 4, 2, '#d46b42'); // dulce center peek
      px(ctx, ix + 4, iy + 2, 2, 1, '#fff3cc');
      break;
    }
  }
}

export interface PlayerDrawAnimInfo {
  dist: number;
  vy: number;
  landTimer: number;
  hurtTimer: number;
  celebrateTimer: number;
}

// ============================================================================
// PLAYER (Full 4-sheet 18-pose pixel sprites for BOTH Juan and Natalia!)
// ============================================================================
export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  bottomY: number,
  facing: 1 | -1,
  state: PlayerAnimState,
  scaleX: number,
  scaleY: number,
  hitFlash: boolean,
  time: number,
  skin: 'hero' | 'sheet' = 'hero',
  anim?: PlayerDrawAnimInfo,
) {
  const fullSet = skin === 'sheet' ? getLoadedNataliaFullSet() : getLoadedJuanFullSet();
  if (fullSet && fullSet.ready) {
    let frame: HTMLCanvasElement;
    let inAir = false;
    let extraBob = 0;

    if (state === 'hurt') {
      frame = fullSet.states[3];
    } else if (state === 'crouch') {
      // Real drawn low crouch squat — zero artificial squash!
      frame = fullSet.states[2];
    } else if (state === 'land') {
      frame = fullSet.jump[3];
    } else if (state === 'fall') {
      frame = fullSet.jump[2];
      inAir = true;
    } else if (state === 'jump') {
      frame = fullSet.jump[1];
      inAir = true;
    } else if (state === 'run1' || state === 'run2') {
      const dist = anim ? anim.dist : time * 70;
      const runIdx = Math.floor(dist / 7) % fullSet.run.length;
      frame = fullSet.run[runIdx];
    } else if (state === 'celebrate') {
      const ct = anim ? anim.celebrateTimer : time;
      // Normalized celebrate order: [0] hop, [1] present heart, [2] hold heart, [3] wave
      let celIdx = 0;
      if (ct < 0.55) {
        celIdx = 0;
        extraBob = -Math.abs(Math.sin(ct * 11)) * 2.4;
      } else if (ct < 1.15) {
        celIdx = 1;
      } else if (Math.floor((ct - 1.15) / 1.1) % 3 === 2) {
        celIdx = 3;
      } else {
        celIdx = 2;
      }
      frame = fullSet.celebrate[celIdx];
    } else {
      // Idle with natural periodic eye blink every ~3.4s
      const blinkCycle = time % 3.4;
      frame = blinkCycle > 3.22 ? fullSet.states[1] : fullSet.states[0];
    }

    if (frame && frame.width > 0 && frame.height > 0) {
      ctx.save();
      ctx.translate(centerX, bottomY + extraBob);
      ctx.scale(facing * scaleX, scaleY);
      if (!inAir) {
        ctx.beginPath();
        ctx.ellipse(0, 0.2 - extraBob, state === 'crouch' ? 11.5 : 10, 2.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(30, 20, 38, 0.30)';
        ctx.fill();
      }
      if (hitFlash) {
        ctx.globalAlpha = 0.72;
      }
      const drawW = frame.width / SPRITE_SCALE;
      const drawH = frame.height / SPRITE_SCALE;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(frame, -drawW * 0.5, -drawH, drawW, drawH);
      ctx.restore();
      return;
    }
  }

  // Fallback 5-frame sprite sheets while the full 4-sheet sets decode
  const sheet = skin === 'sheet' ? getLoadedNataliSheet() : getLoadedHeroSheet();
  if (sheet && sheet.ready) {
    const frameKey =
      state === 'crouch' || state === 'land' || state === 'hurt'
        ? 'idle'
        : state === 'fall'
          ? 'jump'
          : state;
    const frame = sheet.frames[frameKey];
    const crouchX = state === 'crouch' ? 1.14 : 1;
    const crouchY = state === 'crouch' ? 0.68 : 1;
    const runBob = state === 'run1' ? -1.4 : state === 'run2' ? 0.4 : 0;
    if (frame && frame.width > 0 && frame.height > 0) {
      ctx.save();
      ctx.translate(centerX, bottomY + runBob);
      ctx.scale(facing * scaleX * crouchX, scaleY * crouchY);
      if (state !== 'jump' && state !== 'fall') {
        ctx.beginPath();
        ctx.ellipse(0, 0.2 - runBob, state === 'crouch' ? 11.5 : 10, 2.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(30, 20, 38, 0.30)';
        ctx.fill();
      }
      if (hitFlash) {
        ctx.globalAlpha = 0.72;
      }
      const drawW = frame.width / SPRITE_SCALE;
      const drawH = frame.height / SPRITE_SCALE;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(frame, -drawW * 0.5, -drawH, drawW, drawH);
      ctx.restore();
      return;
    }
  }

  drawAnimatedBeardedPlayer(ctx, centerX, bottomY, facing, state, scaleX, scaleY, hitFlash, time);
}

// ============================================================================
// GOAL PARTNER NPC (Natalia waits for Juan; Juan waits for Natalia!)
// ============================================================================
export function drawNatali(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  bottomY: number,
  time: number,
  celebrating: boolean,
  partnerSkin: 'hero' | 'sheet' = 'sheet',
) {
  const partnerFull =
    partnerSkin === 'hero' ? getLoadedJuanFullSet() : getLoadedNataliaFullSet();
  if (partnerFull && partnerFull.ready) {
    let frame: HTMLCanvasElement;
    let extraBob = 0;

    if (celebrating) {
      // Normalized celebrate order: [0] hop, [1] present heart, [2] hold heart, [3] wave
      const phase = Math.floor(time * 0.9) % 4;
      frame = partnerFull.celebrate[phase];
      if (phase === 0) {
        extraBob = -Math.abs(Math.sin(time * 10)) * 2.5;
      }
    } else {
      // Warm idle with periodic eye blink and friendly occasional wave
      const cycle = time % 5.2;
      if (cycle > 4.2) {
        frame = partnerFull.celebrate[3]; // waving!
      } else if (cycle > 3.1 && cycle < 3.28) {
        frame = partnerFull.states[1]; // blink!
      } else {
        frame = partnerFull.states[0]; // idle smiling
      }
    }

    if (frame && frame.width > 0 && frame.height > 0) {
      const drawW = frame.width / SPRITE_SCALE;
      const drawH = frame.height / SPRITE_SCALE;
      ctx.save();
      ctx.translate(Math.floor(centerX), Math.floor(bottomY + extraBob));
      ctx.beginPath();
      ctx.ellipse(0, 0.2 - extraBob, 10, 2.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(30, 20, 38, 0.30)';
      ctx.fill();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.scale(-1, 1);
      ctx.drawImage(frame, -drawW * 0.5, -drawH, drawW, drawH);
      ctx.restore();
      return;
    }
  }

  const sheet = partnerSkin === 'hero' ? getLoadedHeroSheet() : getLoadedNataliSheet();
  const bounce = Math.round(
    Math.abs(Math.sin(time * (celebrating ? 7.5 : 4.2))) * (celebrating ? 3.5 : 1.8),
  );

  if (sheet && sheet.ready) {
    const pose = celebrating ? 'celebrate' : bounce > 1 ? 'jump' : 'idle';
    const frame = sheet.frames[pose];
    if (frame && frame.width > 0 && frame.height > 0) {
      const drawW = frame.width / SPRITE_SCALE;
      const drawH = frame.height / SPRITE_SCALE;
      ctx.save();
      ctx.translate(Math.floor(centerX), Math.floor(bottomY));
      ctx.beginPath();
      ctx.ellipse(0, 0.2, 10, 2.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(30, 20, 38, 0.30)';
      ctx.fill();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      // Mirror slightly to face the incoming player during idle/celebration
      ctx.scale(-1, 1);
      ctx.drawImage(frame, -drawW * 0.5, -drawH - bounce * 0.6, drawW, drawH);
      ctx.restore();
      return;
    }
  }

  // Smooth rounded fallback while image decodes
  drawAnimatedBeardedPlayer(
    ctx,
    centerX,
    bottomY,
    -1,
    celebrating ? 'celebrate' : 'idle',
    1,
    1,
    false,
    time,
  );
}

// ============================================================================
// ALL 7 ARGENTINE ENEMIES (matching reference sprite sheet 1-to-1!)
// ============================================================================
export function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, time: number) {
  drawAnimatedEnemy(ctx, e, time);
}
