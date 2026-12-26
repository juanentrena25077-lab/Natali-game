import { Enemy } from './types';

/**
 * Detailed, smooth, fluid procedural animated sprite renderer for all 7 Argentine
 * enemies matching `/assets/aistudio/Gemini_Generated_Image__2__9ce40aae.jpeg`.
 *
 * Uses organic curved bodies, articulated limbs/wings, squash-and-stretch,
 * expressive telegraph cues, continuous motion trails, and lively KO poses.
 */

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
    ctx.lineWidth = width + 2.2;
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

function fillOval(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string,
  outline = true,
  rot = 0,
  lw = 1.35,
) {
  ctx.save();
  ctx.translate(cx, cy);
  if (rot) ctx.rotate(rot);
  ctx.beginPath();
  ctx.ellipse(0, 0, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  ctx.restore();
}

function drawDizzyStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, spin: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(spin);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.42;
    const a = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffe052';
  ctx.fill();
  ctx.lineWidth = 0.85;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}

function drawSpiral(ctx: CanvasRenderingContext2D, cx: number, cy: number, phase: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(phase * 3);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const a = t * Math.PI * 3.4;
    const rad = 0.6 + t * 3.6;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawShadow(ctx: CanvasRenderingContext2D, rx: number, y = 0.4, alpha = 0.28) {
  ctx.beginPath();
  ctx.ellipse(0, y, rx, 2.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(32, 22, 40, ${alpha})`;
  ctx.fill();
}

// ============================================================================
// 1. CARPINCHO EN SKATE
// ============================================================================
function drawCarpincho(ctx: CanvasRenderingContext2D, e: Enemy, time: number, flash: boolean) {
  const t = e.animTime;
  const bob = Math.sin(t * 9) * 0.9;
  const tilt = Math.sin(t * 4.5) * 0.04;
  const wheelSpin = t * 14;
  const body = flash ? '#ffe6cc' : '#c48a5c';
  const bodyHi = flash ? '#fff4e6' : '#dfa879';
  const bodyShade = flash ? '#f5cba8' : '#9c6640';

  drawShadow(ctx, 13, 0.5, 0.3);

  // Subtle trailing speed wisps
  ctx.strokeStyle = 'rgba(255, 244, 222, 0.78)';
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  const streak = (t * 28) % 8;
  ctx.beginPath();
  ctx.moveTo(-14 - streak * 0.5, -5.5);
  ctx.lineTo(-19 - streak * 0.5, -5.5);
  ctx.moveTo(-12 - ((streak + 3) % 8) * 0.5, -9.5);
  ctx.lineTo(-16.5 - ((streak + 3) % 8) * 0.5, -9.5);
  ctx.stroke();

  // Skateboard deck + trucks + spinning wheels
  ctx.save();
  ctx.rotate(tilt);

  // Spinning wheels
  [-7.5, 7.5].forEach((wx) => {
    fillOval(ctx, wx, -2.0, 2.2, 2.2, '#474352', true, 0, 1.1);
    ctx.strokeStyle = '#d4d8e3';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(wheelSpin) * 1.1, -2.0 + Math.sin(wheelSpin) * 1.1);
    ctx.lineTo(wx - Math.cos(wheelSpin) * 1.1, -2.0 - Math.sin(wheelSpin) * 1.1);
    ctx.stroke();
  });
  // Green curved skateboard deck
  ctx.beginPath();
  ctx.moveTo(-13.5, -5.2);
  ctx.quadraticCurveTo(-11, -3.2, -7.5, -3.4);
  ctx.lineTo(7.5, -3.4);
  ctx.quadraticCurveTo(11, -3.2, 13.5, -5.2);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 1.7;
  ctx.strokeStyle = '#53b06b';
  ctx.stroke();
  // Grip top rim
  ctx.strokeStyle = '#92e0a2';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-11, -4.6);
  ctx.lineTo(11, -4.6);
  ctx.stroke();

  // Little pushing/tucked paws (drawn behind belly for seamless fur silhouette)
  const push = Math.sin(t * 9) > 0.65 ? Math.sin(t * 9) * 2 : 0;
  drawCapsule(ctx, -6, -7.2 + bob, -6.5 - push, -4.6, 2.7, bodyShade);
  drawCapsule(ctx, 4.2, -7.2 + bob, 4.5, -4.6, 2.7, body);

  // Plump rounded capybara body (covers top paw joints seamlessly)
  fillOval(ctx, -2, -10.5 + bob, 9.2, 5.8, body);
  fillOval(ctx, -3, -12.5 + bob, 6.8, 3.1, bodyHi, false, -0.06);
  // Belly shadow
  fillOval(ctx, -1.5, -7.4 + bob, 7.0, 2.0, bodyShade, false);

  // Striped fluttering red & blue wool scarf tail!
  const scarfWave = Math.sin(t * 11) * 1.8;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(2, -13.2 + bob);
  ctx.quadraticCurveTo(-2.5, -11.5 + bob + scarfWave * 0.5, -6.5, -10.2 + bob + scarfWave);
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = '#d94c4c';
  ctx.stroke();
  ctx.setLineDash([2.2, 2.2]);
  ctx.strokeStyle = '#4c7dc9';
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Scarf collar ring
  drawCapsule(ctx, 1.5, -12.5 + bob, 6.2, -11.5 + bob, 2.8, '#d94c4c');
  ctx.fillStyle = '#4c7dc9';
  ctx.fillRect(2.6, -13.6 + bob, 1.7, 2.4);

  // Iconic square-rounded capybara head & chill snout
  fillOval(ctx, 6.2, -16.8 + bob, 6.4, 5.2, body, true, 0.06);
  fillOval(ctx, 9.2, -16.2 + bob, 4.0, 3.7, bodyHi, false);
  // Rounded ear
  fillOval(ctx, 2.2, -20.5 + bob, 1.8, 2.2, bodyShade, true, -0.35);
  // Cute snout nostril & serene chill smile
  ctx.fillStyle = '#4f3326';
  ctx.beginPath();
  ctx.ellipse(11.4, -16.8 + bob, 1.2, 1.0, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a392a';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(11.2, -15.4 + bob);
  ctx.quadraticCurveTo(9.8, -14.2 + bob, 8.2, -14.8 + bob);
  ctx.stroke();
  // Rosy warm cheek
  fillOval(ctx, 7.2, -15.0 + bob, 1.5, 0.9, '#f095a2', false);
  // Serene blinking eye
  const blink = Math.sin(t * 2.1) > 0.85;
  if (blink) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(6.6, -17.6 + bob, 1.4, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(6.7, -17.6 + bob, 1.05, 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6.9, -18.3 + bob, 0.7, 0.7);
  }

  // Knit striped beanie with bobbing pom-pom!
  ctx.save();
  ctx.translate(4.5, -20.5 + bob);
  ctx.rotate(-0.18);
  ctx.beginPath();
  ctx.arc(0, 0, 4.3, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = '#3b64a3';
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Red stripe + cuff rim
  ctx.fillStyle = '#e0564a';
  ctx.fillRect(-3.8, -1.6, 7.6, 1.7);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.strokeRect(-4.2, -0.5, 8.4, 1.6);
  // Fluffy bobbing pom-pom
  const pom = Math.sin(t * 10) * 0.6;
  fillOval(ctx, 0, -5.4 + pom, 1.8, 1.8, '#e0564a', true, 0, 1.05);
  ctx.restore();

  ctx.restore();
}

// ============================================================================
// 2. TERO ENOJADO (Lapwing with sweeping articulated wings & screech telegraph!)
// ============================================================================
function drawTero(ctx: CanvasRenderingContext2D, e: Enemy, flash: boolean) {
  const t = e.animTime;
  const active = e.state === 'action';
  const tele = e.state === 'telegraph';
  const flapSpd = active ? 22 : tele ? 16 : 9;
  const flap = Math.sin(t * flapSpd);
  const stride = Math.sin(t * (active ? 18 : 10));
  const hop = active ? Math.abs(Math.sin(t * 14)) * 3.5 : 0;

  drawShadow(ctx, 9, 0.4, Math.max(0.16, 0.3 - hop * 0.03));

  ctx.save();
  ctx.translate(0, -hop);

  // Back red leg
  drawCapsule(ctx, -1.5, -6.5, -2.5 - stride * 4, -0.8, 1.4, '#bd3e38');
  // Front red leg
  drawCapsule(ctx, 1.5, -6.5, 2.5 + stride * 4, -0.8, 1.4, '#e05348');
  // Back splayed wing (behind body during flap!)
  ctx.save();
  ctx.translate(-1, -11.5);
  ctx.rotate(-0.45 + flap * 0.68);
  fillOval(ctx, -5.5, -2.5, 6.2, 2.9, '#61524e', true, -0.2, 1.1);
  fillOval(ctx, -6.5, -2.2, 3.8, 1.6, '#f5efe6', false, -0.2);
  ctx.restore();

  // Plump teardrop body with crisp white chest & brown back
  fillOval(ctx, -1.0, -10.2, 7.8, 4.8, flash ? '#fff' : '#f7f2eb', true, -0.06);
  // Warm brown back plumage
  fillOval(ctx, -2.6, -11.9, 5.4, 2.7, '#8c7060', false, -0.18);
  // Crisp black chest bib positioned cleanly on the front breast
  fillOval(ctx, 4.0, -10.2, 2.6, 3.1, '#2b2130', false, 0.22);

  // Tail feathers bobbing
  fillOval(ctx, -9.0, -11.0 + flap * 0.8, 3.3, 1.7, '#3b3238', true, 0.3, 1.1);

  // Articulated front wing fanned back behind the white belly!
  ctx.save();
  ctx.translate(-3.4, -12.0);
  ctx.rotate(-0.34 - flap * 0.62);
  ctx.beginPath();
  ctx.moveTo(2, 0.2);
  ctx.quadraticCurveTo(-4.8, -5.8, -11.2, -2.2);
  ctx.quadraticCurveTo(-6.2, 2.4, 2, 1.8);
  ctx.closePath();
  ctx.fillStyle = '#5c4e4a';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Crisp white feather stripe
  ctx.strokeStyle = '#fff6e8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-1.8, -1.5);
  ctx.lineTo(-7.8, -1.0);
  ctx.stroke();
  ctx.restore();

  // Head + fierce black crest!
  const headTilt = tele ? -0.18 : active ? 0.14 : 0;
  ctx.save();
  ctx.translate(4.5, -15.8);
  ctx.rotate(headTilt);
  // Sharp spiky crest feather
  drawCapsule(ctx, -1.5, -2.8, -7.2, -5.4, 1.35, INK);
  drawCapsule(ctx, -1.8, -2.2, -6.2, -3.6, 0.9, '#3d3340', false);
  // Rounded head
  fillOval(ctx, 0, 0, 4.4, 4.1, '#c4bcb8');
  // Animated screaming beak!
  const beakOpen = tele || active ? 0.35 + Math.abs(Math.sin(t * 20)) * 0.25 : 0.08;
  ctx.beginPath();
  ctx.moveTo(3.5, -0.6);
  ctx.lineTo(8.5, -0.8 - beakOpen * 3);
  ctx.lineTo(3.5, 0.8);
  ctx.closePath();
  ctx.fillStyle = '#e0623f';
  ctx.fill();
  ctx.lineWidth = 1.05;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(3.5, 0.5);
  ctx.lineTo(7.8, 0.9 + beakOpen * 3);
  ctx.lineTo(3.4, 1.8);
  ctx.closePath();
  ctx.fillStyle = '#c24d30';
  ctx.fill();
  ctx.stroke();

  // Signature angry red eye!
  fillOval(ctx, 1.4, -0.8, 1.45, 1.45, '#e63333', true, 0, 0.9);
  ctx.fillStyle = '#fff';
  ctx.fillRect(1.6, -1.4, 0.7, 0.7);
  // Slanted furious eyebrow
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-0.3, -2.4);
  ctx.lineTo(3.1, -1.4);
  ctx.stroke();

  // Red screech sound lines during telegraph/charge!
  if (tele || active) {
    ctx.strokeStyle = '#ff4d4d';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(9.8, -3.2);
    ctx.lineTo(13.2, -5.0);
    ctx.moveTo(10.5, 0.2);
    ctx.lineTo(14.0, 0.2);
    ctx.moveTo(9.8, 3.2);
    ctx.lineTo(12.8, 5.2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

// ============================================================================
// 3. PALOMA DE PLAZA (Head-bob walk, pecking seeds & flapping hop!)
// ============================================================================
function drawPaloma(ctx: CanvasRenderingContext2D, e: Enemy, flash: boolean) {
  const t = e.animTime;
  const pecking = e.state === 'idle';
  const peckDip = pecking ? Math.max(0, Math.sin(t * 14)) : 0;
  const walkBob = pecking ? 0 : Math.sin(t * 12) * 1.1;
  const step = pecking ? 0 : Math.sin(t * 12) * 2.8;
  const body = flash ? '#fff' : '#96a0b0';

  drawShadow(ctx, 8, 0.4, 0.26);

  // Pink pigeon feet
  drawCapsule(ctx, -1.5, -4.5, -1.8 - step, -0.7, 1.3, '#d46375');
  drawCapsule(ctx, 1.5, -4.5, 1.8 + step, -0.7, 1.3, '#e07586');

  // Plump rounded tail
  fillOval(ctx, -7.8, -7.5 + walkBob * 0.4, 3.8, 2.0, '#636c7d', true, 0.28, 1.15);

  // Torso (tilts forward while pecking seeds!)
  ctx.save();
  ctx.translate(0, -8 + walkBob * 0.4);
  ctx.rotate(peckDip * 0.48);

  fillOval(ctx, 0, 0, 6.8, 4.6, body);
  // Shaded wing with dual classic pigeon stripes
  const flap = pecking ? 0 : Math.max(0, Math.sin(t * 6)) * 0.35;
  ctx.save();
  ctx.translate(-1, -0.5);
  ctx.rotate(-flap);
  fillOval(ctx, -1.5, 0.2, 5.2, 2.8, '#727b8c', true, 0.1, 1.1);
  ctx.strokeStyle = '#3f4552';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-3.2, -1.6);
  ctx.lineTo(-2.6, 1.8);
  ctx.moveTo(-0.4, -1.7);
  ctx.lineTo(0.2, 1.7);
  ctx.stroke();
  ctx.restore();

  // Iridescent purple-emerald pigeon neck sheen!
  fillOval(ctx, 3.8, -3.2, 3.2, 3.0, '#9666b8', false);
  fillOval(ctx, 4.6, -2.6, 2.2, 1.8, '#629e8a', false);

  // Rounded head & curious eye
  const hx = 4.6 + (pecking ? peckDip * 0.8 : Math.sin(t * 12) * 1.1);
  fillOval(ctx, hx, -6.2, 3.4, 3.3, '#8892a3');
  // Small orange beak
  ctx.beginPath();
  ctx.moveTo(hx + 2.6, -6.5);
  ctx.lineTo(hx + 5.6, -5.8);
  ctx.lineTo(hx + 2.6, -5.0);
  ctx.closePath();
  ctx.fillStyle = '#e8a848';
  ctx.fill();
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Cute round eye
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(hx + 1.4, -6.6, 0.95, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(hx + 1.6, -7.1, 0.55, 0.55);

  ctx.restore();

  // Tiny bouncing golden seeds when pecking!
  if (pecking) {
    ctx.fillStyle = '#f2be49';
    ctx.fillRect(7.5 + peckDip * 1.2, -1.8, 1.5, 1.5);
    ctx.fillRect(10.5 - peckDip * 0.8, -1.2 - peckDip * 1.2, 1.4, 1.4);
  }
}

// ============================================================================
// 4. CONO DE TRÁNSITO / BACHE
// ============================================================================
function drawCono(ctx: CanvasRenderingContext2D, e: Enemy, flash: boolean) {
  const t = e.animTime;
  const active = e.state === 'action';
  const tele = e.state === 'telegraph';
  const hop = active ? Math.abs(Math.sin(t * 15)) * 4.5 : 0;
  const squashX = active ? (hop > 1.5 ? 0.92 : 1.08) : tele ? 1 + Math.sin(t * 32) * 0.06 : 1;
  const squashY = 1 / squashX;

  // Cracked asphalt pothole crater on ground
  fillOval(ctx, 0, -0.5, 11, 3.2, '#4a4854', true, 0, 1.1);
  fillOval(ctx, 0, -0.5, 7.6, 2.0, '#1f1b26', false);
  // Pothole crack lines
  ctx.strokeStyle = '#2b2130';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-10, -0.5);
  ctx.lineTo(-13.5, -2.0);
  ctx.moveTo(10, -0.5);
  ctx.lineTo(13.5, 1.0);
  ctx.stroke();

  ctx.save();
  ctx.translate(0, -hop);
  ctx.scale(squashX, squashY);

  // Articulated angry running legs popping out during action!
  if (active) {
    const step = Math.sin(t * 16) * 4;
    drawCapsule(ctx, -3, -3.5, -4 - step, 0.2, 2.2, '#eb6e24');
    drawCapsule(ctx, 3, -3.5, 4 + step, 0.2, 2.2, '#eb6e24');
  }

  // Rounded cone base
  ctx.beginPath();
  ctx.roundRect(-8.5, -4.6, 17, 3.8, 1.8);
  ctx.fillStyle = '#e0661f';
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Tapered smooth orange traffic cone body
  ctx.beginPath();
  ctx.moveTo(-6.2, -4.4);
  ctx.lineTo(-2.2, -18.5);
  ctx.quadraticCurveTo(0, -20.2, 2.2, -18.5);
  ctx.lineTo(6.2, -4.4);
  ctx.closePath();
  ctx.fillStyle = flash ? '#ffe6cc' : '#f57e2a';
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Reflective white stripes
  ctx.fillStyle = '#f5f6fa';
  ctx.beginPath();
  ctx.moveTo(-3.4, -14.2);
  ctx.lineTo(3.4, -14.2);
  ctx.lineTo(4.0, -11.6);
  ctx.lineTo(-4.0, -11.6);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-4.9, -8.5);
  ctx.lineTo(4.9, -8.5);
  ctx.lineTo(5.5, -6.2);
  ctx.lineTo(-5.5, -6.2);
  ctx.closePath();
  ctx.fill();

  // Cute-angry face!
  fillOval(ctx, -2.1, -10.5, 1.4, 1.4, '#ffffff', true, 0, 0.85);
  fillOval(ctx, 2.1, -10.5, 1.4, 1.4, '#ffffff', true, 0, 0.85);
  ctx.fillStyle = INK;
  ctx.fillRect(-2.1, -11.0, 1.0, 1.2);
  ctx.fillRect(1.5, -11.0, 1.0, 1.2);
  // Furious V-brows
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-4.2, -12.6);
  ctx.lineTo(-0.5, -11.2);
  ctx.moveTo(4.2, -12.6);
  ctx.lineTo(0.5, -11.2);
  ctx.stroke();

  // Animated steam puffs during telegraph!
  if (tele) {
    const puff = Math.sin(t * 20) * 1.5;
    fillOval(ctx, -8.5 - Math.abs(puff), -15 - Math.abs(puff), 2.8, 2.4, '#fff8eb', true, 0, 0.9);
    fillOval(ctx, 8.5 + Math.abs(puff), -16 - Math.abs(puff), 2.8, 2.4, '#fff8eb', true, 0, 0.9);
  }

  ctx.restore();
}

// ============================================================================
// 5. MOSQUITO GIGANTE (Rapid dual-wing blur, dangling legs & buzz trail!)
// ============================================================================
function drawMosquito(ctx: CanvasRenderingContext2D, e: Enemy, flash: boolean) {
  const t = e.animTime;
  const hover = Math.sin(t * 14) * 1.4;
  const wf = Math.sin(t * 42);

  // Subtle wavy buzzing flight trail behind mosquito
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.65)';
  ctx.lineWidth = 1.0;
  ctx.setLineDash([2.5, 2.5]);
  ctx.beginPath();
  ctx.moveTo(-10, -7 + hover * 0.5);
  ctx.quadraticCurveTo(-15, -7 + wf * 3, -20, -7 - wf * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.save();
  ctx.translate(0, -7 + hover);

  // 6 swaying dangling mosquito legs
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.0;
  ctx.lineCap = 'round';
  [-3, -0.5, 2].forEach((lx, i) => {
    const sway = Math.sin(t * 12 + i) * 1.8;
    ctx.beginPath();
    ctx.moveTo(lx, 2);
    ctx.lineTo(lx - 2 + sway * 0.6, 5.2);
    ctx.lineTo(lx + sway, 7.6);
    ctx.stroke();
  });

  // Back wing translucent sweep
  ctx.save();
  ctx.translate(-1, -1.5);
  ctx.rotate(-0.6 + wf * 0.48);
  fillOval(ctx, -4.5, -3.5, 6.2, 2.3, 'rgba(218, 240, 255, 0.72)', true, -0.35, 0.9);
  ctx.restore();

  // Striped tapered abdomen
  fillOval(ctx, -4.8, 0.6, 5.6, 2.7, flash ? '#fff' : '#4a4352', true, -0.22, 1.15);
  ctx.strokeStyle = '#d4cddb';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(-6.8, -0.8);
  ctx.lineTo(-6.2, 2.7);
  ctx.moveTo(-3.8, -1.5);
  ctx.lineTo(-3.2, 2.2);
  ctx.stroke();

  // Thorax & head
  fillOval(ctx, 1.6, -0.6, 3.0, 2.8, '#383140', true, 0, 1.15);
  fillOval(ctx, 5.2, -1.2, 2.6, 2.5, '#3b3342', true, 0, 1.1);
  // Bulging bright yellow-amber angry eye
  fillOval(ctx, 6.0, -1.6, 1.35, 1.35, '#ffe052', true, 0, 0.85);
  ctx.fillStyle = INK;
  ctx.fillRect(6.2, -1.9, 0.8, 0.8);
  // Needle proboscis!
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(7.4, -0.4);
  ctx.lineTo(13.5, 1.4);
  ctx.stroke();

  // Front rapid-flapping translucent wing
  ctx.save();
  ctx.translate(0.5, -1.8);
  ctx.rotate(-0.32 - wf * 0.52);
  fillOval(ctx, -4.0, -3.5, 6.8, 2.6, 'rgba(235, 248, 255, 0.82)', true, -0.2, 0.9);
  ctx.strokeStyle = 'rgba(130, 165, 200, 0.65)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(0, -1.8);
  ctx.lineTo(-8.5, -4.2);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

// ============================================================================
// 6. PERRO CALLEJERO / PICHICHO (Red bandana, wagging tail & happy bark!)
// ============================================================================
function drawPichicho(ctx: CanvasRenderingContext2D, e: Enemy, flash: boolean) {
  const t = e.animTime;
  const active = e.state === 'action';
  const tele = e.state === 'telegraph';
  const spd = active ? 20 : 12;
  const stride = Math.sin(t * spd);
  const bob = Math.abs(Math.sin(t * spd)) * (active ? 1.8 : 0.9);
  const fur = flash ? '#ffe8cc' : '#cc9562';
  const furHi = flash ? '#fff4e6' : '#e6b885';
  const ear = '#7a5234';

  drawShadow(ctx, 11, 0.4, 0.28);

  // Wagging curved tail!
  ctx.save();
  ctx.translate(-8.2, -10.5 - bob);
  ctx.rotate(-0.5 + Math.sin(t * 18) * 0.42);
  drawCapsule(ctx, 0, 0, -4.5, -3.5, 2.4, fur);
  ctx.restore();

  // Rear paws (anchored behind torso & cleanly separated)
  drawCapsule(ctx, -5.8, -7.2 - bob, -6.8 - stride * 3.2, -1.0, 2.5, '#a87447');
  drawCapsule(ctx, -3.2, -7.2 - bob, -2.2 + stride * 3.2, -1.0, 2.6, fur);

  // Front paws (anchored at chest/shoulder behind torso edge)
  drawCapsule(ctx, 2.4, -7.2 - bob, 1.8 + stride * 3.2, -1.0, 2.5, '#a87447');
  drawCapsule(ctx, 4.6, -7.2 - bob, 5.4 - stride * 3.2, -1.0, 2.6, fur);

  // Plump friendly stray dog body (smoothly masks top hip/shoulder joints!)
  fillOval(ctx, -0.8, -9.2 - bob, 8.6, 4.7, fur);
  fillOval(ctx, -1.2, -10.8 - bob, 6.2, 2.5, furHi, false);
  // Warm brown saddle patch
  fillOval(ctx, -2.6, -10.5 - bob, 4.5, 2.3, '#9c683d', false, -0.1);
  // Soft inner rim to blend front/rear leg starts naturally
  fillOval(ctx, -4.4, -6.2 - bob, 2.4, 1.4, fur, false);
  fillOval(ctx, 3.6, -6.2 - bob, 2.2, 1.3, fur, false);

  // Iconic red neck bandana with fluttering triangle!
  fillOval(ctx, 5.0, -10.6 - bob, 4.2, 2.6, '#d94141', true, 0.2, 1.15);
  ctx.beginPath();
  ctx.moveTo(4.0, -9.6 - bob);
  ctx.lineTo(1.5, -5.8 - bob);
  ctx.lineTo(6.8, -7.8 - bob);
  ctx.closePath();
  ctx.fillStyle = '#e6504c';
  ctx.fill();
  ctx.lineWidth = 1.05;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Cute rounded dog head
  ctx.save();
  ctx.translate(6.8, -14.8 - bob);
  ctx.rotate(tele ? -0.15 : active ? 0.12 : 0);

  fillOval(ctx, 0, 0, 5.4, 4.8, fur);
  fillOval(ctx, 2.8, 0.6, 3.3, 2.6, furHi, false);
  // Floppy bouncing ear
  ctx.save();
  ctx.translate(-2.4, -2.5);
  ctx.rotate(0.25 + stride * 0.22);
  fillOval(ctx, -1.2, 2.4, 2.2, 3.6, ear, true, 0.25, 1.1);
  ctx.restore();
  // Cute round eye & nose
  fillOval(ctx, 1.5, -1.1, 1.05, 1.15, INK, false);
  ctx.fillStyle = '#fff';
  ctx.fillRect(1.7, -1.7, 0.55, 0.55);
  fillOval(ctx, 5.6, -0.2, 1.4, 1.05, INK, false);
  // Barking mouth OR happy pink tongue!
  if (tele || active) {
    fillOval(ctx, 3.8, 2.5, 2.2, 1.7, '#8c2d3e', true, 0, 0.9);
    fillOval(ctx, 4.2, 3.2, 1.3, 0.9, '#ff7d99', false);
    // Bark sound lines
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(7.8, -2.0);
    ctx.lineTo(10.8, -3.5);
    ctx.moveTo(8.2, 0.8);
    ctx.lineTo(11.4, 1.2);
    ctx.stroke();
  } else {
    fillOval(ctx, 3.6, 3.0, 1.2, 1.6, '#ff8aa3', true, 0.2, 0.85);
  }
  ctx.restore();
}

// ============================================================================
// 7. TERMO CON MATE (Stanley thermos holding gourd mate & puffing steam!)
// ============================================================================
function drawTermo(ctx: CanvasRenderingContext2D, e: Enemy, flash: boolean) {
  const t = e.animTime;
  const active = e.state === 'action';
  const tele = e.state === 'telegraph';
  const stride = Math.sin(t * (active ? 18 : 11));
  const bob = Math.abs(Math.sin(t * (active ? 18 : 11))) * 1.4;
  const body = flash ? '#e6ffe6' : '#6c8f70';
  const hi = flash ? '#ffffff' : '#9cc2a0';

  drawShadow(ctx, 8.5, 0.4, 0.28);

  // Articulated marching legs
  drawCapsule(ctx, -2.4, -5.5 - bob, -3 - stride * 3.8, -1.0, 2.2, '#415244');
  drawCapsule(ctx, 2.4, -5.5 - bob, 3 + stride * 3.8, -1.0, 2.2, '#415244');

  ctx.save();
  ctx.translate(0, -bob);
  ctx.rotate(active ? 0.14 : 0);

  // Thermos side handle
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(-9.2, -16.5, 4.6, 8.5, 2.2);
  ctx.stroke();
  ctx.strokeStyle = '#475c4a';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Rounded olive-green steel thermos body
  ctx.beginPath();
  ctx.roundRect(-5.8, -19.0, 11.6, 14.5, 3.0);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Metallic vertical sheen highlight
  ctx.beginPath();
  ctx.roundRect(-4.0, -17.6, 2.6, 11.6, 1.2);
  ctx.fillStyle = hi;
  ctx.fill();

  // Silver steel cup lid & top stopper
  ctx.beginPath();
  ctx.roundRect(-4.8, -22.8, 9.6, 4.2, [2.2, 2.2, 1.0, 1.0]);
  ctx.fillStyle = '#c4ccd6';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-3.6, -24.5, 7.2, 2.2, 1.0);
  ctx.fillStyle = '#434a57';
  ctx.fill();
  ctx.stroke();

  // Expressive face (smiling when calm -> steaming angry when charging!)
  if (tele || active) {
    ctx.fillStyle = INK;
    ctx.fillRect(-3.2, -14.2, 2.0, 2.0);
    ctx.fillRect(1.2, -14.2, 2.0, 2.0);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-4.2, -15.8);
    ctx.lineTo(-1.0, -14.4);
    ctx.moveTo(4.2, -15.8);
    ctx.lineTo(1.0, -14.4);
    ctx.stroke();
    // Rising white steam puffs!
    const steamY = (t * 22) % 8;
    fillOval(ctx, -1.5 + Math.sin(t * 9) * 1.4, -26 - steamY, 2.6, 2.1, 'rgba(255,252,245,0.88)', false);
    fillOval(ctx, 2.0 - Math.sin(t * 7) * 1.4, -29 - ((steamY + 4) % 8), 2.1, 1.7, 'rgba(255,252,245,0.75)', false);
  } else {
    fillOval(ctx, -2.2, -13.6, 1.0, 1.2, INK, false);
    fillOval(ctx, 2.2, -13.6, 1.0, 1.2, INK, false);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(0, -11.4, 2.0, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  // Front arm proudly carrying a rounded gourd mate + bombilla!
  drawCapsule(ctx, 5.2, -11.5, 8.6, -12.8 - stride * 0.8, 2.1, '#415244');
  const mx = 10.2;
  const my = -13.2 - stride * 0.8;
  fillOval(ctx, mx, my, 3.2, 2.9, '#7a4f34', true, 0, 1.05);
  fillOval(ctx, mx, my - 1.8, 2.4, 1.0, '#5a9946', false); // green yerba!
  ctx.strokeStyle = '#e1e7f0';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(mx + 0.8, my - 2.0);
  ctx.lineTo(mx + 2.8, my - 6.0);
  ctx.stroke();

  ctx.restore();
}

// ============================================================================
// KO / DEFEATED POSES FOR ALL 7 ARGENTINE ENEMIES
// ============================================================================
function drawEnemyKO(ctx: CanvasRenderingContext2D, e: Enemy, time: number) {
  const s = e.koTimer;
  const bounce = Math.sin(s * 14) * Math.max(0, 1 - s * 2) * 2;

  switch (e.kind) {
    case 'carpincho': {
      // Splatted chilled capybara with ear, snout, closed eyes & 3 orbiting stars!
      fillOval(ctx, -1, -4.2, 12.0, 4.5, '#c48a5c');
      fillOval(ctx, -2, -5.4, 7.6, 2.2, '#dfa879', false);
      // Cute resting head & snout on right
      fillOval(ctx, 8.2, -5.0, 4.8, 3.8, '#c48a5c');
      fillOval(ctx, 10.6, -4.4, 2.8, 2.4, '#dfa879', false);
      fillOval(ctx, 4.8, -8.2, 1.4, 1.6, '#9c6640', true, -0.3, 0.9);
      // Nostril & dizzy squeezed eye
      ctx.fillStyle = '#4f3326';
      ctx.fillRect(11.6, -5.0, 1.4, 1.2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(7.4, -6.2); ctx.lineTo(9.0, -5.2);
      ctx.moveTo(7.4, -4.4); ctx.lineTo(9.0, -5.2);
      ctx.stroke();
      // Little tiny beanie slipped sideways
      fillOval(ctx, 5.8, -9.2, 3.0, 2.0, '#3b64a3', true, -0.35, 0.95);
      fillOval(ctx, 3.8, -10.8, 1.2, 1.2, '#e0564a', true, 0, 0.8);
      // 3 orbiting golden stars!
      for (let i = 0; i < 3; i++) {
        const a = time * 8 + (i * Math.PI * 2) / 3;
        drawDizzyStar(ctx, Math.cos(a) * 9, -13.5 + Math.sin(a) * 2.5, 2.6, time * 5);
      }
      return;
    }
    case 'tero': {
      ctx.save();
      ctx.translate(0, -4.5 - bounce);
      ctx.scale(1, -1);
      // Flipped upside-down bird with red legs, brown wing & orange beak
      drawCapsule(ctx, -2.5, 2.5, -4.2, 7.2, 1.3, '#e05348');
      drawCapsule(ctx, 2.0, 2.5, 3.6, 7.2, 1.3, '#e05348');
      fillOval(ctx, 0, 0, 7.8, 4.2, '#f7f2eb');
      fillOval(ctx, -2.2, -1.5, 5.0, 2.2, '#8c7060', false);
      fillOval(ctx, 6.2, -0.5, 3.2, 2.8, '#c4bcb8', true, 0, 1.0);
      // Little beak
      ctx.fillStyle = '#e0623f';
      ctx.beginPath();
      ctx.moveTo(8.8, -1.0); ctx.lineTo(12.2, -0.2); ctx.lineTo(8.8, 0.8);
      ctx.closePath(); ctx.fill();
      ctx.lineWidth = 0.8; ctx.strokeStyle = INK; ctx.stroke();
      ctx.restore();
      drawSpiral(ctx, -8.5, -12, time);
      return;
    }
    case 'paloma': {
      // Slumped plaza pigeon with wing bars, orange beak & pink foot
      drawCapsule(ctx, -2, -2.5, -3.5, -0.6, 1.2, '#d46375');
      fillOval(ctx, -0.5, -3.6, 8.8, 3.6, '#96a0b0');
      fillOval(ctx, -1.2, -3.6, 5.2, 2.0, '#727b8c', false);
      ctx.strokeStyle = '#3f4552';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-2.8, -4.8); ctx.lineTo(-2.4, -2.2);
      ctx.moveTo(-0.2, -4.8); ctx.lineTo(0.2, -2.2);
      ctx.stroke();
      fillOval(ctx, 6.2, -3.2, 3.3, 2.6, '#9666b8', false);
      // Head, closed eye & orange beak
      fillOval(ctx, 8.2, -3.0, 2.6, 2.2, '#8892a3', true, 0, 0.95);
      ctx.fillStyle = '#e8a848';
      ctx.beginPath();
      ctx.moveTo(10.5, -3.2); ctx.lineTo(13.2, -2.2); ctx.lineTo(10.5, -1.6);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(7.4, -3.2); ctx.lineTo(9.4, -2.8);
      ctx.stroke();
      drawSpiral(ctx, 7, -10.5, time);
      return;
    }
    case 'cono': {
      // Cracked pothole + crumpled sideways traffic cone with sad eyes!
      fillOval(ctx, 0, -0.5, 11, 3.0, '#4a4854', true, 0, 1.05);
      fillOval(ctx, 0, -0.5, 7.6, 1.8, '#1f1b26', false);
      ctx.save();
      ctx.translate(0, -1.8);
      ctx.rotate(0.22);
      ctx.beginPath();
      ctx.roundRect(-8.5, -3.2, 17, 3.2, 1.5);
      ctx.fillStyle = '#e0661f';
      ctx.fill();
      ctx.lineWidth = 1.15; ctx.strokeStyle = INK; ctx.stroke();
      // Squished accordion cone body
      ctx.beginPath();
      ctx.moveTo(-6.2, -3.0);
      ctx.lineTo(-3.0, -9.2);
      ctx.lineTo(2.4, -9.2);
      ctx.lineTo(6.2, -3.0);
      ctx.closePath();
      ctx.fillStyle = '#f57e2a';
      ctx.fill();
      ctx.stroke();
      // Reflective stripe
      ctx.fillStyle = '#f5f6fa';
      ctx.beginPath();
      ctx.moveTo(-4.4, -5.8); ctx.lineTo(4.4, -5.8);
      ctx.lineTo(4.9, -4.3); ctx.lineTo(-4.9, -4.3);
      ctx.closePath(); ctx.fill();
      // Closed dizzy - - eyes
      ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-3.0, -6.8); ctx.lineTo(-1.0, -6.8);
      ctx.moveTo(1.0, -6.8); ctx.lineTo(3.0, -6.8);
      ctx.stroke();
      ctx.restore();
      return;
    }
    case 'mosquito': {
      ctx.save();
      ctx.translate(0, -5.2);
      ctx.rotate(Math.PI + Math.sin(time * 20) * 0.22);
      // Wings + dangling legs upside-down
      fillOval(ctx, -2, -3.8, 5.2, 2.0, 'rgba(220,240,255,0.75)', true, -0.2, 0.8);
      ctx.strokeStyle = INK; ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-2, 2.0); ctx.lineTo(-3, 5.2);
      ctx.moveTo(1, 2.0); ctx.lineTo(2, 5.2);
      // Needle proboscis
      ctx.moveTo(6.2, -0.4); ctx.lineTo(11.4, 0.8);
      ctx.stroke();
      // Striped abdomen + head
      fillOval(ctx, -1.6, 0, 5.5, 2.5, '#4a4352', true, 0, 1.0);
      fillOval(ctx, 4.6, -0.6, 2.4, 2.2, '#3b3342', true, 0, 1.0);
      fillOval(ctx, 5.2, -0.9, 1.2, 1.2, '#ffe052', true, 0, 0.75);
      ctx.restore();
      drawSpiral(ctx, 6, -12, time);
      return;
    }
    case 'pichicho': {
      // Cute belly-up doggo with short paws sticking up, red bandana & tail!
      drawCapsule(ctx, -8.5, -4.5, -12.0, -2.5, 2.0, '#cc9562');
      // Short bent paws pointing up
      drawCapsule(ctx, -4.2, -6.5, -4.8, -10.2, 2.0, '#cc9562');
      drawCapsule(ctx, 2.0, -6.5, 2.8, -10.2, 2.0, '#cc9562');
      // Body & warm belly
      fillOval(ctx, -1.0, -4.4, 8.8, 3.9, '#cc9562');
      fillOval(ctx, -1.0, -5.8, 5.6, 2.0, '#e6b885', false);
      // Red bandana collar
      fillOval(ctx, 4.8, -4.8, 2.8, 2.4, '#d94141', true, 0.15, 0.95);
      // Head, floppy ear & dizzy X eye
      fillOval(ctx, 8.2, -4.8, 3.9, 3.4, '#cc9562');
      fillOval(ctx, 7.2, -1.8, 1.6, 2.3, '#7a5234', true, 0.3, 0.85);
      fillOval(ctx, 11.4, -4.4, 1.0, 0.9, INK, false);
      ctx.strokeStyle = INK; ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(8.0, -6.2); ctx.lineTo(9.8, -4.8);
      ctx.moveTo(9.8, -6.2); ctx.lineTo(8.0, -4.8);
      ctx.stroke();
      drawDizzyStar(ctx, 8.5, -12.2, 2.4, time * 7);
      return;
    }
    case 'termo': {
      // Spilled animated light-blue water puddle!
      const ripple = Math.sin(time * 12) * 1.6;
      fillOval(ctx, 12, -1.0, 9.8 + ripple * 0.4, 2.3, '#88ccf0', false);
      fillOval(ctx, 14, -1.3, 4.5, 1.0, '#d6f2ff', false);
      // Handle sticking up on top of tipped thermos
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-7.5, -12.2, 7.5, 3.8, 1.6);
      ctx.stroke();
      ctx.strokeStyle = '#475c4a'; ctx.lineWidth = 1.4;
      ctx.stroke();
      // Tipped thermos horizontally
      ctx.beginPath();
      ctx.roundRect(-11, -9.2, 15.5, 8.6, 2.4);
      ctx.fillStyle = '#6c8f70';
      ctx.fill();
      ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
      // Sheen highlight
      ctx.beginPath();
      ctx.roundRect(-9.2, -7.8, 11.8, 2.0, 1.0);
      ctx.fillStyle = '#9cc2a0'; ctx.fill();
      // Sad little dizzy face on side
      ctx.strokeStyle = INK; ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-4.8, -5.6); ctx.lineTo(-3.2, -4.0);
      ctx.moveTo(-3.2, -5.6); ctx.lineTo(-4.8, -4.0);
      ctx.stroke();
      // Steel lid
      fillOval(ctx, 5.2, -4.9, 2.6, 3.6, '#c4ccd6');
      return;
    }
  }
}

export function drawAnimatedEnemy(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  time: number,
): void {
  ctx.save();
  const cx = e.x + e.w * 0.5;
  const by = e.y + e.h;
  ctx.translate(cx, by);
  ctx.scale(e.dir, 1);

  if (!e.alive) {
    drawEnemyKO(ctx, e, time);
    ctx.restore();
    return;
  }

  const flash = e.hitFlash > 0;
  switch (e.kind) {
    case 'carpincho':
      drawCarpincho(ctx, e, time, flash);
      break;
    case 'tero':
      drawTero(ctx, e, flash);
      break;
    case 'paloma':
      drawPaloma(ctx, e, flash);
      break;
    case 'cono':
      drawCono(ctx, e, flash);
      break;
    case 'mosquito':
      drawMosquito(ctx, e, flash);
      break;
    case 'pichicho':
      drawPichicho(ctx, e, flash);
      break;
    case 'termo':
      drawTermo(ctx, e, flash);
      break;
  }

  ctx.restore();
}
