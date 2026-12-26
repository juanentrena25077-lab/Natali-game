/**
 * Smooth, rounded, animated chibi sprite renderer for the bearded protagonist
 * matching the exact warm 16-bit style & expressive poses of the attached
 * reference images (`Gemini_Generated_Image__6__6dea6321.jpeg` and sprite sheet).
 *
 * Uses organic rounded capsule limbs, curved torso/head silhouettes, joint bends,
 * shaded contours, thick dark `#2b2130` outlines, layered curly hair, blinking
 * expressive eyes, dynamic run lean, raised-fist jump, and heart celebration.
 */

import { PlayerAnimState } from './types';

const INK = '#2b2130';

function drawCapsule(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  fill: string,
  outline = true,
) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (outline) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = width + 2.6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawRoundedEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string,
  outline = true,
  rotation = 0,
) {
  ctx.save();
  ctx.translate(cx, cy);
  if (rotation) ctx.rotate(rotation);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.lineWidth = 1.45;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  ctx.restore();
}

function drawSneaker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  shoeColor: string,
  soleColor: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Dark rounded sneaker upper
  ctx.beginPath();
  ctx.roundRect(-4.2, -3.2, 9.6, 5.2, [3, 4, 2, 2]);
  ctx.fillStyle = shoeColor;
  ctx.fill();
  ctx.lineWidth = 1.35;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Crisp white sole curve
  ctx.beginPath();
  ctx.roundRect(-3.8, 0.2, 8.8, 1.9, [0, 0, 1.5, 1.5]);
  ctx.fillStyle = soleColor;
  ctx.fill();
  // Subtle lace highlight
  ctx.fillStyle = '#d8dce6';
  ctx.fillRect(0.5, -2, 2.5, 1);
  ctx.restore();
}

function drawMiniGlowingHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, time: number) {
  const pulse = 1 + Math.sin(time * 7.5) * 0.12;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pulse, pulse);

  ctx.beginPath();
  ctx.moveTo(0, 4.5);
  ctx.bezierCurveTo(-6.2, 1.2, -6.5, -4.6, -2.6, -4.6);
  ctx.bezierCurveTo(-0.8, -4.6, 0, -2.9, 0, -2.2);
  ctx.bezierCurveTo(0, -2.9, 0.8, -4.6, 2.6, -4.6);
  ctx.bezierCurveTo(6.5, -4.6, 6.2, 1.2, 0, 4.5);
  ctx.closePath();

  ctx.fillStyle = '#ff5c99';
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Soft glossy highlight
  ctx.beginPath();
  ctx.ellipse(-2.1, -1.8, 1.3, 0.9, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd6e8';
  ctx.fill();

  // Tiny sparkles around heart
  const sp = (ox: number, oy: number, s: number) => {
    ctx.fillStyle = '#fff5c4';
    ctx.fillRect(ox - s * 0.3, oy - s, s * 0.6, s * 2);
    ctx.fillRect(ox - s, oy - s * 0.3, s * 2, s * 0.6);
  };
  sp(-6.5, -4.5 + Math.sin(time * 6) * 0.8, 1.4);
  sp(6.5, -2.5 - Math.sin(time * 6) * 0.8, 1.2);
  sp(1.5, -7.2 + Math.cos(time * 7) * 0.7, 1.0);

  ctx.restore();
}

