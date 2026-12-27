import { RetroAudio } from './audio';
import { BuenosAiresBackground } from './background';
import { generateBuenosAiresLevel } from './level';
import {
  aabbOverlap,
  clamp,
  computeProgress,
  computeStompScore,
  damp,
  hasGroundAhead,
  isStandingOnlyOnOneWay,
  isStompCollision,
  resolveHorizontalMove,
  resolveVerticalMove,
} from './physics';
import {
  drawCollectible,
  drawEnemy,
  drawNatali,
  drawPlayer,
  drawProp,
  drawTile,
} from './sprites';
import {
  preloadHeroSpriteSheet,
  preloadJuanFullSheets,
  preloadNataliaFullSheets,
  preloadNataliSpriteSheet,
  SPRITE_SCALE,
} from './spriteSheet';
import { pickEnemyDialogue } from './dialogues';
import { applyShopPurchase, createEmptyPowerUps } from './shop';
import {
  clearSavedGame,
  createDefaultSave,
  loadSavedGame,
  persistSavedGame,
} from './storage';
import {
  ABILITY_DURATION,
  Enemy,
  GamePhase,
  getCharacterAbilityBubble,
  getConsumableAbilityGain,
  HudSnapshot,
  INTERNAL_H,
  INTERNAL_W,
  isSolidTile,
  LevelData,
  LevelDef,
  MAX_LIVES,
  MAX_TIME,
  PALETTE,
  PHYSICS,
  Player,
  PLAYER_CROUCH_H,
  PLAYER_STAND_H,
  PlayerAnimState,
  PowerUpId,
  PowerUpState,
  START_LIVES,
  TILE,
  tileKey,
  VictorySnapshot,
  WORLD_LEVELS,
} from './types';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'square' | 'petal' | 'confetti';
}

interface FloatingText {
  active: boolean;
  text: string;
  x: number;
  y: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
}