export function drawAnimatedBeardedPlayer(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  bottomY: number,
  facing: 1 | -1,
  state: PlayerAnimState,
  scaleX: number,
  scaleY: number,
  hitFlash: boolean,
  time: number,
): void {
  ctx.save();
  ctx.translate(centerX, bottomY);
  ctx.scale(facing * scaleX, scaleY);

  const isCrouching = state === 'crouch';

  // Subtle grounded contact shadow (wider when crouched!)
  if (state !== 'jump') {
    ctx.beginPath();
    ctx.ellipse(0, 0.2, isCrouching ? 12.2 : 10, 2.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(30, 20, 38, 0.32)';
    ctx.fill();
  }

  const skin = hitFlash ? '#ffd9de' : '#ebb089';
  const skinShade = hitFlash ? '#ffbcc7' : '#d18e67';
  const hair = hitFlash ? '#6b3e4e' : '#3a2b2c';
  const hairHi = hitFlash ? '#8c5468' : '#5e4643';
  const shirt = hitFlash ? '#9c4e69' : '#2d2f38';
  const shirtHi = hitFlash ? '#bf6b89' : '#4a4e5c';
  const jeans = hitFlash ? '#7ba2cc' : '#4574ab';
  const jeansShade = hitFlash ? '#5a80ab' : '#2f537d';
  const shoe = '#2c2934';
  const sole = '#fff6e8';

  const isRunning = state === 'run1' || state === 'run2';
  const bob =
    state === 'idle'
      ? Math.sin(time * 4.2) * 0.9
      : state === 'crouch'
        ? 8.5 + Math.sin(time * 3.5) * 0.4
        : state === 'run1'
          ? -1.6
          : state === 'run2'
            ? 0.6
            : state === 'celebrate'
              ? -Math.abs(Math.sin(time * 6.5)) * 1.4
              : -2;

  const torsoLean = isRunning ? 0.14 : isCrouching ? 0.34 : state === 'jump' ? 0.08 : 0;

  // === BACK ARM (drawn behind torso) ===
  ctx.save();
  ctx.translate(0, -16 + bob);
  ctx.rotate(torsoLean);
  if (state === 'jump') {
    drawCapsule(ctx, -4, -1, -9.5, 4.5, 4.4, skinShade);
    drawCapsule(ctx, -9.5, 4.5, -11, 8, 4.1, skinShade);
    drawRoundedEllipse(ctx, -11.2, 8.8, 2.7, 2.5, skinShade);
  } else if (state === 'run1') {
    drawCapsule(ctx, -4, -1, -10.5, 1.8, 4.4, skinShade);
    drawCapsule(ctx, -10.5, 1.8, -11, -2.5, 4.0, skinShade);
    drawRoundedEllipse(ctx, -10.5, -3.5, 2.6, 2.4, skinShade);
  } else if (state === 'run2') {
    drawCapsule(ctx, -4, -1, 1.5, 4, 4.4, skinShade);
    drawRoundedEllipse(ctx, 2.5, 4.5, 2.4, 2.2, skinShade);
  } else if (state === 'celebrate') {
    drawCapsule(ctx, -4, 0, -9, 3, 4.3, skinShade);
    drawRoundedEllipse(ctx, -9.5, 3.8, 2.5, 2.4, skinShade);
  } else if (isCrouching) {
    drawCapsule(ctx, -4, 0.5, -7.5, 4.5, 4.1, skinShade);
    drawRoundedEllipse(ctx, -7.8, 5.2, 2.4, 2.2, skinShade);
  } else {
    drawCapsule(ctx, -5.5, -1, -7.8, 5, 4.3, skinShade);
    drawRoundedEllipse(ctx, -8, 6.2, 2.5, 2.5, skinShade);
  }
  ctx.restore();

  // === BACK LEG ===
  if (isCrouching) {
    drawCapsule(ctx, -4.2, -7.2, -8.5, -4.8, 5.5, jeansShade);
    drawCapsule(ctx, -8.5, -4.8, -5.8, -2.0, 5.0, jeansShade);
    drawSneaker(ctx, -5.2, -1.5, 0, shoe, sole);
  } else if (state === 'jump') {
    drawCapsule(ctx, -3, -11.5, -8.5, -8, 5.6, jeansShade);
    drawCapsule(ctx, -8.5, -8, -10.5, -3.5, 5.0, jeansShade);
    drawSneaker(ctx, -11, -2.2, 0.9, shoe, sole);
  } else if (state === 'run1') {
    drawCapsule(ctx, -2.5, -11.5, -9, -8.5, 5.5, jeansShade);
    drawCapsule(ctx, -9, -8.5, -12, -4.5, 5.0, jeansShade);
    drawSneaker(ctx, -12.8, -3.2, 0.85, shoe, sole);
  } else if (state === 'run2') {
    drawCapsule(ctx, -2, -11, -3.5, -6, 5.5, jeansShade);
    drawCapsule(ctx, -3.5, -6, -4.5, -2.5, 5.0, jeansShade);
    drawSneaker(ctx, -4.5, -1.6, 0.15, shoe, sole);
  } else {
    drawCapsule(ctx, -3.2, -11, -3.6, -2.8, 5.6, jeansShade);
    drawSneaker(ctx, -3.6, -1.6, 0, shoe, sole);
  }

  // === FRONT LEG ===
  if (isCrouching) {
    drawCapsule(ctx, 1.5, -7.2, 6.8, -5.2, 5.7, jeans);
    drawCapsule(ctx, 6.8, -5.2, 4.5, -2.0, 5.1, jeans);
    drawSneaker(ctx, 5.6, -1.5, 0, shoe, sole);
  } else if (state === 'jump') {
    drawCapsule(ctx, 2.2, -11.5, 7.8, -10, 5.7, jeans);
    drawCapsule(ctx, 7.8, -10, 8.8, -5.5, 5.2, jeans);
    drawSneaker(ctx, 9.8, -4.2, -0.45, shoe, sole);
  } else if (state === 'run1') {
    drawCapsule(ctx, 2, -11.5, 7.5, -7.8, 5.6, jeans);
    drawCapsule(ctx, 7.5, -7.8, 10, -3.5, 5.0, jeans);
    drawSneaker(ctx, 11.2, -2.4, -0.42, shoe, sole);
  } else if (state === 'run2') {
    drawCapsule(ctx, 1.8, -11, 3.8, -6.2, 5.6, jeans);
    drawCapsule(ctx, 3.8, -6.2, 5, -2.4, 5.0, jeans);
    drawSneaker(ctx, 5.8, -1.5, -0.1, shoe, sole);
  } else {
    drawCapsule(ctx, 3.2, -11, 3.5, -2.8, 5.7, jeans);
    drawSneaker(ctx, 4.2, -1.6, 0, shoe, sole);
  }

  // === ROUNDED TORSO (dark graphic tee, gently tapered chibi silhouette) ===
  ctx.save();
  ctx.translate(0, -15.5 + bob);
  ctx.rotate(torsoLean);
  ctx.beginPath();
  ctx.moveTo(-6.2, -5.2);
  ctx.quadraticCurveTo(0, -6.6, 6.2, -5.2);
  ctx.quadraticCurveTo(8.2, 0.5, 7.2, 6.2);
  ctx.quadraticCurveTo(0, 7.8, -7.2, 6.2);
  ctx.quadraticCurveTo(-8.2, 0.5, -6.2, -5.2);
  ctx.closePath();
  ctx.fillStyle = shirt;
  ctx.fill();
  ctx.lineWidth = 1.45;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Soft shoulder highlight & tiny stylish chest graphic
  ctx.beginPath();
  ctx.ellipse(-2.5, -2.2, 2.8, 3.2, 0.25, 0, Math.PI * 2);
  ctx.fillStyle = shirtHi;
  ctx.fill();
  ctx.fillStyle = '#d4d8e3';
  ctx.fillRect(-1.8, -0.8, 5.2, 1.4);
  ctx.fillStyle = '#9aa1b5';
  ctx.fillRect(-0.8, 1.4, 3.4, 1.1);

  // Waistband jean peek
  ctx.beginPath();
  ctx.roundRect(-6.6, 5.4, 13.2, 2.4, 1.2);
  ctx.fillStyle = jeans;
  ctx.fill();
  ctx.restore();

  // === FRONT ARM (dynamic curves matching pose!) ===
  ctx.save();
  ctx.translate(0, -16 + bob);
  ctx.rotate(torsoLean);
  if (state === 'jump') {
    // Classic Mario fist thrust joyfully into the sky!
    drawCapsule(ctx, 5, -2.5, 9.5, -7.5, 4.5, skin);
    drawCapsule(ctx, 9.5, -7.5, 10.5, -13.2, 4.2, skin);
    drawRoundedEllipse(ctx, 10.5, -14.8, 3.1, 2.9, skin);
    ctx.strokeStyle = skinShade;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(8.8, -14.8);
    ctx.lineTo(12, -14.8);
    ctx.stroke();
  } else if (state === 'celebrate') {
    // Both hands lovingly cradling the glowing pink heart!
    drawCapsule(ctx, 4.5, 0, 10.5, -1.2, 4.4, skin);
    drawRoundedEllipse(ctx, 11.8, -1.4, 2.8, 2.5, skin);
    drawMiniGlowingHeart(ctx, 13, -7.8 + Math.sin(time * 6) * 1.1, time);
  } else if (state === 'run1') {
    drawCapsule(ctx, 4.8, -1.5, 9, 2.2, 4.5, skin);
    drawCapsule(ctx, 9, 2.2, 11.2, -1.6, 4.2, skin);
    drawRoundedEllipse(ctx, 11.5, -2.8, 2.7, 2.5, skin);
  } else if (state === 'run2') {
    drawCapsule(ctx, 4.2, -1, 2, 4.5, 4.4, skin);
    drawRoundedEllipse(ctx, 3.8, 5, 2.6, 2.4, skin);
  } else if (isCrouching) {
    // Low tucked bracing arms
    drawCapsule(ctx, 4.5, -0.5, 8.5, 3.8, 4.3, skin);
    drawRoundedEllipse(ctx, 9.4, 4.4, 2.5, 2.3, skin);
  } else {
    drawCapsule(ctx, 5.5, -1, 7.6, 5.2, 4.4, skin);
    drawRoundedEllipse(ctx, 7.8, 6.2, 2.6, 2.5, skin);
  }
  ctx.restore();

  // === HEAD (Round expressive chibi head with curly hair, thick glasses & goatee!) ===
  ctx.save();
  ctx.translate(0.5 + (isRunning ? 1.2 : isCrouching ? 2.4 : 0), (isCrouching ? -25.8 : -27.5) + bob);
  ctx.rotate(isRunning ? 0.08 : isCrouching ? 0.1 : state === 'jump' ? -0.04 : 0);

  // Back hair shadow layer
  drawRoundedEllipse(ctx, -1, -1.2, 9.6, 8.8, hair);

  // Rounded warm face shape (plump friendly cheeks!)
  ctx.beginPath();
  ctx.ellipse(0.8, 1.4, 7.6, 7.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.lineWidth = 1.35;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Soft cheek shading & cute rosy blush
  ctx.beginPath();
  ctx.ellipse(-3.6, 3.2, 2.0, 1.3, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f295a8';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(5.5, 3.2, 1.7, 1.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f295a8';
  ctx.fill();

  // Cute rounded ear
  drawRoundedEllipse(ctx, -6.5, 1.6, 2.2, 2.6, skin);

  // Layered fluffy curly hair crown (zero boxy lines!)
  const curlOffsets = [
    [-7.5, -3.5, 3.5, 3.2],
    [-4.8, -6.6, 4.2, 3.5],
    [-0.5, -7.8, 4.5, 3.4],
    [4.0, -6.8, 4.2, 3.4],
    [7.2, -3.8, 3.0, 2.8],
    [-8.2, -0.4, 2.8, 2.8],
  ];
  curlOffsets.forEach(([ox, oy, rx, ry]) => {
    drawRoundedEllipse(ctx, ox, oy, rx, ry, hair, true);
  });
  // Soft inner hair fill smoothing seams between curls
  drawRoundedEllipse(ctx, -0.5, -4.8, 7.5, 4.2, hair, false);
  // Warm crown sheen highlights
  drawRoundedEllipse(ctx, -2.5, -6.8, 2.8, 1.3, hairHi, false, -0.2);
  drawRoundedEllipse(ctx, 2.6, -6.6, 2.2, 1.1, hairHi, false, 0.25);

  // Expressive thick black rounded glasses (signature look!)
  const drawLens = (lx: number, lw: number) => {
    ctx.beginPath();
    ctx.roundRect(lx, -1.6, lw, 4.8, 1.6);
    ctx.fillStyle = '#ecf6ff';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
  };
  drawLens(-2.6, 5.2);
  drawLens(3.5, 4.8);
  // Glasses bridge
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(2.5, 0.2);
  ctx.lineTo(3.6, 0.2);
  ctx.stroke();
  // Cute eyes inside glasses (blink or joyful `^ ^` on celebrate!)
  const blinking = state === 'idle' && Math.sin(time * 0.9) > 0.985;
  if (state === 'celebrate' || blinking) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(0.2, 1.0, 1.3, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(5.8, 1.0, 1.2, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(0.3, 0.9, 1.05, 1.35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(5.7, 0.9, 0.95, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tiny eye glint sparks
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-0.1, -0.1, 0.85, 0.85);
    ctx.fillRect(5.3, -0.1, 0.8, 0.8);
  }

  // Cute nose bump
  ctx.strokeStyle = skinShade;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(3.3, 2.8, 1.0, -0.4, Math.PI * 0.7);
  ctx.stroke();

  // Neat rounded mustache & goatee beard (faithful to reference!)
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.roundRect(-0.2, 4.3, 6.2, 1.4, 0.7);
  ctx.fill();
  // Little smile under mustache
  if (state === 'celebrate' || state === 'jump') {
    ctx.beginPath();
    ctx.arc(2.8, 5.2, 2.0, 0.1, Math.PI - 0.1);
    ctx.fillStyle = '#a63f54';
    ctx.fill();
    ctx.fillStyle = '#fff5f7';
    ctx.fillRect(1.5, 5.2, 2.6, 0.8);
  } else {
    ctx.strokeStyle = '#6b3b36';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(2.8, 5.2, 1.6, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }
  // Goatee tuft at chin
  drawRoundedEllipse(ctx, 2.8, 7.6, 2.2, 1.3, hair, false);

  ctx.restore();
  ctx.restore();
}