export class BuenosAiresGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private bg: BuenosAiresBackground;
  private audio = new RetroAudio();
  private level: LevelData;
  private player: Player;

  private phase: GamePhase = 'title';
  private activeLevel: LevelDef = WORLD_LEVELS[0];
  private unlockedUpTo = WORLD_LEVELS.length - 1; // Levels 1-7 open; finale 1-8 unlocks on completing any!
  private completedLevels = new Set<number>();
  private rafId: number | null = null;
  private lastTs = 0;
  private elapsedTime = 0;
  private timeLeft = MAX_TIME;
  private score = 0;
  private bestScore = 0;
  private lives = START_LIVES;
  private stars = 0;
  private heartsCollected = 0;
  private alfajores = 0;
  private combo = 0;
  private comboResetTimer = 0;
  private hitstopTimer = 0;
  private shakeTrauma = 0;
  private camX = 0;
  private petalSpawnTimer = 0;
  private confettiTimer = 0;
  private victoryDelayTimer = 0;
  private lastHudEmit = 0;
  private deathFlashTimer = 0;
  private landTimer = 0;
  private hurtTimer = 0;
  private victorySnapshot: VictorySnapshot | null = null;
  private playerSkin: 'hero' | 'sheet' = 'hero';
  private powerUps: PowerUpState = createEmptyPowerUps();
  private shopReturnPhase: 'worldmap' | 'victory' = 'worldmap';
  private abilityCharge = 0; // 0..100
  private abilityActiveTimer = 0;
  private playerSpeechText = '';
  private playerSpeechTimer = 0;

  // Input states
  private keysHeld = new Set<string>();
  private touchHeld = { left: false, right: false, down: false, jump: false };
  private jumpJustPressed = false;
  private jumpWasDown = false;

  // Pre-allocated zero-GC particle pool
  private particles: Particle[] = Array.from({ length: 180 }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 2,
    color: '#fff',
    life: 0,
    maxLife: 1,
    gravity: 0,
    kind: 'square',
  }));
  private particleCursor = 0;

  private popups: FloatingText[] = Array.from({ length: 18 }, () => ({
    active: false,
    text: '',
    x: 0,
    y: 0,
    vy: -24,
    color: '#fff',
    life: 0,
    maxLife: 0.7,
  }));
  private popupCursor = 0;

  private onHudUpdate: (snap: HudSnapshot) => void;
  private onEndSnapshot: (snap: VictorySnapshot | null) => void;

  private suspended = false;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;

  public setSuspended(suspended: boolean): void {
    this.suspended = suspended;
    if (!suspended) {
      this.lastTs = performance.now();
    }
  }
  private boundVis: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    onEndSnapshot: (snap: VictorySnapshot | null) => void,
    autostart = false,
  ) {
    this.canvas = canvas;
    this.canvas.width = INTERNAL_W * SPRITE_SCALE;
    this.canvas.height = INTERNAL_H * SPRITE_SCALE;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.ctx.setTransform(SPRITE_SCALE, 0, 0, SPRITE_SCALE, 0, 0);
    this.ctx.imageSmoothingEnabled = false;

    this.bg = new BuenosAiresBackground();
    this.onHudUpdate = onHudUpdate;
    this.onEndSnapshot = onEndSnapshot;
    void preloadNataliSpriteSheet();
    void preloadJuanFullSheets();
    void preloadNataliaFullSheets();
    void preloadHeroSpriteSheet();

    const saved = loadSavedGame(WORLD_LEVELS.length);
    this.bestScore = saved.bestScore;
    this.unlockedUpTo = saved.unlockedUpTo;
    this.stars = saved.stars;
    this.lives = saved.lives;
    this.powerUps = saved.powerUps;
    this.playerSkin = saved.playerSkin;
    this.completedLevels = new Set(saved.completedLevels);
    this.activeLevel = WORLD_LEVELS.find((l) => l.id === saved.activeLevelId) ?? WORLD_LEVELS[0];
    this.audio.setMuted(saved.muted);

    this.level = generateBuenosAiresLevel(this.activeLevel.seed, this.activeLevel.id);
    this.bg.setTheme(this.activeLevel.theme);
    this.player = this.createPlayer(this.level.spawnX, this.level.spawnY);

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundBlur = this.clearInputs.bind(this);
    this.boundVis = () => {
      if (document.hidden) this.clearInputs();
    };

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    document.addEventListener('visibilitychange', this.boundVis);

    if (autostart) {
      this.startNewGame();
    } else {
      this.syncBodyState('title');
      this.emitHud(true);
    }

    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private createPlayer(x: number, y: number): Player {
    return {
      x,
      y,
      w: 14,
      h: PLAYER_STAND_H,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      coyoteTimer: PHYSICS.coyoteDuration,
      jumpBufferTimer: 0,
      invulnTimer: 0,
      animDist: 0,
      scaleX: 1,
      scaleY: 1,
      hitFlash: 0,
      celebrating: false,
      celebrateTimer: 0,
      crouching: false,
      dropThroughTimer: 0,
      airJumpsLeft: this.powerUps.doubleJump ? 1 : 0,
      safeX: x,
      safeY: y,
    };
  }

  private syncBodyState(phase: GamePhase) {
    if (typeof document === 'undefined') return;
    document.body.dataset.state =
      phase === 'victory' || phase === 'gameover' ? 'gameover' : phase;
  }

  public getUnlockedUpTo(): number {
    return this.unlockedUpTo;
  }

  public getActiveLevelId(): number {
    return this.activeLevel.id;
  }

  public openWorldMap(): void {
    this.phase = 'worldmap';
    this.clearInputs();
    this.syncBodyState('worldmap');
    this.emitHud(true);
  }

  private persistState(): void {
    persistSavedGame({
      version: 1,
      bestScore: this.bestScore,
      unlockedUpTo: this.unlockedUpTo,
      stars: this.stars,
      lives: this.lives,
      activeLevelId: this.activeLevel.id,
      playerSkin: this.playerSkin,
      powerUps: this.powerUps,
      completedLevels: Array.from(this.completedLevels).sort((a, b) => a - b),
      muted: this.audio.isMuted(),
    });
  }

  public resetSavedProgress(): void {
    clearSavedGame();
    const fresh = createDefaultSave(WORLD_LEVELS.length);
    this.bestScore = fresh.bestScore;
    this.unlockedUpTo = fresh.unlockedUpTo;
    this.stars = fresh.stars;
    this.lives = fresh.lives;
    this.powerUps = fresh.powerUps;
    this.playerSkin = fresh.playerSkin;
    this.completedLevels.clear();
    this.activeLevel = WORLD_LEVELS[0];
    this.audio.setMuted(fresh.muted);
    this.returnToTitle();
  }

  public openShop(returnPhase: 'worldmap' | 'victory'): void {
    this.shopReturnPhase = returnPhase;
    this.phase = 'shop';
    this.clearInputs();
    this.syncBodyState('shop');
    this.emitHud(true);
  }

  public closeShop(): void {
    this.phase = this.shopReturnPhase;
    this.clearInputs();
    this.syncBodyState(this.phase);
    this.emitHud(true);
  }

  public buyShopItem(itemId: PowerUpId): boolean {
    const res = applyShopPurchase(itemId, this.stars, this.lives, this.powerUps);
    if (!res.bought) return false;
    this.stars = res.stars;
    this.lives = res.lives;
    this.powerUps = res.powerUps;
    this.player.airJumpsLeft = this.powerUps.doubleJump ? 1 : 0;
    this.persistState();
    this.audio.powerup();
    this.emitHud(true);
    return true;
  }

  public startNextLevel(): void {
    const next = WORLD_LEVELS.find((l) => l.id === this.activeLevel.id + 1);
    if (next && next.id <= this.unlockedUpTo) {
      this.activeLevel = next;
      this.persistState();
      this.startNewGame(true);
    } else {
      this.openWorldMap();
    }
  }

  public continueFromShop(): void {
    if (this.shopReturnPhase === 'victory') {
      this.startNextLevel();
    } else {
      this.openWorldMap();
    }
  }

  public startLevel(levelId: number): void {
    const found = WORLD_LEVELS.find((l) => l.id === levelId) ?? WORLD_LEVELS[0];
    this.activeLevel = found;
    this.persistState();
    this.startNewGame(true);
  }

  public startNewGame(preserveLives = false): void {
    this.audio.unlock();
    this.bg.setTheme(this.activeLevel.theme);
    this.level = generateBuenosAiresLevel(this.activeLevel.seed, this.activeLevel.id);
    this.player = this.createPlayer(this.level.spawnX, this.level.spawnY);
    this.phase = 'playing';
    this.score = 0;
    this.lives = preserveLives
      ? Math.max(START_LIVES, Math.min(MAX_LIVES, this.lives))
      : START_LIVES;
    this.heartsCollected = 0;
    this.alfajores = 0;
    this.combo = 0;
    this.comboResetTimer = 0;
    this.timeLeft = MAX_TIME;
    this.hitstopTimer = 0;
    this.shakeTrauma = 0;
    this.camX = 0;
    this.victoryDelayTimer = 0;
    this.deathFlashTimer = 0;
    this.landTimer = 0;
    this.hurtTimer = 0;
    this.abilityCharge = 0;
    this.abilityActiveTimer = 0;
    this.playerSpeechText = '';
    this.playerSpeechTimer = 0;
    this.victorySnapshot = null;
    this.clearInputs();
    this.particles.forEach((p) => (p.active = false));
    this.popups.forEach((p) => (p.active = false));
    this.onEndSnapshot(null);
    this.syncBodyState('playing');
    this.emitHud(true);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  public togglePause(): void {
    if (this.phase === 'playing' && !this.player.celebrating) {
      this.phase = 'paused';
      this.clearInputs();
      this.syncBodyState('paused');
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.clearInputs();
      this.syncBodyState('playing');
      this.emitHud(true);
    }
  }

  public returnToTitle(): void {
    this.bg.setTheme('sunset');
    this.level = generateBuenosAiresLevel(20261225, 1);
    this.player = this.createPlayer(this.level.spawnX, this.level.spawnY);
    this.phase = 'title';
    this.camX = 0;
    this.clearInputs();
    this.onEndSnapshot(null);
    this.syncBodyState('title');
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.audio.toggleMute();
    this.persistState();
    this.emitHud(true);
  }

  public togglePlayerSkin(): void {
    this.playerSkin = this.playerSkin === 'hero' ? 'sheet' : 'hero';
    this.persistState();
    this.emitHud(true);
  }

  public activateSpecialAbility(): boolean {
    if (this.phase !== 'playing' || this.player.celebrating || this.abilityCharge < 100) {
      return false;
    }
    const p = this.player;
    this.abilityCharge = 0;
    this.abilityActiveTimer = ABILITY_DURATION;
    this.playerSpeechText = getCharacterAbilityBubble(this.playerSkin);
    this.playerSpeechTimer = 3.4;
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.48);
    this.audio.powerup();

    const isNatalia = this.playerSkin === 'sheet';
    const colors = isNatalia
      ? ['#ff649b', '#ffd1e4', '#fff8ee', '#cca0ef']
      : ['#ffd54a', '#74b9e8', '#fff8ee', '#ff649b'];
    const cx = p.x + p.w * 0.5;
    const cy = p.y + p.h * 0.5;
    this.burstParticles(cx, cy, 18, colors, 130, 120);

    // Natalia's Furia Porteña releases an immediate shockwave clearing nearby enemies!
    if (isNatalia) {
      for (const e of this.level.enemies) {
        if (!e.alive) continue;
        const ex = e.x + e.w * 0.5;
        const ey = e.y + e.h * 0.5;
        if (Math.hypot(ex - cx, ey - cy) <= 145) {
          e.alive = false;
          e.koTimer = 0;
          e.hitFlash = 0.1;
          e.vx = 0;
          this.addScore(150);
          this.burstParticles(ex, ey, 12, colors, 100, 180);
          this.spawnPopup(ex, e.y - 2, '+150', '#ff91b8');
        }
      }
    }

    this.emitHud(true);
    return true;
  }

  public setTouchInput(control: 'left' | 'right' | 'down' | 'jump', pressed: boolean): void {
    if (control === 'jump') {
      if (pressed && !this.touchHeld.jump) {
        this.jumpJustPressed = true;
      }
      this.touchHeld.jump = pressed;
    } else {
      this.touchHeld[control] = pressed;
    }
  }

  public clearInputs(): void {
    this.keysHeld.clear();
    this.touchHeld.left = false;
    this.touchHeld.right = false;
    this.touchHeld.down = false;
    this.touchHeld.jump = false;
    this.jumpJustPressed = false;
    this.jumpWasDown = false;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
    ) {
      e.preventDefault();
    }

    if (this.phase === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        this.startNewGame();
      }
      return;
    }

    if (e.code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }

    if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (e.code === 'KeyR' && !e.repeat && (this.phase === 'playing' || this.phase === 'paused')) {
      this.startNewGame();
      return;
    }

    if (
      (e.code === 'KeyE' || e.code === 'KeyQ' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') &&
      !e.repeat &&
      this.phase === 'playing'
    ) {
      this.activateSpecialAbility();
      return;
    }

    if ((this.phase === 'victory' || this.phase === 'gameover') && !e.repeat) {
      if (e.code === 'Enter' || e.code === 'Space') {
        this.startNewGame();
      }
      return;
    }

    if (!this.keysHeld.has(e.code)) {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        this.jumpJustPressed = true;
      }
      this.keysHeld.add(e.code);
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysHeld.delete(e.code);
  }

  private isLeftHeld(): boolean {
    return (
      this.touchHeld.left ||
      this.keysHeld.has('ArrowLeft') ||
      this.keysHeld.has('KeyA')
    );
  }

  private isRightHeld(): boolean {
    return (
      this.touchHeld.right ||
      this.keysHeld.has('ArrowRight') ||
      this.keysHeld.has('KeyD')
    );
  }

  private isDownHeld(): boolean {
    return (
      this.touchHeld.down ||
      this.keysHeld.has('ArrowDown') ||
      this.keysHeld.has('KeyS')
    );
  }

  private isJumpHeld(): boolean {
    return (
      this.touchHeld.jump ||
      this.keysHeld.has('Space') ||
      this.keysHeld.has('ArrowUp') ||
      this.keysHeld.has('KeyW')
    );
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    color: string,
    size = 2,
    maxLife = 0.55,
    gravity = 240,
    kind: Particle['kind'] = 'square',
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particles.length;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.color = color;
    p.life = 0;
    p.maxLife = maxLife;
    p.gravity = gravity;
    p.kind = kind;
  }

  private burstParticles(
    x: number,
    y: number,
    count: number,
    colors: string[],
    speed = 90,
    gravity = 260,
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.65);
      this.spawnParticle(
        x,
        y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd - 45,
        colors[i % colors.length],
        Math.random() > 0.4 ? 2 : 3,
        0.35 + Math.random() * 0.35,
        gravity,
      );
    }
  }

  private spawnPopup(x: number, y: number, text: string, color = '#fff8ee'): void {
    const ft = this.popups[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % this.popups.length;
    ft.active = true;
    ft.text = text;
    ft.x = x;
    ft.y = y;
    ft.vy = -26;
    ft.color = color;
    ft.life = 0;
    ft.maxLife = 0.78;
  }

  private addScore(points: number): void {
    this.score += points;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.persistState();
    }
  }

  private loop = (ts: number): void => {
    if (this.suspended) {
      this.lastTs = ts;
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = clamp(rawDt, 0, PHYSICS.maxDt);

    this.elapsedTime += dt;
    this.updateAmbientParticles(dt);

    if (this.phase === 'title') {
      // Atmospheric gentle live-world pan across the opening Buenos Aires plaza
      this.camX = 24 + Math.sin(this.elapsedTime * 0.24) * 24;
      this.updateTitleEnemies(dt);
      this.updateParticles(dt);
    } else if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.2);
      } else {
        this.updatePlaying(dt);
      }
      this.updateParticles(dt);
      this.updatePopups(dt);
    } else if (this.phase === 'victory') {
      this.confettiTimer -= dt;
      if (this.confettiTimer <= 0) {
        this.spawnConfettiBurst();
        this.confettiTimer = 0.14;
      }
      this.updateParticles(dt);
      this.updatePopups(dt);
    }

    if (this.phase !== 'worldmap' && this.phase !== 'shop') {
      this.render();
    }
    this.jumpJustPressed = false;
    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateAmbientParticles(dt: number): void {
    // Soft drifting lilac jacarandá petals across Buenos Aires sunset!
    this.petalSpawnTimer -= dt;
    if (this.petalSpawnTimer <= 0) {
      this.petalSpawnTimer = 0.35 + Math.random() * 0.4;
      this.spawnParticle(
        this.camX + Math.random() * (INTERNAL_W + 40),
        -4,
        -12 - Math.random() * 14,
        16 + Math.random() * 14,
        Math.random() > 0.4 ? '#cca0ef' : '#e6beff',
        2,
        7.5,
        0,
        'petal',
      );
    }
  }

  private spawnConfettiBurst(): void {
    const colors = ['#ff649b', '#ffd54a', '#74b9e8', '#ffffff', '#cca0ef'];
    for (let i = 0; i < 6; i++) {
      this.spawnParticle(
        this.camX + Math.random() * INTERNAL_W,
        -4,
        (Math.random() - 0.5) * 40,
        45 + Math.random() * 55,
        colors[Math.floor(Math.random() * colors.length)],
        3,
        4.2,
        18,
        'confetti',
      );
    }
  }

  private updatePlaying(dt: number): void {
    const p = this.player;

    // Decay feedback timers
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.8);
    this.deathFlashTimer = Math.max(0, this.deathFlashTimer - dt);
    this.landTimer = Math.max(0, this.landTimer - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    if (this.abilityActiveTimer > 0) {
      this.abilityActiveTimer = Math.max(0, this.abilityActiveTimer - dt);
      if (Math.random() < 0.35) {
        const sparkColor = this.playerSkin === 'sheet' ? '#ff649b' : '#ffd54a';
        this.spawnParticle(
          p.x + p.w * 0.5 + (Math.random() - 0.5) * 14,
          p.y + Math.random() * p.h,
          (Math.random() - 0.5) * 28,
          -20 - Math.random() * 24,
          sparkColor,
          2,
          0.32,
          10,
          'square',
        );
      }
    }
    if (this.playerSpeechTimer > 0) {
      this.playerSpeechTimer = Math.max(0, this.playerSpeechTimer - dt);
    }
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.scaleX = damp(p.scaleX, 1, 14, dt);
    p.scaleY = damp(p.scaleY, 1, 14, dt);

    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.combo = 0;
    }

    // Update bouncing `?` / brick tile meta
    this.level.tileMeta.forEach((meta) => {
      if (meta.bumpOffset !== 0 || meta.bumpVel !== 0) {
        meta.bumpVel += 260 * dt;
        meta.bumpOffset += meta.bumpVel * dt;
        if (meta.bumpOffset >= 0) {
          meta.bumpOffset = 0;
          meta.bumpVel = 0;
        }
      }
      if (meta.hitFlash > 0) meta.hitFlash = Math.max(0, meta.hitFlash - dt);
    });

    // If celebrating with Natali, run short joyful cutscene!
    if (p.celebrating) {
      p.celebrateTimer += dt;
      const targetX = this.level.goal.nataliX - 24;
      if (Math.abs(p.x - targetX) > 2) {
        p.facing = p.x < targetX ? 1 : -1;
        p.vx = p.facing * 72;
        p.x += p.vx * dt;
        p.animDist += Math.abs(p.vx * dt);
      } else {
        p.vx = 0;
        p.facing = 1;
      }
      this.confettiTimer -= dt;
      if (this.confettiTimer <= 0) {
        this.spawnConfettiBurst();
        this.confettiTimer = 0.12;
      }
      const targetCam = clamp(this.level.goal.nataliX - INTERNAL_W * 0.62, 0, this.level.cols * TILE - INTERNAL_W);
      this.camX = damp(this.camX, targetCam, 4, dt);

      this.victoryDelayTimer -= dt;
      if (this.victoryDelayTimer <= 0) {
        this.phase = 'victory';
        this.victorySnapshot = {
          score: this.score,
          bestScore: this.bestScore,
          stars: this.stars,
          timeUsed: Math.max(1, Math.round(MAX_TIME - this.timeLeft)),
          livesLeft: this.lives,
          progress: 1,
        };
        this.onEndSnapshot(this.victorySnapshot);
        this.syncBodyState('victory');
        this.emitHud(true);
      }
      return;
    }

    // Countdown timer
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0) {
      this.triggerGameOver();
      return;
    }

    // Crouch handling — on one-way platforms, crouching immediately drops you down!
    const down = this.isDownHeld();
    if (p.onGround && down && isStandingOnlyOnOneWay(this.level.tiles, p)) {
      if (p.crouching) {
        const standTop = p.y - (PLAYER_STAND_H - p.h);
        if (this.canPlayerStand(p.x, standTop, p.w)) {
          p.y = standTop;
          p.h = PLAYER_STAND_H;
          p.crouching = false;
        }
      }
      p.dropThroughTimer = 0.24;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.vy = 72;
      p.y += 4;
      p.scaleX = 0.9;
      p.scaleY = 1.1;
    } else if (p.onGround && down) {
      if (!p.crouching) {
        p.crouching = true;
        p.y += p.h - PLAYER_CROUCH_H;
        p.h = PLAYER_CROUCH_H;
        p.scaleX = 1.08;
        p.scaleY = 0.94;
      }
    } else if (p.crouching && (!down || !p.onGround)) {
      const standTop = p.y - (PLAYER_STAND_H - p.h);
      if (this.canPlayerStand(p.x, standTop, p.w)) {
        p.y = standTop;
        p.h = PLAYER_STAND_H;
        p.crouching = false;
      }
    }

    // Player horizontal movement
    const left = this.isLeftHeld();
    const right = this.isRightHeld();
    const inputDir = p.crouching ? 0 : (right ? 1 : 0) - (left ? 1 : 0);
    const abilityBoost = this.abilityActiveTimer > 0 ? (this.playerSkin === 'hero' ? 1.32 : 1.24) : 1;
    const speedMult = (this.powerUps.speed ? 1.25 : 1) * abilityBoost;
    const maxSpeed = PHYSICS.maxSpeed * speedMult;
    const accel = (p.onGround ? PHYSICS.moveAccel : PHYSICS.airAccel) * (this.powerUps.speed || this.abilityActiveTimer > 0 ? 1.18 : 1);

    if (p.crouching && ((right ? 1 : 0) - (left ? 1 : 0)) !== 0) {
      p.facing = ((right ? 1 : 0) - (left ? 1 : 0)) as 1 | -1;
    }

    if (inputDir !== 0) {
      p.facing = inputDir as 1 | -1;
      p.vx = clamp(p.vx + inputDir * accel * dt, -maxSpeed, maxSpeed);
      if (this.powerUps.speed && p.onGround && Math.random() < 0.25) {
        this.spawnParticle(p.x + p.w * 0.5 - p.facing * 5, p.y + p.h - 2, -p.facing * 24, -12, '#ffd54a', 2, 0.24, 20, 'square');
      }
    } else {
      const decel = p.onGround ? PHYSICS.friction * (p.crouching ? 0.72 : 1) : PHYSICS.friction * 0.3;
      if (Math.abs(p.vx) <= decel * dt) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * decel * dt;
    }

    // Coyote time & jump buffer
    if (p.onGround) {
      p.coyoteTimer = PHYSICS.coyoteDuration;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }
    if (this.jumpJustPressed) {
      p.jumpBufferTimer = PHYSICS.jumpBufferDuration;
    } else {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    // Decay drop-through one-way timer
    if (p.dropThroughTimer > 0) p.dropThroughTimer = Math.max(0, p.dropThroughTimer - dt);

    // Execute jump OR drop down through one-way platforms (↓ + Saltar!)
    if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
      const standingOnOneWay =
        this.level.tiles[Math.floor((p.y + p.h + 2) / TILE)]?.[Math.floor((p.x + p.w * 0.5) / TILE)];
      if (down && (standingOnOneWay === 'scaffold' || standingOnOneWay === 'platform_stone')) {
        p.dropThroughTimer = 0.24;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.vy = 60;
        p.y += 4;
      } else {
        if (p.crouching) {
          const standTop = p.y - (PLAYER_STAND_H - p.h);
          if (this.canPlayerStand(p.x, standTop, p.w)) {
            p.y = standTop;
            p.h = PLAYER_STAND_H;
            p.crouching = false;
          }
        }
        p.vy = PHYSICS.jumpVel;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.scaleX = 0.84;
        p.scaleY = 1.18;
        this.audio.jump();
        this.burstParticles(p.x + p.w * 0.5, p.y + p.h, 5, ['#fff4dc', '#d5c7b8'], 38, 90);
      }
    } else if (this.jumpJustPressed && p.airJumpsLeft > 0 && !p.onGround) {
      // Mid-air Double Jump power-up!
      p.airJumpsLeft -= 1;
      p.vy = PHYSICS.jumpVel * 0.9;
      p.jumpBufferTimer = 0;
      p.scaleX = 0.86;
      p.scaleY = 1.18;
      this.audio.jump();
      this.burstParticles(p.x + p.w * 0.5, p.y + p.h, 8, ['#c38ef5', '#fff4dc', '#ff649b'], 65, 110);
    }

    // Variable jump height cut on early release
    const jumpDown = this.isJumpHeld();
    if (!jumpDown && this.jumpWasDown && p.vy < -70) {
      p.vy *= PHYSICS.jumpCutFactor;
    }
    this.jumpWasDown = jumpDown;

    // Gravity
    p.vy = Math.min(PHYSICS.maxFall, p.vy + PHYSICS.gravity * dt);

    // Move horizontally
    const hRes = resolveHorizontalMove(
      this.level.tiles,
      p,
      p.vx,
      dt,
      this.level.cols * TILE - 16,
    );
    p.x = hRes.x;
    p.vx = hRes.vx;

    // Move vertically
    const wasOnGround = p.onGround;
    const vRes = resolveVerticalMove(
      this.level.tiles,
      p,
      p.vy,
      dt,
      p.dropThroughTimer > 0,
    );
    p.y = vRes.y;
    p.vy = vRes.vy;
    p.onGround = vRes.onGround;

    if (p.onGround) {
      p.airJumpsLeft = this.powerUps.doubleJump ? 1 : 0;
      p.animDist += Math.abs(p.vx * dt);
      if (!wasOnGround) {
        p.scaleX = 1.24;
        p.scaleY = 0.76;
        this.landTimer = 0.11;
        this.burstParticles(p.x + p.w * 0.5, p.y + p.h, 4, ['#e6d6bc', '#fff4dc'], 28, 70);
      }
      // Track last safe ground coordinate for pothole respawn
      const belowLeft = hasGroundAhead(this.level.tiles, p.x + 2, p.y + p.h);
      const belowRight = hasGroundAhead(this.level.tiles, p.x + p.w - 2, p.y + p.h);
      if (belowLeft && belowRight) {
        p.safeX = p.x;
        p.safeY = p.y;
      }
    }

    // Handle ceiling bump (`?` block or breakable brick!)
    if (vRes.hitCeilingTile) {
      this.handleBlockHit(vRes.hitCeilingTile.col, vRes.hitCeilingTile.row);
    }

    // Fall into a pit / abyss
    if (p.y > INTERNAL_H + 34) {
      this.damagePlayer(true);
      return;
    }

    // Update collectibles
    this.updateCollectibles(dt);

    // Update all 7 Argentine enemies
    this.updateEnemies(dt);

    // Check Goal Flag / Natali arrival!
    if (!this.level.goal.reached && p.x + p.w >= this.level.goal.flagX - 8) {
      this.triggerVictory();
    }

    // Camera smooth follow with slight lookahead
    const lookAhead = p.facing * 36;
    const targetCam = clamp(
      p.x + lookAhead - INTERNAL_W * 0.36,
      0,
      this.level.cols * TILE - INTERNAL_W,
    );
    this.camX = damp(this.camX, targetCam, 6.5, dt);

    // Throttled HUD emit
    if (this.elapsedTime - this.lastHudEmit > 0.1) {
      this.emitHud(false);
    }
  }

  private handleBlockHit(col: number, row: number): void {
    const kind = this.level.tiles[row]?.[col];
    if (!kind) return;
    const bx = col * TILE + 8;
    const by = row * TILE;

    if (kind === 'question') {
      const key = tileKey(col, row);
      const meta = this.level.tileMeta.get(key) ?? {
        reward: 'star' as const,
        bumpOffset: 0,
        bumpVel: 0,
        hitFlash: 0,
      };
      this.level.tiles[row][col] = 'used';
      meta.bumpVel = -115;
      meta.hitFlash = 0.15;
      this.level.tileMeta.set(key, meta);

      const reward = meta.reward ?? 'star';
      this.audio.bump();
      this.burstParticles(bx, by, 8, ['#ffd94e', '#fff6b0', '#ff649b'], 75, 160);

      // Spawn reward bouncing smoothly out of block
      this.level.collectibles.push({
        id: Math.floor(Math.random() * 1e9),
        kind: reward,
        x: col * TILE + 2,
        y: (row - 1) * TILE,
        baseY: (row - 1) * TILE,
        vx: reward === 'heart' ? 0 : 0,
        vy: -135,
        collected: false,
        spawnedFromBlock: true,
        bobPhase: 0,
        life: 0,
      });
      this.addScore(50);
    } else if (kind === 'brick' || kind === 'brick_cracked') {
      this.level.tiles[row][col] = 'empty';
      this.audio.blockBreak();
      this.hitstopTimer = PHYSICS.hitstopBreak;
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.35);
      this.burstParticles(bx, by + 8, 12, ['#ba643f', '#e39162', '#874025'], 115, 340);
      this.addScore(50);
    } else {
      this.audio.bump();
    }
  }

  private updateCollectibles(dt: number): void {
    const p = this.player;
    for (const item of this.level.collectibles) {
      if (item.collected) continue;
      item.life += dt;
      if (item.spawnedFromBlock) {
        item.vy += 360 * dt;
        item.y += item.vy * dt;
        if (item.y >= item.baseY - 4 && item.vy > 0) {
          item.y = item.baseY - 4;
          item.vy = 0;
          item.spawnedFromBlock = false;
        }
      } else {
        item.y = item.baseY + Math.sin(this.elapsedTime * 4.2 + item.bobPhase) * 2.5;
      }

      // Magnet power-up gently pulls nearby collectibles toward player!
      if (this.powerUps.magnet && !item.spawnedFromBlock) {
        const px = p.x + p.w * 0.5;
        const py = p.y + p.h * 0.5;
        const ix = item.x + 6;
        const iy = item.y + 6;
        const dx = px - ix;
        const dy = py - iy;
        const dist = Math.hypot(dx, dy);
        if (dist > 2 && dist < 78) {
          const pull = 195 * dt;
          item.x += (dx / dist) * pull;
          item.baseY += (dy / dist) * pull;
          item.y = item.baseY;
        }
      }

      if (aabbOverlap(p, { x: item.x, y: item.y, w: 12, h: 12 })) {
        item.collected = true;
        if (item.kind === 'star') {
          this.stars += 1;
          this.persistState();
          this.addScore(100);
          this.audio.star();
          this.spawnPopup(item.x + 6, item.y, '+100', '#ffd54a');
          this.burstParticles(item.x + 6, item.y + 6, 7, ['#ffd54a', '#fff6b0'], 70, 120);
        } else if (item.kind === 'heart') {
          this.heartsCollected += 1;
          if (this.lives < MAX_LIVES) {
            this.lives += 1;
            this.spawnPopup(item.x + 6, item.y, '+1 ♥', '#ff649b');
          } else {
            this.addScore(250);
            this.spawnPopup(item.x + 6, item.y, '+250', '#ff649b');
          }
          this.audio.heart();
          this.burstParticles(item.x + 6, item.y + 6, 10, ['#ff649b', '#ffb3ce', '#ffffff'], 85, 110);
        } else {
          // Alfajor, mate, pastelito! Charge special ability bar too!
          this.alfajores += 1;
          this.addScore(200);
          const prevCharge = this.abilityCharge;
          this.abilityCharge = Math.min(100, this.abilityCharge + getConsumableAbilityGain(item.kind));
          this.audio.powerup();
          const becameReady = prevCharge < 100 && this.abilityCharge >= 100;
          const label = becameReady
            ? '¡HABILIDAD!'
            : item.kind === 'mate'
              ? 'MATE +200'
              : item.kind === 'alfajor'
                ? 'ALFAJOR!'
                : 'RICOO!';
          this.spawnPopup(item.x + 6, item.y, label, becameReady ? '#ff91b8' : '#ffe066');
          this.burstParticles(item.x + 6, item.y + 6, becameReady ? 14 : 9, ['#ffd54a', '#fff4dc', '#79d18c'], 80, 140);
        }
        this.emitHud(true);
      }
    }
  }

  private updateEnemies(dt: number): void {
    const p = this.player;

    for (const e of this.level.enemies) {
      e.animTime += dt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      if (!e.alive) {
        e.koTimer += dt;
        continue;
      }

      // Skip simulation far off-screen
      if (Math.abs(e.x - this.camX - INTERNAL_W * 0.5) > INTERNAL_W * 1.15) continue;

      const distToPlayerX = p.x - e.x;
      const absDistX = Math.abs(distToPlayerX);
      const absDistY = Math.abs(p.y - e.y);

      // Charming Argentine speech-bubble trigger when player spots the enemy!
      if (e.speechTimer && e.speechTimer > 0) {
        e.speechTimer = Math.max(0, e.speechTimer - dt);
      }
      if (absDistX < 138 && absDistY < 84 && !e.speechShown) {
        e.speechText = pickEnemyDialogue(e.kind, e.id);
        e.speechTimer = 2.6;
        e.speechShown = true;
      } else if (absDistX > 260 && e.speechShown) {
        e.speechShown = false;
      }

      this.stepEnemyAI(e, dt, distToPlayerX, absDistX, absDistY);
      this.spawnEnemyAmbientParticles(e, dt);

      // Collision with player (active special ability harmlessly knocks out enemies!)
      if (this.abilityActiveTimer > 0 && aabbOverlap(p, e)) {
        e.alive = false;
        e.koTimer = 0;
        e.hitFlash = 0.1;
        e.vx = 0;
        this.addScore(150);
        this.audio.stomp(2);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.25);
        this.burstParticles(
          e.x + e.w * 0.5,
          e.y + e.h * 0.5,
          12,
          this.playerSkin === 'sheet' ? ['#ff649b', '#ffd1e4', '#fff'] : ['#ffd54a', '#74b9e8', '#fff'],
          105,
          180,
        );
        this.spawnPopup(e.x + e.w * 0.5, e.y - 2, '+150', '#ffd54a');
        this.emitHud(true);
      } else if (p.invulnTimer <= 0 && aabbOverlap(p, e)) {
        if (isStompCollision(p, e)) {
          // Stomp enemy!
          e.alive = false;
          e.koTimer = 0;
          e.hitFlash = 0.08;
          e.vx = 0;
          this.combo += 1;
          this.comboResetTimer = 2.0;
          const pts = computeStompScore(this.combo);
          this.addScore(pts);
          p.vy = PHYSICS.stompBounceVel;
          p.scaleX = 0.86;
          p.scaleY = 1.18;
          this.hitstopTimer = PHYSICS.hitstopHeavy;
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.42);
          this.audio.stomp(this.combo);
          this.burstParticles(
            e.x + e.w * 0.5,
            e.y + e.h * 0.5,
            12,
            ['#fff4dc', '#ffd54a', '#ff649b'],
            95,
            210,
          );
          this.spawnPopup(
            e.x + e.w * 0.5,
            e.y - 2,
            this.combo > 1 ? `+${pts} x${this.combo}` : `+${pts}`,
            this.combo > 1 ? '#ffd54a' : '#fff8ee',
          );
          this.emitHud(true);
        } else {
          this.damagePlayer(false);
        }
      }
    }
  }

  private stepEnemyAI(
    e: Enemy,
    dt: number,
    distToPlayerX: number,
    absDistX: number,
    absDistY: number,
  ): void {
    switch (e.kind) {
      case 'mosquito': {
        e.x += e.dir * 32 * dt;
        if (e.x <= e.minX) e.dir = 1;
        if (e.x >= e.maxX) e.dir = -1;
        e.y = e.baseY + Math.sin(e.animTime * 4.2) * 10;
        return;
      }

      case 'cono': {
        // Pothole traffic cone: pops out with steam telegraph when player approaches!
        e.stateTimer -= dt;
        if (e.state === 'patrol' && absDistX < 84 && absDistY < 56) {
          e.state = 'telegraph';
          e.stateTimer = 0.48;
          this.audio.telegraph();
        } else if (e.state === 'telegraph' && e.stateTimer <= 0) {
          e.state = 'action';
          e.stateTimer = 1.25;
          e.dir = distToPlayerX < 0 ? -1 : 1;
          e.vy = -110;
        } else if (e.state === 'action') {
          if (e.stateTimer <= 0) {
            e.state = 'patrol';
            e.vx = 0;
          } else {
            const hop = Math.sin(e.animTime * 10);
            e.x += (hop > 0 ? e.dir * 22 : 0) * dt;
            e.x = clamp(e.x, e.baseX - 24, e.baseX + 24);
          }
        }
        return;
      }

      case 'paloma': {
        // Gentle plaza pigeon alternates pecking seeds and little walks
        e.stateTimer -= dt;
        if (e.state === 'patrol') {
          this.moveGroundEnemy(e, 22, dt);
          if (e.stateTimer <= 0) {
            e.state = 'idle';
            e.stateTimer = 1.3;
          }
        } else {
          if (e.stateTimer <= 0) {
            e.state = 'patrol';
            e.stateTimer = 1.7;
            e.dir = e.dir === 1 ? -1 : 1;
          }
        }
        return;
      }

      case 'tero':
      case 'pichicho':
      case 'termo': {
        // Telegraph-then-charge Argentine enemies with generous cooldowns!
        const baseSpd = e.kind === 'pichicho' ? 34 : e.kind === 'tero' ? 32 : 30;
        const chargeSpd = e.kind === 'pichicho' ? 68 : e.kind === 'tero' ? 64 : 58;
        e.stateTimer -= dt;

        if (e.state === 'patrol') {
          this.moveGroundEnemy(e, baseSpd, dt);
          if (absDistX < 80 && absDistY < 42 && e.stateTimer <= 0) {
            e.dir = distToPlayerX < 0 ? -1 : 1;
            e.state = 'telegraph';
            e.stateTimer = 0.45;
            this.audio.telegraph();
          }
        } else if (e.state === 'telegraph') {
          if (e.stateTimer <= 0) {
            e.state = 'action';
            e.stateTimer = 0.65;
          }
        } else {
          this.moveGroundEnemy(e, chargeSpd, dt);
          if (e.stateTimer <= 0) {
            e.state = 'patrol';
            e.stateTimer = 2.6;
          }
        }
        return;
      }

      case 'carpincho': {
        // Chill skateboarder gliding smoothly between edges
        this.moveGroundEnemy(e, 42, dt);
        return;
      }
    }
  }

  private moveGroundEnemy(e: Enemy, speed: number, dt: number): void {
    const nextX = e.x + e.dir * speed * dt;
    const probeX = e.dir === 1 ? nextX + e.w + 2 : nextX - 2;
    const wallRow = Math.floor((e.y + e.h * 0.5) / TILE);
    const probeCol = Math.floor(probeX / TILE);
    const hitWall = isSolidTile(this.level.tiles[wallRow]?.[probeCol] ?? 'empty');
    const hasFloor = hasGroundAhead(this.level.tiles, probeX, e.y + e.h);

    if (hitWall || !hasFloor || nextX <= e.minX || nextX >= e.maxX) {
      e.dir = e.dir === 1 ? -1 : 1;
    } else {
      e.x = nextX;
    }
  }

  private canPlayerStand(x: number, topY: number, w: number): boolean {
    const leftCol = Math.floor((x + 1) / TILE);
    const rightCol = Math.floor((x + w - 1) / TILE);
    const topRow = Math.floor(topY / TILE);
    if (topRow < 0) return true;
    for (let c = leftCol; c <= rightCol; c++) {
      if (isSolidTile(this.level.tiles[topRow]?.[c] ?? 'empty')) {
        return false;
      }
    }
    return true;
  }

  private updateTitleEnemies(dt: number): void {
    for (const e of this.level.enemies) {
      if (e.x < this.camX - 40 || e.x > this.camX + INTERNAL_W + 40) continue;
      e.animTime += dt;
      if (e.kind === 'carpincho') {
        this.moveGroundEnemy(e, 34, dt);
      } else if (e.kind === 'paloma') {
        e.stateTimer -= dt;
        if (e.state === 'patrol') {
          this.moveGroundEnemy(e, 18, dt);
          if (e.stateTimer <= 0) {
            e.state = 'idle';
            e.stateTimer = 1.25;
          }
        } else if (e.stateTimer <= 0) {
          e.state = 'patrol';
          e.stateTimer = 1.7;
          e.dir = e.dir === 1 ? -1 : 1;
        }
      } else if (e.kind === 'mosquito') {
        e.y = e.baseY + Math.sin(e.animTime * 4.5) * 10;
      }
      this.spawnEnemyAmbientParticles(e, dt);
    }
  }

  private spawnEnemyAmbientParticles(e: Enemy, dt: number): void {
    if (e.x < this.camX - 24 || e.x > this.camX + INTERNAL_W + 24) return;
    const cx = e.x + e.w * 0.5;
    const by = e.y + e.h;

    if (e.kind === 'carpincho') {
      // Soft rolling street dust behind skateboard wheels
      if (Math.random() < dt * 7.5) {
        this.spawnParticle(
          cx - e.dir * 12,
          by - 2 - Math.random() * 2,
          -e.dir * (10 + Math.random() * 14),
          -6 - Math.random() * 10,
          Math.random() > 0.45 ? '#f5ead6' : '#d6c6b0',
          2,
          0.32 + Math.random() * 0.16,
          12,
        );
      }
    } else if (e.kind === 'paloma' && e.state === 'idle') {
      // Tiny golden seed crumbs flicked while pecking!
      if (Math.random() < dt * 4.5) {
        this.spawnParticle(
          cx + e.dir * 9,
          by - 2,
          e.dir * (6 + Math.random() * 12),
          -26 - Math.random() * 18,
          '#f5c74c',
          1.5,
          0.38,
          180,
        );
      }
    } else if (e.kind === 'termo' && (e.state === 'telegraph' || e.state === 'action')) {
      // Hot rising white steam puffs from the Stanley lid
      if (Math.random() < dt * 11) {
        this.spawnParticle(
          cx + (Math.random() - 0.5) * 4,
          by - 24,
          (Math.random() - 0.5) * 10,
          -24 - Math.random() * 16,
          'rgba(255, 250, 240, 0.9)',
          2.2,
          0.45,
          -18,
        );
      }
    } else if (e.kind === 'cono' && e.state === 'telegraph') {
      // Warning steam puffs from both sides of the angry cone
      if (Math.random() < dt * 12) {
        const side = Math.random() > 0.5 ? 1 : -1;
        this.spawnParticle(
          cx + side * 8,
          by - 15,
          side * (16 + Math.random() * 12),
          -18 - Math.random() * 14,
          '#fff6e8',
          2.2,
          0.38,
          -12,
        );
      }
    } else if ((e.kind === 'tero' || e.kind === 'pichicho') && e.state === 'action') {
      // Energetic footstep dust puffs during charge!
      if (Math.random() < dt * 10) {
        this.spawnParticle(
          cx - e.dir * 6,
          by - 2,
          -e.dir * (10 + Math.random() * 12),
          -10 - Math.random() * 12,
          '#ede1cf',
          2,
          0.3,
          28,
        );
      }
    } else if (e.kind === 'mosquito') {
      // Faint shimmering wing-buzz trail speck
      if (Math.random() < dt * 5.5) {
        this.spawnParticle(
          cx - e.dir * 10,
          e.y + e.h * 0.5 + (Math.random() - 0.5) * 5,
          -e.dir * 6,
          (Math.random() - 0.5) * 6,
          'rgba(235, 246, 255, 0.85)',
          1.5,
          0.28,
          0,
        );
      }
    }
  }

  private damagePlayer(fellInPit: boolean): void {
    const p = this.player;
    // Escudo Celeste power-up absorbs 1 enemy hit!
    if (!fellInPit && this.powerUps.shield) {
      this.powerUps.shield = false;
      this.persistState();
      p.invulnTimer = PHYSICS.invulnDuration;
      this.hurtTimer = 0.34;
      p.vy = -185;
      p.vx = -p.facing * 95;
      this.hitstopTimer = PHYSICS.hitstopBreak;
      this.shakeTrauma = 0.45;
      this.audio.powerup();
      this.burstParticles(p.x + p.w * 0.5, p.y + p.h * 0.5, 16, ['#74b9e8', '#d9f2ff', '#ffffff'], 115, 180);
      this.spawnPopup(p.x + 7, p.y - 8, 'ESCUDO!', '#74b9e8');
      this.emitHud(true);
      return;
    }

    this.lives -= 1;
    this.combo = 0;
    this.hitstopTimer = PHYSICS.hitstopHeavy;
    this.shakeTrauma = 0.75;
    this.deathFlashTimer = 0.25;
    this.audio.hurt();
    this.burstParticles(p.x + p.w * 0.5, p.y + p.h * 0.5, 16, ['#ff649b', '#fff4dc', '#ffd54a'], 110, 220);

    if (this.lives <= 0) {
      this.triggerGameOver();
      return;
    }

    p.invulnTimer = PHYSICS.invulnDuration;
    p.hitFlash = 0.06;
    if (fellInPit) {
      p.x = p.safeX;
      p.y = Math.min(p.safeY - 12, 160);
      p.vx = 0;
      p.vy = -80;
    } else {
      this.hurtTimer = 0.42;
      p.vy = -175;
      p.vx = -p.facing * 95;
    }
    this.spawnPopup(p.x + 7, p.y - 6, '-1 ♥', '#ff649b');
    this.emitHud(true);
  }

  private triggerGameOver(): void {
    this.phase = 'gameover';
    this.audio.gameover();
    this.victorySnapshot = {
      score: this.score,
      bestScore: this.bestScore,
      stars: this.stars,
      timeUsed: Math.round(MAX_TIME - this.timeLeft),
      livesLeft: 0,
      progress: computeProgress(this.player.x, this.level.spawnX, this.level.goal.nataliX),
    };
    this.clearInputs();
    this.onEndSnapshot(this.victorySnapshot);
    this.syncBodyState('gameover');
    this.emitHud(true);
  }

  private triggerVictory(): void {
    this.level.goal.reached = true;
    this.player.celebrating = true;
    this.player.celebrateTimer = 0;
    this.player.vx = 0;
    this.victoryDelayTimer = 1.65;
    this.completedLevels.add(this.activeLevel.id);
    if (this.unlockedUpTo < WORLD_LEVELS.length) {
      this.unlockedUpTo = WORLD_LEVELS.length;
    }
    this.addScore(1000 + Math.round(this.timeLeft) * 5);
    this.persistState();
    this.audio.victoryFanfare();
    this.spawnPopup(this.level.goal.nataliX, this.level.goal.nataliY - 18, 'TE AMO ♥', '#ff649b');
    this.burstParticles(this.level.goal.nataliX, this.level.goal.nataliY, 24, ['#ff649b', '#ffd54a', '#74b9e8', '#fff'], 140, 120);
    this.emitHud(true);
  }

  private updateParticles(dt: number): void {
    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life += dt;
      if (pt.life >= pt.maxLife || pt.y > INTERNAL_H + 16) {
        pt.active = false;
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'petal' || pt.kind === 'confetti') {
        pt.x += Math.sin(this.elapsedTime * 4 + pt.life * 6) * 16 * dt;
      }
    }
  }

  private updatePopups(dt: number): void {
    for (const ft of this.popups) {
      if (!ft.active) continue;
      ft.life += dt;
      if (ft.life >= ft.maxLife) {
        ft.active = false;
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
    }
  }

  private emitHud(force: boolean): void {
    if (!force && (this.phase !== 'playing' || this.elapsedTime - this.lastHudEmit < 0.12)) return;
    this.lastHudEmit = this.elapsedTime;
    this.onHudUpdate({
      phase: this.phase,
      score: this.score,
      bestScore: this.bestScore,
      lives: this.lives,
      stars: this.stars,
      heartsCollected: this.heartsCollected,
      alfajores: this.alfajores,
      timeLeft: Math.ceil(this.timeLeft),
      muted: this.audio.isMuted(),
      progress: computeProgress(this.player.x, this.level.spawnX, this.level.goal.nataliX),
      combo: this.combo,
      isTouchHint:
        typeof window !== 'undefined' &&
        ('ontouchstart' in window || navigator.maxTouchPoints > 0),
      playerSkin: this.playerSkin,
      levelId: this.activeLevel.id,
      levelCode: this.activeLevel.code,
      levelName: this.activeLevel.name,
      powerUps: { ...this.powerUps },
      shopReturnPhase: this.shopReturnPhase,
      abilityCharge: this.abilityCharge,
      abilityActive: this.abilityActiveTimer > 0,
      abilityTimeLeft: this.abilityActiveTimer,
    });
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.setTransform(SPRITE_SCALE, 0, 0, SPRITE_SCALE, 0, 0);
    ctx.imageSmoothingEnabled = false;

    const shakeMag = this.shakeTrauma * this.shakeTrauma * 5.5;
    const sx = shakeMag > 0.1 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
    const sy = shakeMag > 0.1 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
    const drawCamX = Math.floor(this.camX + sx);

    // 1. 3-Layer Parallax Buenos Aires Sunset Background
    this.bg.render(ctx, drawCamX, this.elapsedTime, Math.max(1, this.level.cols * TILE - INTERNAL_W));

    ctx.save();
    ctx.translate(-drawCamX, Math.floor(sy));

    // 2. Background Props (kioscos, jacarandás, faroles, parada, subte, flags)
    for (const prop of this.level.props) {
      if (prop.x < drawCamX - 90 || prop.x > drawCamX + INTERNAL_W + 90) continue;
      drawProp(ctx, prop, this.elapsedTime);
    }

    // 3. Visible Level Tiles (+ receding shadow inside street gaps/baches)
    const startCol = Math.max(0, Math.floor(drawCamX / TILE) - 1);
    const endCol = Math.min(this.level.cols - 1, Math.ceil((drawCamX + INTERNAL_W) / TILE) + 1);
    for (let c = startCol; c <= endCol; c++) {
      if (this.level.tiles[13]?.[c] === 'empty' && this.level.tiles[12]?.[c] === 'empty') {
        // Subtle dark receding bache/subte pit gradient so gaps read clearly as holes!
        const gx = c * TILE;
        ctx.fillStyle = 'rgba(42, 31, 48, 0.55)';
        ctx.fillRect(gx, 13 * TILE, TILE, TILE);
        ctx.fillStyle = 'rgba(30, 22, 36, 0.85)';
        ctx.fillRect(gx, 14 * TILE, TILE, 3 * TILE);
      }
    }
    for (let r = 0; r < this.level.rows; r++) {
      for (let c = startCol; c <= endCol; c++) {
        const kind = this.level.tiles[r][c];
        if (kind === 'empty') continue;
        const meta = this.level.tileMeta.get(tileKey(c, r));
        const bump = meta ? Math.round(meta.bumpOffset) : 0;
        drawTile(ctx, kind, c * TILE, r * TILE + bump, c, this.elapsedTime);
      }
    }

    // 4. Collectibles (hearts, stars, alfajores, mates, pastelitos)
    for (const item of this.level.collectibles) {
      if (item.collected) continue;
      if (item.x < drawCamX - 24 || item.x > drawCamX + INTERNAL_W + 24) continue;
      drawCollectible(ctx, item.kind, item.x, item.y, this.elapsedTime);
    }

    // 5. Partner waiting happily at the Subte goal (Juan waits for Natalia & vice versa!)
    if (
      this.level.goal.nataliX >= drawCamX - 60 &&
      this.level.goal.nataliX <= drawCamX + INTERNAL_W + 60
    ) {
      const partnerSkin: 'hero' | 'sheet' = this.playerSkin === 'sheet' ? 'hero' : 'sheet';
      drawNatali(
        ctx,
        this.level.goal.nataliX,
        this.level.goal.groundY,
        this.elapsedTime,
        this.level.goal.reached,
        partnerSkin,
      );
    }

    // 6. All 7 Argentine Enemies + Speech Bubbles!
    for (const enemy of this.level.enemies) {
      if (!enemy.alive && enemy.koTimer > PHYSICS.koDuration) continue;
      if (enemy.x < drawCamX - 40 || enemy.x > drawCamX + INTERNAL_W + 40) continue;
      drawEnemy(ctx, enemy, this.elapsedTime);
    }

    // Crisp comic speech bubbles over nearby alive enemies
    ctx.font = 'bold 6px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const enemy of this.level.enemies) {
      if (!enemy.alive || !enemy.speechText || !enemy.speechTimer || enemy.speechTimer <= 0) continue;
      if (enemy.x < drawCamX - 20 || enemy.x > drawCamX + INTERNAL_W + 20) continue;
      const alpha = enemy.speechTimer < 0.35 ? enemy.speechTimer / 0.35 : 1;
      const tw = ctx.measureText(enemy.speechText).width;
      const bw = Math.max(28, Math.ceil(tw + 10));
      const bh = 13;
      const rawCx = enemy.x + enemy.w * 0.5;
      const bx = clamp(rawCx - bw * 0.5, drawCamX + 4, drawCamX + INTERNAL_W - bw - 4);
      const by = Math.max(12, enemy.y - bh - 11 + Math.sin(this.elapsedTime * 5) * 1.1);
      const tailX = clamp(rawCx, bx + 6, bx + bw - 6);

      ctx.save();
      ctx.globalAlpha = alpha;
      // Bubble tail
      ctx.fillStyle = PALETTE.ink;
      ctx.beginPath();
      ctx.moveTo(tailX - 4, by + bh - 1);
      ctx.lineTo(tailX, by + bh + 5);
      ctx.lineTo(tailX + 4, by + bh - 1);
      ctx.closePath();
      ctx.fill();
      // Rounded cream comic bubble
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 4);
      ctx.fillStyle = '#fff8ee';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = PALETTE.ink;
      ctx.stroke();
      // Clean inner tail fill seam
      ctx.fillStyle = '#fff8ee';
      ctx.beginPath();
      ctx.moveTo(tailX - 2.6, by + bh - 1.2);
      ctx.lineTo(tailX, by + bh + 3.2);
      ctx.lineTo(tailX + 2.6, by + bh - 1.2);
      ctx.closePath();
      ctx.fill();
      // Crisp text
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText(enemy.speechText, bx + bw * 0.5, by + bh * 0.5 + 0.5);
      ctx.restore();
    }

    // 7. Player sprite (Juan / Natalia)
    const p = this.player;
    const blinkSkip =
      this.hurtTimer <= 0 && p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0;
    if (!blinkSkip) {
      const pState: PlayerAnimState = p.celebrating
        ? Math.abs(p.vx) > 4
          ? Math.floor(p.animDist / 10) % 2 === 0
            ? 'run1'
            : 'run2'
          : 'celebrate'
        : this.hurtTimer > 0
          ? 'hurt'
          : p.crouching
            ? 'crouch'
            : !p.onGround
              ? p.vy > 40
                ? 'fall'
                : 'jump'
              : this.landTimer > 0 && Math.abs(p.vx) < 28
                ? 'land'
                : Math.abs(p.vx) > 10
                  ? Math.floor(p.animDist / 11) % 2 === 0
                    ? 'run1'
                    : 'run2'
                  : 'idle';

      drawPlayer(
        ctx,
        p.x + p.w * 0.5,
        p.y + p.h,
        p.facing,
        pState,
        p.scaleX,
        p.scaleY,
        p.hitFlash > 0,
        this.elapsedTime,
        this.playerSkin,
        {
          dist: p.animDist,
          vy: p.vy,
          landTimer: this.landTimer,
          hurtTimer: this.hurtTimer,
          celebrateTimer: p.celebrateTimer,
        },
      );

      // Shimmering Escudo Celeste bubble aura when Shield power-up is active!
      if (this.powerUps.shield) {
        const pulseR = 14 + Math.sin(this.elapsedTime * 7) * 1.4;
        ctx.save();
        ctx.strokeStyle = 'rgba(116, 185, 232, 0.92)';
        ctx.lineWidth = 2;
        ctx.fillStyle = 'rgba(116, 185, 232, 0.16)';
        ctx.beginPath();
        ctx.ellipse(p.x + p.w * 0.5, p.y + p.h * 0.48, pulseR * 0.82, pulseR, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Active character special ability glowing aura!
      if (this.abilityActiveTimer > 0) {
        const isNat = this.playerSkin === 'sheet';
        const auraR = 16 + Math.sin(this.elapsedTime * 14) * 2;
        ctx.save();
        ctx.strokeStyle = isNat ? 'rgba(255, 100, 155, 0.95)' : 'rgba(255, 213, 74, 0.95)';
        ctx.lineWidth = 2;
        ctx.fillStyle = isNat ? 'rgba(255, 100, 155, 0.16)' : 'rgba(255, 213, 74, 0.16)';
        ctx.beginPath();
        ctx.ellipse(p.x + p.w * 0.5, p.y + p.h * 0.46, auraR * 0.85, auraR * 1.05, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Custom player comic speech bubble when activating special ability!
      if (this.playerSpeechTimer > 0 && this.playerSpeechText) {
        const alpha = this.playerSpeechTimer < 0.4 ? this.playerSpeechTimer / 0.4 : 1;
        ctx.save();
        ctx.font = 'bold 5.5px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText(this.playerSpeechText).width;
        const bw = Math.max(40, Math.ceil(tw + 12));
        const bh = 14;
        const rawCx = p.x + p.w * 0.5;
        const bx = clamp(rawCx - bw * 0.5, drawCamX + 4, drawCamX + INTERNAL_W - bw - 4);
        const by = Math.max(24, p.y - bh - 16 + Math.sin(this.elapsedTime * 6) * 1.2);
        const tailX = clamp(rawCx, bx + 8, bx + bw - 8);
        const accent = this.playerSkin === 'sheet' ? '#ff649b' : '#ffd54a';

        ctx.globalAlpha = alpha;
        ctx.fillStyle = PALETTE.ink;
        ctx.beginPath();
        ctx.moveTo(tailX - 4, by + bh - 1);
        ctx.lineTo(tailX, by + bh + 5);
        ctx.lineTo(tailX + 4, by + bh - 1);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 4);
        ctx.fillStyle = '#fff9f2';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = accent;
        ctx.stroke();

        ctx.fillStyle = '#fff9f2';
        ctx.beginPath();
        ctx.moveTo(tailX - 2.6, by + bh - 1.2);
        ctx.lineTo(tailX, by + bh + 3.2);
        ctx.lineTo(tailX + 2.6, by + bh - 1.2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = PALETTE.ink;
        ctx.fillText(this.playerSpeechText, bx + bw * 0.5, by + bh * 0.5 + 0.4);
        ctx.restore();
      }
    }

    // 8. Pooled particles (petals, sparks, brick chunks, confetti)
    for (const pt of this.particles) {
      if (!pt.active) continue;
      if (pt.x < drawCamX - 20 || pt.x > drawCamX + INTERNAL_W + 20) continue;
      ctx.globalAlpha = clamp(1 - pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.floor(pt.x), Math.floor(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // 9. Crisp floating pixel score popups
    ctx.font = 'bold 8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    for (const ft of this.popups) {
      if (!ft.active) continue;
      ctx.globalAlpha = clamp(1 - ft.life / ft.maxLife, 0, 1);
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText(ft.text, Math.floor(ft.x) + 1, Math.floor(ft.y) + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.floor(ft.x), Math.floor(ft.y));
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Subtle hurt screen edge flash
    if (this.deathFlashTimer > 0) {
      ctx.fillStyle = `rgba(255, 90, 130, ${this.deathFlashTimer * 0.9})`;
      ctx.fillRect(0, 0, INTERNAL_W, INTERNAL_H);
    }
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    document.removeEventListener('visibilitychange', this.boundVis);
  }
}
