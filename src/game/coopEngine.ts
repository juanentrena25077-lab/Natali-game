import { isMobileViewport, loadImageSafely } from './assetUrl';
import { RetroAudio } from './audio';
import {
  applyHandHoldTether,
  ARENA_GROUND_Y,
  ARENA_H,
  ARENA_HAND_HOLD,
  ARENA_PLATFORMS,
  ARENA_W,
  circleHitsRect,
  computeBossPhase,
  COOP_BOSSES,
  CoopBossDef,
  CoopBossId,
  CoopRole,
  findNearbyBossNode,
  loadDefeatedBosses,
  MAP_H,
  MAP_HAND_HOLD,
  MAP_W,
  mergeGuestMotion,
  NetBossSnap,
  NetPlayerSnap,
  NetProjectileSnap,
  pickRandomBossAttack,
  randomRange,
  saveDefeatedBosses,
} from './coopCore';
import { CoopPeerSession } from './coopNet';
import { drawPlayer } from './sprites';
import {
  preloadHeroSpriteSheet,
  preloadJuanFullSheets,
  preloadNataliSpriteSheet,
  preloadNataliaFullSheets,
  SPRITE_SCALE,
} from './spriteSheet';
import { PlayerAnimState } from './types';

export type CoopScene = 'map' | 'boss';

export interface CoopHudSnapshot {
  scene: CoopScene;
  role: CoopRole;
  nearbyBoss: CoopBossDef | null;
  activeBoss: CoopBossDef | null;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: 1 | 2;
  p1Hp: number;
  p2Hp: number;
  p1Alive: boolean;
  p2Alive: boolean;
  fightStatus: 'fight' | 'win' | 'lose';
  defeated: CoopBossId[];
  muted: boolean;
  peerConnected: boolean;
  roomCode: string;
  disconnectMsg: string | null;
  handTension: number;
}

interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  attack: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface SpriteVfx {
  key:
    | 'spark'
    | 'burst'
    | 'mateBurst'
    | 'carpSpark'
    | 'termoBurst'
    | 'termoSpark'
    | 'termoRing'
    | 'p1Impact'
    | 'p2Impact';
  x: number;
  y: number;
  size: number;
  life: number;
  maxLife: number;
  rot: number;
}

const COOP_MAP_URL = './assets/coop/ba-coop-map.jpg';
const PALOMON_SPRITE_URLS = {
  idle1: './assets/coop/palomon-idle1.png',
  idle2: './assets/coop/palomon-idle2.png',
  telegraph: './assets/coop/palomon-telegraph.png',
  volley: './assets/coop/palomon-volley.png',
  swoop: './assets/coop/palomon-swoop.png',
  enraged: './assets/coop/palomon-enraged.png',
  hurt: './assets/coop/palomon-hurt.png',
  ko: './assets/coop/palomon-ko.png',
  feather: './assets/coop/palomon-feather.png',
  featherP2: './assets/coop/palomon-feather-p2.png',
  crumb: './assets/coop/palomon-crumb.png',
  burst: './assets/coop/palomon-burst.png',
  spark: './assets/coop/palomon-spark.png',
  crown: './assets/coop/palomon-crown.png',
  // El Gran Carpincho (Palermo)
  carpIdle1: './assets/coop/carpincho-idle1.png',
  carpIdle2: './assets/coop/carpincho-idle2.png',
  carpTelegraph: './assets/coop/carpincho-telegraph.png',
  carpVolley: './assets/coop/carpincho-volley.png',
  carpCharge: './assets/coop/carpincho-charge.png',
  carpEnraged: './assets/coop/carpincho-enraged.png',
  carpHurt: './assets/coop/carpincho-hurt.png',
  carpKo: './assets/coop/carpincho-ko.png',
  mateShot: './assets/coop/carpincho-mate.png',
  steamShot: './assets/coop/carpincho-steam.png',
  mateBurst: './assets/coop/carpincho-burst.png',
  carpSpark: './assets/coop/carpincho-spark.png',
  carpTrophy: './assets/coop/carpincho-trophy.png',
  // Termo Supremo (El Monumental)
  termoIdle1: './assets/coop/termo-idle1.png',
  termoIdle2: './assets/coop/termo-idle2.png',
  termoTelegraph: './assets/coop/termo-telegraph.png',
  termoVolley: './assets/coop/termo-volley.png',
  termoSteamAttack: './assets/coop/termo-steam-attack.png',
  termoEnraged: './assets/coop/termo-enraged.png',
  termoHurt: './assets/coop/termo-hurt.png',
  termoKo: './assets/coop/termo-ko.png',
  termoCork: './assets/coop/termo-cork.png',
  termoSteam: './assets/coop/termo-steam.png',
  termoRing: './assets/coop/termo-ring.png',
  termoBurst: './assets/coop/termo-burst.png',
  termoSpark: './assets/coop/termo-spark.png',
  termoMedal: './assets/coop/termo-medal.png',
  // Jugador 1 (Juan) & Jugador 2 (Natalia) ataques
  p1Shot: './assets/coop/p1-shot.png',
  p1Impact: './assets/coop/p1-impact.png',
  p2Shot: './assets/coop/p2-shot.png',
  p2Impact: './assets/coop/p2-impact.png',
} as const;
type PalomonSpriteKey = keyof typeof PALOMON_SPRITE_URLS;

const GRAVITY = 720;
const MOVE_SPEED = 128;
const MAP_SPEED = 96;
const JUMP_VEL = -295;
const PLAYER_W = 14;
const PLAYER_H = 24;

function defaultPlayer(x: number, y = ARENA_GROUND_Y - PLAYER_H): NetPlayerSnap {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    facing: 1,
    anim: 'idle',
    attacking: false,
    jumping: false,
    hp: 3,
    invuln: 0,
    alive: true,
  };
}

function defaultBoss(id: CoopBossId): NetBossSnap {
  const def = COOP_BOSSES.find((b) => b.id === id) ?? COOP_BOSSES[0];
  return {
    id: def.id,
    x: id === 'palomon' ? 355 : 350,
    y: id === 'palomon' ? 116 : ARENA_GROUND_Y - (id === 'carpincho' ? 54 : 64),
    w: id === 'palomon' ? 62 : id === 'carpincho' ? 68 : 48,
    h: id === 'palomon' ? 52 : id === 'carpincho' ? 54 : 64,
    hp: def.maxHp,
    maxHp: def.maxHp,
    phase: 1,
    state: 'idle',
    flash: 0,
    dir: -1,
  };
}

export class CoopCupheadEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private audio = new RetroAudio();
  private session: CoopPeerSession;
  private role: CoopRole;
  private onHud: (snap: CoopHudSnapshot) => void;

  private scene: CoopScene = 'map';
  private activeBossDef: CoopBossDef | null = null;
  private defeated: CoopBossId[] = loadDefeatedBosses();
  private fightStatus: 'fight' | 'win' | 'lose' = 'fight';
  private fightElapsed = 0;
  private bossActionTimer = 1.6;
  private bossSubTimer = 0;
  private lastBossAttack: string | null = null;
  private bossSameStreak = 0;
  private bossPendingAttack: 'volley' | 'enraged' | 'charge' | 'swoop' | null = null;
  private bossHurtPoseTimer = 0;
  private bossHurtPoseCooldown = 0;

  // Map positions (spawn directly on Plaza de Mayo cobblestone beside Casa Rosada, holding hands)
  private p1Map = { x: 136, y: 204, facing: 1 as 1 | -1, moving: false };
  private p2Map = { x: 158, y: 204, facing: -1 as 1 | -1, moving: false };
  private handTension = 0;

  // Boss arena actors
  private p1: NetPlayerSnap = defaultPlayer(78);
  private p2: NetPlayerSnap = defaultPlayer(102);
  private boss: NetBossSnap = defaultBoss('palomon');
  private shots: NetProjectileSnap[] = [];
  private nextShotId = 1;
  private fireCooldown = 0;
  private jumpWasPressed = false;
  private particles: Particle[] = [];
  private spriteVfx: SpriteVfx[] = [];

  private bgImages = new Map<string, HTMLImageElement>();
  private bgReady = new Set<string>();
  private mapImg: HTMLImageElement | null = null;
  private mapImgReady = false;
  private palomonImgs = new Map<PalomonSpriteKey, HTMLImageElement>();
  private readySprites = new Set<PalomonSpriteKey>();
  private queuedSprites = new Set<PalomonSpriteKey>();
  private spriteQueue: PalomonSpriteKey[] = [];
  private activeSpriteLoads = 0;
  private supportsCtxFilter = false;
  private destroyed = false;
  private keys: InputState = { left: false, right: false, up: false, down: false, jump: false, attack: false };
  private touch: InputState = { left: false, right: false, up: false, down: false, jump: false, attack: false };

  private rafId: number | null = null;
  private lastTs = 0;
  private elapsed = 0;
  private lastNetSend = 0;
  private lastHudEmit = 0;
  private disconnectMsg: string | null = null;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    session: CoopPeerSession,
    role: CoopRole,
    onHud: (snap: CoopHudSnapshot) => void,
  ) {
    this.canvas = canvas;
    this.canvas.width = ARENA_W * SPRITE_SCALE;
    this.canvas.height = ARENA_H * SPRITE_SCALE;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.ctx.setTransform(SPRITE_SCALE, 0, 0, SPRITE_SCALE, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.supportsCtxFilter = typeof ctx.filter === 'string';

    this.session = session;
    this.role = role;
    this.onHud = onHud;

    // Load 5-frame fallbacks FIRST (smaller/faster on mobile), then full 18-frame sets!
    void preloadHeroSpriteSheet();
    void preloadNataliSpriteSheet();
    void preloadJuanFullSheets();
    void preloadNataliaFullSheets();
    if (!isMobileViewport()) {
      COOP_BOSSES.forEach((b) => this.preloadBg(b.bgUrl));
    }
    this.preloadMapAndBossAssets();

    this.session.onMessage((msg) => this.handleNetMessage(msg));
    this.session.onStatus((status, detail) => {
      if (status === 'disconnected' || status === 'error') {
        this.disconnectMsg = detail ?? 'Conexión perdida.';
        this.emitHud(true);
      }
    });

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundBlur = this.clearInputs.bind(this);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);

    this.emitHud(true);
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private preloadBg(url: string): void {
    if (typeof Image === 'undefined' || this.bgImages.has(url)) return;
    const img = loadImageSafely(
      url,
      (ready) => {
        if (this.destroyed) return;
        this.bgImages.set(url, ready);
        this.bgReady.add(url);
      },
      () => {
        this.bgImages.delete(url);
      },
      2,
    );
    if (img) {
      this.bgImages.set(url, img);
    }
  }

  private loadSpriteKey(key: PalomonSpriteKey): void {
    if (this.destroyed || this.readySprites.has(key) || this.palomonImgs.has(key)) {
      this.activeSpriteLoads = Math.max(0, this.activeSpriteLoads - 1);
      this.pumpSpriteQueue();
      return;
    }
    const img = loadImageSafely(
      PALOMON_SPRITE_URLS[key],
      (ready) => {
        if (this.destroyed) return;
        this.palomonImgs.set(key, ready);
        this.readySprites.add(key);
        this.activeSpriteLoads = Math.max(0, this.activeSpriteLoads - 1);
        this.pumpSpriteQueue();
      },
      () => {
        this.palomonImgs.delete(key);
        this.queuedSprites.delete(key);
        this.activeSpriteLoads = Math.max(0, this.activeSpriteLoads - 1);
        this.pumpSpriteQueue();
      },
      2,
    );
    if (img) {
      this.palomonImgs.set(key, img);
    } else {
      this.activeSpriteLoads = Math.max(0, this.activeSpriteLoads - 1);
      this.pumpSpriteQueue();
    }
  }

  private pumpSpriteQueue(): void {
    if (this.destroyed) return;
    const maxConcurrent = isMobileViewport() ? 4 : 8;
    while (this.activeSpriteLoads < maxConcurrent && this.spriteQueue.length > 0) {
      const next = this.spriteQueue.shift()!;
      if (this.readySprites.has(next) || this.palomonImgs.has(next)) continue;
      this.activeSpriteLoads += 1;
      this.loadSpriteKey(next);
    }
  }

  private enqueueSprites(keys: PalomonSpriteKey[], front = false): void {
    const ordered = front ? [...keys].reverse() : keys;
    for (const key of ordered) {
      if (this.readySprites.has(key) || this.palomonImgs.has(key)) continue;
      if (this.queuedSprites.has(key)) {
        if (front) {
          const idx = this.spriteQueue.indexOf(key);
          if (idx > 0) {
            this.spriteQueue.splice(idx, 1);
            this.spriteQueue.unshift(key);
          }
        }
        continue;
      }
      this.queuedSprites.add(key);
      if (front) this.spriteQueue.unshift(key);
      else this.spriteQueue.push(key);
    }
    this.pumpSpriteQueue();
  }

  private prioritizeBossAssets(boss: CoopBossDef): void {
    this.preloadBg(boss.bgUrl);
    const keys: PalomonSpriteKey[] =
      boss.id === 'palomon'
        ? [
            'idle1',
            'idle2',
            'telegraph',
            'volley',
            'swoop',
            'enraged',
            'hurt',
            'ko',
            'feather',
            'featherP2',
            'crumb',
            'burst',
            'spark',
            'crown',
          ]
        : boss.id === 'carpincho'
          ? [
              'carpIdle1',
              'carpIdle2',
              'carpTelegraph',
              'carpVolley',
              'carpCharge',
              'carpEnraged',
              'carpHurt',
              'carpKo',
              'mateShot',
              'steamShot',
              'mateBurst',
              'carpSpark',
              'carpTrophy',
            ]
          : [
              'termoIdle1',
              'termoIdle2',
              'termoTelegraph',
              'termoVolley',
              'termoSteamAttack',
              'termoEnraged',
              'termoHurt',
              'termoKo',
              'termoCork',
              'termoSteam',
              'termoRing',
              'termoBurst',
              'termoSpark',
              'termoMedal',
            ];
    this.enqueueSprites(keys, true);
  }

  private preloadMapAndBossAssets(): void {
    if (typeof Image === 'undefined') return;
    this.mapImg = loadImageSafely(
      COOP_MAP_URL,
      (ready) => {
        if (this.destroyed) return;
        this.mapImg = ready;
        this.mapImgReady = true;
      },
      undefined,
      2,
    );

    const priority: PalomonSpriteKey[] = [
      'crown',
      'carpTrophy',
      'termoMedal',
      'p1Shot',
      'p1Impact',
      'p2Shot',
      'p2Impact',
    ];
    const allKeys = Object.keys(PALOMON_SPRITE_URLS) as PalomonSpriteKey[];
    const rest = allKeys.filter((k) => !priority.includes(k));
    this.enqueueSprites(priority, true);
    this.enqueueSprites(rest, false);
  }

  private getReadySprite(key: PalomonSpriteKey): HTMLImageElement | null {
    if (!this.readySprites.has(key)) {
      const img = this.palomonImgs.get(key);
      if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
        this.readySprites.add(key);
        return img;
      }
      return null;
    }
    const img = this.palomonImgs.get(key);
    return img && img.naturalWidth > 0 && img.naturalHeight > 0 ? img : null;
  }

  private spawnSpriteVfx(key: SpriteVfx['key'], x: number, y: number, size: number, maxLife = 0.24): void {
    this.spriteVfx.push({
      key,
      x,
      y,
      size,
      life: 0,
      maxLife,
      rot: (Math.random() - 0.5) * 0.6,
    });
  }

  private handleNetMessage(msg: Parameters<CoopPeerSession['send']>[0]): void {
    if (msg.t === 'map_pos') {
      if (this.role === 'host') {
        this.p2Map = { x: msg.x, y: msg.y, facing: msg.facing, moving: msg.moving };
      } else if (this.role === 'guest') {
        this.p1Map = { x: msg.x, y: msg.y, facing: msg.facing, moving: msg.moving };
        this.defeated = msg.defeated;
      }
    } else if (msg.t === 'enter_boss' && this.role === 'guest') {
      this.enterBossLocal(msg.bossId);
    } else if (msg.t === 'guest_input' && this.role === 'host') {
      this.p2 = mergeGuestMotion(this.p2, msg.p2);
      if (msg.firedShot && this.fightStatus === 'fight') {
        this.shots.push({
          id: this.nextShotId++,
          x: msg.firedShot.x,
          y: msg.firedShot.y,
          vx: msg.firedShot.vx,
          vy: msg.firedShot.vy,
          r: 4,
          owner: 'p2',
          kind: 'bolt',
        });
      }
    } else if (msg.t === 'boss_hit' && this.role === 'host') {
      this.damageBoss(msg.dmg);
    } else if (msg.t === 'host_state' && this.role === 'guest') {
      const prevPhase = this.boss.phase;
      this.p1 = msg.p1;
      if (msg.p2Health) {
        if (msg.p2Health.hp < this.p2.hp || !msg.p2Health.alive) {
          this.p2.hp = msg.p2Health.hp;
          this.p2.invuln = Math.max(this.p2.invuln, msg.p2Health.invuln);
          this.p2.alive = msg.p2Health.alive;
        } else if (msg.p2Health.alive && !this.p2.alive) {
          this.p2.alive = true;
          this.p2.hp = msg.p2Health.hp;
          this.p2.invuln = Math.max(this.p2.invuln, msg.p2Health.invuln);
        }
      }
      this.boss = msg.boss;
      if (prevPhase === 1 && msg.boss.phase === 2 && msg.boss.state !== 'ko') {
        this.bossHurtPoseTimer = 0.42;
        this.bossHurtPoseCooldown = 2.6;
      }
      this.shots = msg.shots;
      this.fightStatus = msg.status;
      this.fightElapsed = msg.elapsed;
      this.defeated = msg.defeated;
    } else if (msg.t === 'damage_p2' && this.role === 'guest') {
      const lostHp = msg.hp < this.p2.hp;
      this.p2.hp = msg.hp;
      this.p2.invuln = msg.invuln;
      this.p2.alive = msg.alive;
      if (lostHp) {
        this.p2.vy = -170;
        this.audio.hurt();
        this.spawnBurst(this.p2.x + PLAYER_W * 0.5, this.p2.y + 10, '#ff649b', 8);
        this.emitHud(true);
      }
    } else if (msg.t === 'revive_p2' && this.role === 'guest') {
      if (!this.p2.alive) {
        this.p2.alive = true;
        this.p2.hp = 1;
        this.p2.invuln = 1.6;
        this.audio.powerup();
      }
    } else if (msg.t === 'rematch' && this.role === 'guest') {
      this.enterBossLocal(msg.bossId);
    } else if (msg.t === 'back_map' && this.role === 'guest') {
      this.scene = 'map';
      this.activeBossDef = null;
      this.emitHud(true);
    } else if (msg.t === 'leave') {
      this.disconnectMsg = 'El otro jugador salió de la sala.';
      this.emitHud(true);
    }
  }

  public setTouchDirs(dirs: { left: boolean; right: boolean; down: boolean; up?: boolean }): void {
    this.touch.left = dirs.left;
    this.touch.right = dirs.right;
    this.touch.down = dirs.down;
    this.touch.up = !!dirs.up;
  }

  public setTouchJump(active: boolean): void {
    this.touch.jump = active;
  }

  public setTouchAttack(active: boolean): void {
    this.touch.attack = active;
  }

  public toggleMute(): void {
    this.audio.toggleMute();
    this.emitHud(true);
  }

  public triggerEnterNearbyBoss(): void {
    if (this.scene !== 'map') return;
    if (this.role === 'guest') return; // Host decides when to enter boss arena together
    const me = this.p1Map;
    const boss = findNearbyBossNode(me.x, me.y, 44);
    if (!boss) return;
    this.enterBossLocal(boss.id);
    if (this.role === 'host') {
      this.session.send({ t: 'enter_boss', bossId: boss.id });
    }
  }

  public startBossDirect(bossId: CoopBossId): void {
    if (this.role === 'guest') return;
    this.enterBossLocal(bossId);
    if (this.role === 'host') {
      this.session.send({ t: 'enter_boss', bossId });
    }
  }

  private enterBossLocal(bossId: CoopBossId): void {
    const def = COOP_BOSSES.find((b) => b.id === bossId) ?? COOP_BOSSES[0];
    this.scene = 'boss';
    this.activeBossDef = def;
    this.fightStatus = 'fight';
    this.fightElapsed = 0;
    this.bossActionTimer = randomRange(0.95, 1.55);
    this.bossSubTimer = 0;
    this.lastBossAttack = null;
    this.bossSameStreak = 0;
    this.bossPendingAttack = null;
    this.bossHurtPoseTimer = 0;
    this.bossHurtPoseCooldown = 0;
    this.p1 = defaultPlayer(78);
    this.p2 = defaultPlayer(102);
    this.handTension = 0;
    this.boss = defaultBoss(def.id);
    this.prioritizeBossAssets(def);
    this.shots = [];
    this.particles = [];
    this.spriteVfx = [];
    this.audio.unlock();
    this.audio.powerup();
    this.emitHud(true);
  }

  public rematchBoss(): void {
    if (!this.activeBossDef || this.role === 'guest') return;
    this.enterBossLocal(this.activeBossDef.id);
    if (this.role === 'host') {
      this.session.send({ t: 'rematch', bossId: this.activeBossDef.id });
    }
  }

  public returnToMap(): void {
    this.scene = 'map';
    this.activeBossDef = null;
    this.shots = [];
    this.particles = [];
    this.spriteVfx = [];
    if (this.role === 'host') {
      this.session.send({ t: 'back_map' });
    }
    this.emitHud(true);
  }

  public leave(): void {
    this.session.send({ t: 'leave' });
    this.destroy();
  }

  private clearInputs(): void {
    this.keys = { left: false, right: false, up: false, down: false, jump: false, attack: false };
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = true;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      this.keys.up = true;
      this.keys.jump = true;
      e.preventDefault();
    }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      this.keys.down = true;
      e.preventDefault();
    }
    if (e.code === 'Space') {
      this.keys.jump = true;
      e.preventDefault();
      if (this.scene === 'map') this.triggerEnterNearbyBoss();
    }
    if (e.code === 'KeyZ' || e.code === 'KeyJ' || e.code === 'KeyF' || e.code === 'KeyE' || e.code === 'Enter') {
      this.keys.attack = true;
      if (this.scene === 'map' && !e.repeat) this.triggerEnterNearbyBoss();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      this.keys.up = false;
      this.keys.jump = false;
    }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') this.keys.down = false;
    if (e.code === 'Space') this.keys.jump = false;
    if (e.code === 'KeyZ' || e.code === 'KeyJ' || e.code === 'KeyF' || e.code === 'KeyE' || e.code === 'Enter') {
      this.keys.attack = false;
    }
  }

  private mergedInput(): InputState {
    return {
      left: this.keys.left || this.touch.left,
      right: this.keys.right || this.touch.right,
      up: this.keys.up || this.touch.up,
      down: this.keys.down || this.touch.down,
      jump: this.keys.jump || this.touch.jump,
      attack: this.keys.attack || this.touch.attack,
    };
  }

  private loop = (ts: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.elapsed += dt;

    if (this.scene === 'map') {
      this.updateMap(dt);
    } else {
      this.updateBossArena(dt);
    }
    this.updateParticles(dt);
    this.render();
    this.emitHud(false);

    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateMap(dt: number): void {
    const inp = this.mergedInput();
    const dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    const dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
    const len = Math.hypot(dx, dy) || 1;
    const me = this.role === 'guest' ? this.p2Map : this.p1Map;
    const partner = this.role === 'guest' ? this.p1Map : this.p2Map;
    let vx = 0;
    let vy = 0;

    if (dx !== 0 || dy !== 0) {
      vx = (dx / len) * MAP_SPEED;
      vy = (dy / len) * MAP_SPEED;
      me.x = Math.max(46, Math.min(MAP_W - 46, me.x + vx * dt));
      me.y = Math.max(76, Math.min(MAP_H - 42, me.y + vy * dt));
      if (dx !== 0) me.facing = dx > 0 ? 1 : -1;
      me.moving = true;
    } else {
      me.moving = false;
    }

    if (this.role !== 'solo') {
      const tether = applyHandHoldTether(
        { x: me.x, y: me.y, vx, vy },
        { x: partner.x, y: partner.y },
        { ...MAP_HAND_HOLD, dt, verticalPull: true },
      );
      me.x = Math.max(46, Math.min(MAP_W - 46, tether.x));
      me.y = Math.max(76, Math.min(MAP_H - 42, tether.y));
      this.handTension = tether.tension;
    } else {
      this.handTension = 0;
    }

    if (this.elapsed - this.lastNetSend >= 0.05) {
      this.lastNetSend = this.elapsed;
      if (this.role === 'host' || this.role === 'guest') {
        this.session.send({
          t: 'map_pos',
          x: me.x,
          y: me.y,
          facing: me.facing,
          moving: me.moving,
          defeated: this.defeated,
        });
      }
    }
  }

  private stepLocalPlayer(p: NetPlayerSnap, dt: number, inp: InputState): { x: number; y: number; vx: number; vy: number } | undefined {
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (!p.alive) {
      p.y = ARENA_GROUND_Y - 26 + Math.sin(this.elapsed * 4) * 5;
      p.vx = 0;
      p.vy = 0;
      return undefined;
    }

    const moveDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    p.vx = moveDir * MOVE_SPEED;
    if (moveDir !== 0) p.facing = moveDir > 0 ? 1 : -1;

    const prevBottom = p.y + PLAYER_H;
    p.vy = Math.min(360, p.vy + GRAVITY * dt);
    p.x = Math.max(12, Math.min(ARENA_W - 26, p.x + p.vx * dt));
    p.y += p.vy * dt;

    let onGround = false;
    // Platform one-way landing (press down to drop through!)
    if (p.vy >= 0 && !inp.down) {
      for (const plat of ARENA_PLATFORMS) {
        const horiz = p.x + PLAYER_W > plat.x + 2 && p.x < plat.x + plat.w - 2;
        if (horiz && prevBottom <= plat.y + 4 && p.y + PLAYER_H >= plat.y) {
          p.y = plat.y - PLAYER_H;
          p.vy = 0;
          onGround = true;
          break;
        }
      }
    }

    if (p.y + PLAYER_H >= ARENA_GROUND_Y) {
      p.y = ARENA_GROUND_Y - PLAYER_H;
      p.vy = 0;
      onGround = true;
    }

    if (inp.jump && !this.jumpWasPressed && onGround) {
      p.vy = JUMP_VEL;
      onGround = false;
      this.audio.jump();
    }
    this.jumpWasPressed = inp.jump;

    p.jumping = !onGround;
    if (p.invuln > 1.15) p.anim = 'hurt';
    else if (!onGround) p.anim = p.vy < 0 ? 'jump' : 'fall';
    else if (inp.down) p.anim = 'crouch';
    else if (Math.abs(p.vx) > 6) p.anim = 'run';
    else p.anim = 'idle';

    // Shoot toward the boss (or facing direction)!
    p.attacking = inp.attack;
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (inp.attack && this.fireCooldown <= 0 && this.fightStatus === 'fight') {
      this.fireCooldown = 0.16;
      const sx = p.x + PLAYER_W * 0.5 + p.facing * 8;
      const sy = p.y + (inp.down ? 14 : 11);
      const tx = this.boss.x + this.boss.w * 0.5;
      const ty = this.boss.y + this.boss.h * 0.5;
      const ang = Math.atan2(ty - sy, tx - sx);
      const speed = 290;
      const shot = { x: sx, y: sy, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed };
      this.audio.star();
      return shot;
    }
    return undefined;
  }

  private damagePlayer(p: NetPlayerSnap): void {
    if (!p.alive || p.invuln > 0 || this.fightStatus !== 'fight') return;
    p.hp = Math.max(0, p.hp - 1);
    p.invuln = 1.5;
    p.vy = -170;
    this.audio.hurt();
    this.spawnBurst(p.x + PLAYER_W * 0.5, p.y + 10, '#ff649b', 8);
    if (p.hp <= 0) {
      p.alive = false;
    }
    if (this.role === 'host' && p === this.p2) {
      this.session.send({
        t: 'damage_p2',
        hp: p.hp,
        invuln: p.invuln,
        alive: p.alive,
      });
    }
    this.emitHud(true);
  }

  private damageBoss(dmg: number): void {
    if (this.fightStatus !== 'fight') return;
    const prevPhase = this.boss.phase;
    this.boss.hp = Math.max(0, this.boss.hp - dmg);
    // Keep flash very brief for crisp Cuphead-style hit brightness pulse without interrupting attacks
    this.boss.flash = 0.065;
    this.boss.phase = computeBossPhase(this.boss.hp, this.boss.maxHp);

    // Dramatic full hurt pose on Phase 2 transition, or sparingly while idle (never interrupting attacks!)
    if (this.boss.hp > 0) {
      if (prevPhase === 1 && this.boss.phase === 2) {
        this.bossHurtPoseTimer = 0.42;
        this.bossHurtPoseCooldown = 2.8;
        this.spawnSpriteVfx(
          this.boss.id === 'carpincho'
            ? 'mateBurst'
            : this.boss.id === 'termo'
              ? 'termoBurst'
              : 'burst',
          this.boss.x + this.boss.w * 0.5,
          this.boss.y + this.boss.h * 0.5,
          62,
          0.38,
        );
      } else if (this.boss.state === 'idle' && this.bossHurtPoseCooldown <= 0) {
        this.bossHurtPoseTimer = 0.22;
        this.bossHurtPoseCooldown = 2.8;
      }
    }

    if (this.boss.hp <= 0) {
      this.boss.state = 'ko';
      this.fightStatus = 'win';
      if (this.activeBossDef && !this.defeated.includes(this.activeBossDef.id)) {
        this.defeated = [...this.defeated, this.activeBossDef.id];
        saveDefeatedBosses(this.defeated);
      }
      this.shots = [];
      this.audio.victoryFanfare();
      this.spawnBurst(
        this.boss.x + this.boss.w * 0.5,
        this.boss.y + this.boss.h * 0.5,
        '#ffd54a',
        26,
      );
      this.spawnBurst(
        this.boss.x + this.boss.w * 0.5,
        this.boss.y + this.boss.h * 0.5,
        '#ff649b',
        20,
      );
      this.spawnSpriteVfx(
        this.boss.id === 'carpincho'
          ? 'mateBurst'
          : this.boss.id === 'termo'
            ? 'termoBurst'
            : 'burst',
        this.boss.x + this.boss.w * 0.5,
        this.boss.y + this.boss.h * 0.5,
        this.boss.id === 'palomon' ? 76 : 74,
        0.55,
      );
      this.emitHud(true);
    }
  }

  private updateBossAI(dt: number): void {
    const b = this.boss;
    if (b.flash > 0) b.flash = Math.max(0, b.flash - dt);
    if (this.bossHurtPoseTimer > 0) this.bossHurtPoseTimer = Math.max(0, this.bossHurtPoseTimer - dt);
    if (this.bossHurtPoseCooldown > 0) this.bossHurtPoseCooldown = Math.max(0, this.bossHurtPoseCooldown - dt);
    if (this.fightStatus !== 'fight') return;

    const fast = b.phase === 2 ? 1.38 : 1;
    this.bossActionTimer -= dt * fast;
    this.bossSubTimer -= dt * fast;

    if (b.id === 'palomon') {
      // Hover bobbing pigeon monarch with unpredictable feather spreads, swoops, and drifting crumb rain
      if (b.state === 'idle' || b.state === 'volley') {
        const targetX = 326 + Math.sin(this.fightElapsed * 1.15 * fast) * 62;
        const targetY = 82 + Math.cos(this.fightElapsed * 2.05) * 34;
        b.x += (targetX - b.x) * Math.min(1, dt * 3.5);
        b.y += (targetY - b.y) * Math.min(1, dt * 3.5);
      }

      if (b.state === 'idle' && this.bossActionTimer <= 0) {
        const picked = pickRandomBossAttack(
          ['volley', 'swoop', 'enraged'] as const,
          this.lastBossAttack as 'volley' | 'swoop' | 'enraged' | null,
          this.bossSameStreak,
        );
        this.lastBossAttack = picked.attack;
        this.bossSameStreak = picked.sameStreak;
        if (picked.attack === 'volley') {
          b.state = 'volley';
          this.bossActionTimer = randomRange(1.25, 2.05);
          this.bossSubTimer = 0.05;
        } else if (picked.attack === 'swoop') {
          b.state = 'telegraph';
          this.bossPendingAttack = 'swoop';
          this.bossActionTimer = randomRange(0.45, 0.85);
        } else {
          b.state = 'enraged'; // Irregular crumb rain!
          this.bossActionTimer = randomRange(1.35, 2.1);
          this.bossSubTimer = 0.08;
        }
      } else if (b.state === 'volley') {
        if (this.bossSubTimer <= 0) {
          this.bossSubTimer =
            b.phase === 2 ? randomRange(0.42, 0.72) : randomRange(0.58, 0.96);
          const cx = b.x + 8;
          const cy = b.y + b.h * 0.52;
          const count =
            b.phase === 2 ? Math.floor(randomRange(3, 6.99)) : Math.floor(randomRange(2, 4.99));
          const spread = randomRange(0.18, 0.31);
          const aimJitter = randomRange(-0.18, 0.18);
          this.spawnSpriteVfx('burst', cx - 6, cy, 34, 0.28);
          for (let i = 0; i < count; i++) {
            const ang =
              Math.PI + aimJitter + (i - (count - 1) * 0.5) * spread + randomRange(-0.07, 0.07);
            const spd = randomRange(126, 178) * fast;
            this.shots.push({
              id: this.nextShotId++,
              x: cx,
              y: cy,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              r: 5,
              owner: 'boss',
              kind: 'feather',
            });
          }
        }
        if (this.bossActionTimer <= 0) {
          b.state = 'idle';
          this.bossActionTimer = randomRange(0.78, 1.58);
        }
      } else if (b.state === 'telegraph' && this.bossActionTimer <= 0) {
        b.state = 'swoop';
        b.dir = -1;
        this.bossActionTimer = randomRange(1.9, 2.5);
      } else if (b.state === 'swoop') {
        const swoopSpd = (b.dir === -1 ? 215 : 230) * fast;
        b.x += b.dir * swoopSpd * dt;
        const laneY = ARENA_GROUND_Y - b.h - 10 - Math.sin(this.fightElapsed * 3.1) * 18;
        b.y += (laneY - b.y) * Math.min(1, dt * 4);
        if (b.x < 18) b.dir = 1;
        if (b.x > 358 && b.dir === 1) {
          b.state = 'idle';
          this.bossActionTimer = randomRange(0.85, 1.65);
        }
      } else if (b.state === 'enraged') {
        if (this.bossSubTimer <= 0) {
          this.bossSubTimer =
            b.phase === 2 ? randomRange(0.18, 0.34) : randomRange(0.26, 0.48);
          const rx = randomRange(24, 326);
          this.shots.push({
            id: this.nextShotId++,
            x: rx,
            y: 10,
            vx: randomRange(-36, 36),
            vy: randomRange(118, 168) * fast,
            r: 5,
            owner: 'boss',
            kind: 'crumb',
          });
        }
        if (this.bossActionTimer <= 0) {
          b.state = 'idle';
          this.bossActionTimer = randomRange(0.8, 1.55);
        }
      }
    } else if (b.id === 'carpincho') {
      // Chill giant capybara with randomized rolling charges, irregular mate arcs & surprise steam rings
      b.y = ARENA_GROUND_Y - b.h;
      if (b.state === 'idle' && this.bossActionTimer <= 0) {
        const picked = pickRandomBossAttack(
          ['volley', 'charge'] as const,
          this.lastBossAttack as 'volley' | 'charge' | null,
          this.bossSameStreak,
        );
        this.lastBossAttack = picked.attack;
        this.bossSameStreak = picked.sameStreak;
        if (picked.attack === 'volley') {
          b.state = 'volley';
          this.bossActionTimer = randomRange(1.4, 2.3);
          this.bossSubTimer = 0.08;
        } else {
          b.state = 'telegraph';
          this.bossPendingAttack = 'charge';
          this.bossActionTimer = randomRange(0.45, 0.85);
        }
      } else if (b.state === 'volley') {
        if (this.bossSubTimer <= 0) {
          this.bossSubTimer =
            b.phase === 2 ? randomRange(0.38, 0.68) : randomRange(0.55, 0.92);
          const cx = b.x + 10;
          const cy = b.y + 18;
          this.spawnSpriteVfx('mateBurst', cx, cy, 34, 0.28);
          const extraSplash = b.phase === 2 && Math.random() < 0.38 ? 2 : 1;
          for (let i = 0; i < extraSplash; i++) {
            this.shots.push({
              id: this.nextShotId++,
              x: cx,
              y: cy,
              vx: -randomRange(95, 255),
              vy: -randomRange(145, 240),
              r: 6,
              owner: 'boss',
              kind: 'mate',
            });
          }
          if (Math.random() < (b.phase === 2 ? 0.62 : 0.28)) {
            const steamY = Math.random() < 0.45 ? ARENA_GROUND_Y - 36 : ARENA_GROUND_Y - 14;
            this.shots.push({
              id: this.nextShotId++,
              x: cx,
              y: steamY,
              vx: -randomRange(155, 215) * fast,
              vy: 0,
              r: 6,
              owner: 'boss',
              kind: 'steam',
            });
          }
        }
        if (this.bossActionTimer <= 0) {
          b.state = 'idle';
          this.bossActionTimer = randomRange(0.75, 1.5);
        }
      } else if (b.state === 'telegraph' && this.bossActionTimer <= 0) {
        b.state = 'charge';
        b.dir = -1;
        this.bossActionTimer = randomRange(2.7, 3.3);
      } else if (b.state === 'charge') {
        const chargeSpd = (b.dir === -1 ? 205 : 225) * fast;
        b.x += b.dir * chargeSpd * dt;
        if (b.x < 16) b.dir = 1;
        if (b.x > 350 && b.dir === 1) {
          b.x = 350;
          b.state = 'idle';
          this.bossActionTimer = randomRange(0.85, 1.6);
        }
      }
    } else {
      // TERMO SUPREMO (El Monumental): variable pressure telegraph + unpredictable cork bombs & steam heights!
      const bob = Math.sin(this.fightElapsed * 2.5 * fast) * 8;
      b.y = ARENA_GROUND_Y - b.h + (b.state === 'idle' ? Math.min(0, bob) : 0);
      if (b.state === 'idle' && this.bossActionTimer <= 0) {
        const picked = pickRandomBossAttack(
          ['volley', 'enraged'] as const,
          this.lastBossAttack as 'volley' | 'enraged' | null,
          this.bossSameStreak,
        );
        this.lastBossAttack = picked.attack;
        this.bossSameStreak = picked.sameStreak;
        this.bossPendingAttack = picked.attack;
        b.state = 'telegraph';
        this.bossActionTimer = randomRange(0.42, 0.85);
      } else if (b.state === 'telegraph' && this.bossActionTimer <= 0) {
        if (this.bossPendingAttack === 'volley') {
          b.state = 'volley'; // Bouncing cork bombs
          this.bossActionTimer = randomRange(1.5, 2.35);
          this.bossSubTimer = 0.08;
        } else {
          b.state = 'enraged'; // Boiling steam lines
          this.bossActionTimer = randomRange(1.45, 2.25);
          this.bossSubTimer = 0.05;
          this.spawnSpriteVfx('termoRing', b.x + 2, b.y + b.h * 0.55, 44, 0.35);
        }
      } else if (b.state === 'volley') {
        if (this.bossSubTimer <= 0) {
          this.bossSubTimer =
            b.phase === 2 ? randomRange(0.4, 0.72) : randomRange(0.58, 0.98);
          this.spawnSpriteVfx('termoBurst', b.x + b.w * 0.42, b.y + 4, 34, 0.28);
          this.shots.push({
            id: this.nextShotId++,
            x: b.x + 8,
            y: b.y + 12,
            vx: -randomRange(105, 215) * fast,
            vy: -randomRange(105, 195),
            r: 6,
            owner: 'boss',
            kind: 'cork',
          });
        }
        if (this.bossActionTimer <= 0) {
          b.state = 'idle';
          this.bossActionTimer = randomRange(0.75, 1.5);
        }
      } else if (b.state === 'enraged') {
        if (this.bossSubTimer <= 0) {
          this.bossSubTimer =
            b.phase === 2 ? randomRange(0.22, 0.42) : randomRange(0.32, 0.56);
          const heights = [ARENA_GROUND_Y - 12, ARENA_GROUND_Y - 38, ARENA_GROUND_Y - 64];
          const sy = heights[Math.floor(Math.random() * heights.length)];
          this.spawnSpriteVfx('termoRing', b.x + 2, sy, 32, 0.24);
          this.shots.push({
            id: this.nextShotId++,
            x: b.x + 6,
            y: sy,
            vx: -randomRange(162, 232) * fast,
            vy: 0,
            r: 6,
            owner: 'boss',
            kind: 'steam',
          });
        }
        if (this.bossActionTimer <= 0) {
          b.state = 'idle';
          this.bossActionTimer = randomRange(0.75, 1.48);
        }
      }
    }
  }

  private updateBossArena(dt: number): void {
    const inp = this.mergedInput();

    if (this.role === 'guest') {
      if (this.bossHurtPoseTimer > 0) this.bossHurtPoseTimer = Math.max(0, this.bossHurtPoseTimer - dt);
      if (this.bossHurtPoseCooldown > 0) this.bossHurtPoseCooldown = Math.max(0, this.bossHurtPoseCooldown - dt);
      // Client predicts own Natalia smoothly and sends lightweight position/attack state
      const firedShot = this.stepLocalPlayer(this.p2, dt, inp);
      if (this.p1.alive && this.p2.alive) {
        const tether = applyHandHoldTether(
          { x: this.p2.x, y: this.p2.y, vx: this.p2.vx, vy: this.p2.vy },
          { x: this.p1.x, y: this.p1.y },
          { ...ARENA_HAND_HOLD, dt, verticalPull: true },
        );
        this.p2.x = Math.max(12, Math.min(ARENA_W - 26, tether.x));
        this.p2.y = Math.max(12, Math.min(ARENA_GROUND_Y - PLAYER_H, tether.y));
        this.p2.vx = tether.vx;
        this.p2.vy = tether.vy;
        this.handTension = tether.tension;
      } else {
        this.handTension = 0;
      }
      if (this.elapsed - this.lastNetSend >= 0.045 || firedShot) {
        this.lastNetSend = this.elapsed;
        this.session.send({ t: 'guest_input', p2: { ...this.p2 }, firedShot });
      }
      return;
    }

    // HOST or SOLO: Authoritative simulation!
    if (this.fightStatus === 'fight') {
      this.fightElapsed += dt;
    }
    if (this.role === 'host' && this.p2.invuln > 0) {
      this.p2.invuln = Math.max(0, this.p2.invuln - dt);
    }

    const p1Shot = this.stepLocalPlayer(this.p1, dt, inp);
    if (this.role === 'host' && this.p1.alive && this.p2.alive) {
      const tether = applyHandHoldTether(
        { x: this.p1.x, y: this.p1.y, vx: this.p1.vx, vy: this.p1.vy },
        { x: this.p2.x, y: this.p2.y },
        { ...ARENA_HAND_HOLD, dt, verticalPull: true },
      );
      this.p1.x = Math.max(12, Math.min(ARENA_W - 26, tether.x));
      this.p1.y = Math.max(12, Math.min(ARENA_GROUND_Y - PLAYER_H, tether.y));
      this.p1.vx = tether.vx;
      this.p1.vy = tether.vy;
      this.handTension = tether.tension;
    } else {
      this.handTension = 0;
    }
    if (p1Shot) {
      this.shots.push({
        id: this.nextShotId++,
        x: p1Shot.x,
        y: p1Shot.y,
        vx: p1Shot.vx,
        vy: p1Shot.vy,
        r: 4,
        owner: 'p1',
        kind: 'bolt',
      });
    }

    this.updateBossAI(dt);

    // Co-op revive check!
    if (this.role === 'host') {
      const dist = Math.hypot(this.p1.x - this.p2.x, this.p1.y - this.p2.y);
      if (this.p1.alive && !this.p2.alive && dist < 24) {
        this.p2.alive = true;
        this.p2.hp = 1;
        this.p2.invuln = 1.6;
        this.audio.powerup();
        this.spawnBurst(this.p2.x + 7, this.p2.y + 8, '#ff649b', 12);
        this.session.send({ t: 'revive_p2' });
      } else if (this.p2.alive && !this.p1.alive && dist < 24) {
        this.p1.alive = true;
        this.p1.hp = 1;
        this.p1.invuln = 1.6;
        this.audio.powerup();
        this.spawnBurst(this.p1.x + 7, this.p1.y + 8, '#ffd54a', 12);
      }
    }

    // Update projectiles & hits
    const b = this.boss;
    const nextShots: NetProjectileSnap[] = [];
    for (const s of this.shots) {
      if (s.kind === 'mate' || s.kind === 'cork') {
        s.vy += 420 * dt;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      if (s.kind === 'cork' && s.y + s.r >= ARENA_GROUND_Y) {
        s.y = ARENA_GROUND_Y - s.r;
        s.vy = -195;
      }

      if (s.x < -20 || s.x > ARENA_W + 20 || s.y < -20 || s.y > ARENA_H + 20) continue;

      if (s.owner === 'p1' || s.owner === 'p2') {
        if (circleHitsRect(s.x, s.y, s.r, b.x, b.y, b.w, b.h)) {
          this.damageBoss(1);
          this.spawnSpriteVfx(s.owner === 'p1' ? 'p1Impact' : 'p2Impact', s.x, s.y, 26, 0.18);
          this.spawnBurst(s.x, s.y, s.owner === 'p1' ? '#ffd54a' : '#ff649b', 4);
          continue;
        }
      } else if (this.fightStatus === 'fight') {
        if (circleHitsRect(s.x, s.y, s.r, this.p1.x, this.p1.y, PLAYER_W, PLAYER_H)) {
          this.damagePlayer(this.p1);
          continue;
        }
        if (
          this.role === 'host' &&
          circleHitsRect(s.x, s.y, s.r, this.p2.x, this.p2.y, PLAYER_W, PLAYER_H)
        ) {
          this.damagePlayer(this.p2);
          continue;
        }
      }

      nextShots.push(s);
    }
    this.shots = nextShots;

    // Boss contact damage
    if (this.fightStatus === 'fight') {
      if (circleHitsRect(this.p1.x + 7, this.p1.y + 12, 6, b.x + 4, b.y + 4, b.w - 8, b.h - 8)) {
        this.damagePlayer(this.p1);
      }
      if (
        this.role === 'host' &&
        circleHitsRect(this.p2.x + 7, this.p2.y + 12, 6, b.x + 4, b.y + 4, b.w - 8, b.h - 8)
      ) {
        this.damagePlayer(this.p2);
      }
    }

    // Lose check
    if (this.fightStatus === 'fight') {
      const allDown = this.role === 'solo' ? !this.p1.alive : !this.p1.alive && !this.p2.alive;
      if (allDown) {
        this.fightStatus = 'lose';
        this.audio.gameover();
        this.emitHud(true);
      }
    }

    // Broadcast authoritative snapshot at ~20 Hz to Player 2 (including p2Health!)
    if (this.role === 'host' && this.elapsed - this.lastNetSend >= 0.05) {
      this.lastNetSend = this.elapsed;
      this.session.send({
        t: 'host_state',
        p1: this.p1,
        p2Health: {
          hp: this.p2.hp,
          invuln: this.p2.invuln,
          alive: this.p2.alive,
        },
        boss: this.boss,
        shots: this.shots,
        status: this.fightStatus,
        elapsed: this.fightElapsed,
        defeated: this.defeated,
      });
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 35 + Math.random() * 125;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 20,
        size: 2 + Math.floor(Math.random() * 3),
        color,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.35,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += 260 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    for (let i = this.spriteVfx.length - 1; i >= 0; i--) {
      const v = this.spriteVfx[i];
      v.life += dt;
      if (v.life >= v.maxLife) {
        this.spriteVfx.splice(i, 1);
      }
    }
  }

  private emitHud(force: boolean): void {
    if (!force && this.elapsed - this.lastHudEmit < 0.12) return;
    this.lastHudEmit = this.elapsed;
    const me = this.role === 'guest' ? this.p2Map : this.p1Map;
    this.onHud({
      scene: this.scene,
      role: this.role,
      nearbyBoss: this.scene === 'map' ? findNearbyBossNode(me.x, me.y, 44) : null,
      activeBoss: this.activeBossDef,
      bossHp: this.boss.hp,
      bossMaxHp: this.boss.maxHp,
      bossPhase: this.boss.phase,
      p1Hp: this.p1.hp,
      p2Hp: this.p2.hp,
      p1Alive: this.p1.alive,
      p2Alive: this.p2.alive,
      fightStatus: this.fightStatus,
      defeated: [...this.defeated],
      muted: this.audio.isMuted(),
      peerConnected: this.session.status === 'connected',
      roomCode: this.session.roomCode,
      disconnectMsg: this.disconnectMsg,
      handTension: this.handTension,
    });
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.setTransform(SPRITE_SCALE, 0, 0, SPRITE_SCALE, 0, 0);
    ctx.imageSmoothingEnabled = false;

    if (this.scene === 'map') {
      this.renderOverworldMap(ctx);
    } else {
      this.renderBossArena(ctx);
    }

    // Sprite VFX (impact sparks, bursts & shock rings)
    for (const v of this.spriteVfx) {
      const img = this.getReadySprite(v.key);
      if (!img) continue;
      const t = v.life / v.maxLife;
      const isSpark =
        v.key === 'spark' ||
        v.key === 'carpSpark' ||
        v.key === 'termoSpark' ||
        v.key === 'p1Impact' ||
        v.key === 'p2Impact';
      const scale = isSpark ? 0.65 + t * 0.65 : v.key === 'termoRing' ? 0.6 + t * 0.95 : 0.75 + t * 0.55;
      ctx.save();
      ctx.translate(v.x, v.y);
      ctx.rotate(v.key === 'termoRing' ? 0 : v.rot);
      ctx.globalAlpha = Math.max(0, 1 - t * 0.9);
      ctx.imageSmoothingEnabled = true;
      const drawW = v.size * scale;
      const drawH = (img.naturalHeight / img.naturalWidth) * drawW;
      ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
      ctx.restore();
    }

    // Particles
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, 1 - pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.floor(pt.x), Math.floor(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  private renderOverworldMap(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#2b5d87';
    ctx.fillRect(0, 0, MAP_W, MAP_H);

    // Draw custom Buenos Aires Cuphead-style island map!
    if (
      this.mapImg &&
      (this.mapImgReady || (this.mapImg.complete && this.mapImg.naturalWidth > 0)) &&
      this.mapImg.naturalWidth > 0
    ) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.mapImg, 0, 0, this.mapImg.naturalWidth, this.mapImg.naturalHeight, 0, 0, MAP_W, MAP_H);
      ctx.restore();
    }

    // Subtle animated sunset water sparkles along the edges
    ctx.fillStyle = 'rgba(255, 240, 196, 0.28)';
    for (let i = 0; i < 10; i++) {
      const rx = ((i * 58 + this.elapsed * 9) % (MAP_W + 20)) - 10;
      const ry = i % 2 === 0 ? 18 + (i * 7) % 24 : MAP_H - 22 - ((i * 5) % 18);
      ctx.fillRect(Math.floor(rx), ry, 8, 1.5);
    }

    // Compact pulsing Cuphead boss node badges aligned onto the real landmarks
    const crownImg = this.getReadySprite('crown');
    for (const node of COOP_BOSSES) {
      const done = this.defeated.includes(node.id);
      const pulse = 1 + Math.sin(this.elapsed * 5 + node.mapX) * 0.1;
      ctx.save();
      ctx.translate(node.mapX, node.mapY);

      // Soft outer glow halo
      ctx.strokeStyle = done ? 'rgba(255,213,74,0.8)' : node.accent;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.55 + Math.sin(this.elapsed * 5) * 0.2;
      ctx.beginPath();
      ctx.arc(0, 0, 13 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Grounded shadow + crisp circular badge
      ctx.fillStyle = 'rgba(20,14,28,0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 9, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2b2130';
      ctx.beginPath();
      ctx.arc(0, 0, 10 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = done ? '#ffd54a' : node.accent;
      ctx.beginPath();
      ctx.arc(0, 0, 8 * pulse, 0, Math.PI * 2);
      ctx.fill();

      const trophyImg =
        node.id === 'carpincho'
          ? this.getReadySprite('carpTrophy')
          : node.id === 'termo'
            ? this.getReadySprite('termoMedal')
            : crownImg;
      if (done && trophyImg) {
        ctx.imageSmoothingEnabled = true;
        const tw = node.id === 'carpincho' ? 10 : node.id === 'termo' ? 9.5 : 12;
        const th = (trophyImg.naturalHeight / trophyImg.naturalWidth) * tw;
        ctx.drawImage(trophyImg, -tw * 0.5, -th * 0.5, tw, th);
      } else {
        ctx.font = 'bold 7px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#2b2130';
        ctx.fillText(done ? '★' : '!', 0, 1);
      }

      // Clean high-contrast plaque label underneath
      ctx.font = 'bold 5px "Press Start 2P", monospace';
      const labelW = ctx.measureText(node.zone).width + 8;
      ctx.fillStyle = 'rgba(31, 22, 41, 0.9)';
      ctx.fillRect(-labelW / 2, 13, labelW, 10);
      ctx.strokeStyle = done ? '#ffd54a' : '#fff3d6';
      ctx.lineWidth = 1;
      ctx.strokeRect(-labelW / 2, 13, labelW, 10);
      ctx.fillStyle = done ? '#ffd54a' : '#fff8ee';
      ctx.fillText(node.zone, 0, 18.5);
      ctx.restore();
    }

    // Draw BOTH characters walking simultaneously on the map!
    const drawMapPlayer = (
      p: { x: number; y: number; facing: 1 | -1; moving: boolean },
      skin: 'hero' | 'sheet',
      tag: string,
      tagColor: string,
    ) => {
      const anim: PlayerAnimState = p.moving
        ? Math.floor(this.elapsed * 8) % 2 === 0
          ? 'run1'
          : 'run2'
        : 'idle';
      ctx.fillStyle = 'rgba(20,14,28,0.3)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 1, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      drawPlayer(ctx, p.x, p.y, p.facing, anim, 0.92, 0.92, false, this.elapsed, skin);
      ctx.font = 'bold 5.5px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#2b2130';
      ctx.fillText(tag, p.x + 0.8, p.y - 29.2);
      ctx.fillStyle = tagColor;
      ctx.fillText(tag, p.x, p.y - 30);
    };

    drawMapPlayer(this.p1Map, 'hero', 'J1', '#ffd54a');
    if (this.role !== 'solo') {
      drawMapPlayer(this.p2Map, 'sheet', 'J2', '#ff80b0');
      this.renderHandHoldLink(
        ctx,
        this.p1Map.x,
        this.p1Map.y - 11,
        this.p2Map.x,
        this.p2Map.y - 11,
        this.handTension,
      );
    }
  }

  private renderHandHoldLink(
    ctx: CanvasRenderingContext2D,
    ax: number,
    ay: number,
    bx: number,
    by: number,
    tension: number,
  ): void {
    const t = Math.max(0, Math.min(1, tension));
    const jitter = t > 0.45 ? Math.sin(this.elapsed * 42) * (t - 0.3) * 2.2 : 0;
    const mx = (ax + bx) * 0.5;
    const sag = (1 - t) * 4.5;
    const my = (ay + by) * 0.5 + sag + jitter;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer tension glow when pulling hard
    if (t > 0.45) {
      ctx.strokeStyle = t > 0.72 ? 'rgba(255, 213, 74, 0.72)' : 'rgba(255, 100, 155, 0.58)';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(mx, my, bx, by);
      ctx.stroke();
    }

    // Dark pixel-art outline around intertwined arms
    ctx.strokeStyle = '#2b2130';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(mx, my, bx, by);
    ctx.stroke();

    // Warm skin-toned arms meeting at the center
    ctx.strokeStyle = t > 0.72 ? '#ffd6b0' : '#f3c6a5';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(mx, my, bx, by);
    ctx.stroke();

    // Clasped hands midpoint
    ctx.fillStyle = '#2b2130';
    ctx.beginPath();
    ctx.arc(mx, my, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f3c6a5';
    ctx.beginPath();
    ctx.arc(mx, my, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Tiny pulsing pixel heart above the clasped hands
    const pulseRate = 5 + t * 9;
    const heartScale = 1 + Math.sin(this.elapsed * pulseRate) * (0.14 + t * 0.14);
    const hx = mx;
    const hy = my - 4.8;
    ctx.translate(hx, hy);
    ctx.scale(heartScale, heartScale);
    const heartColor = t > 0.65 ? '#ff4d6d' : '#ff649b';
    const highlight = t > 0.65 ? '#ffd54a' : '#ffc2d9';

    ctx.fillStyle = '#2b2130';
    ctx.fillRect(-3.5, -2.5, 7, 4);
    ctx.fillRect(-2.5, -3.5, 2, 1.5);
    ctx.fillRect(0.5, -3.5, 2, 1.5);
    ctx.fillRect(-2.5, 1, 5, 1.5);
    ctx.fillRect(-1.5, 2, 3, 1.5);

    ctx.fillStyle = heartColor;
    ctx.fillRect(-2.5, -2, 2, 3);
    ctx.fillRect(0.5, -2, 2, 3);
    ctx.fillRect(-1.5, -1, 3, 3);
    ctx.fillRect(-0.5, 1.5, 1, 1);

    ctx.fillStyle = highlight;
    ctx.fillRect(-2, -1.5, 1, 1);
    ctx.restore();
  }

  private renderBossArena(ctx: CanvasRenderingContext2D): void {
    // Background landmark image
    const bg = this.activeBossDef ? this.bgImages.get(this.activeBossDef.bgUrl) : null;
    const bgReady = this.activeBossDef
      ? this.bgReady.has(this.activeBossDef.bgUrl) ||
        Boolean(bg && bg.complete && bg.naturalWidth > 0)
      : false;
    ctx.fillStyle = '#23192d';
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    if (bg && bgReady && bg.naturalWidth > 0) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(bg, 0, 0, bg.naturalWidth, bg.naturalHeight, 0, -24, ARENA_W, 270);
      ctx.restore();
    }

    // Soft top readability band
    ctx.fillStyle = 'rgba(22, 14, 30, 0.36)';
    ctx.fillRect(0, 0, ARENA_W, 44);

    // Arena Buenos Aires sidewalk ground floor
    ctx.fillStyle = '#3b2e38';
    ctx.fillRect(0, ARENA_GROUND_Y, ARENA_W, ARENA_H - ARENA_GROUND_Y);
    ctx.fillStyle = '#ece0c8';
    ctx.fillRect(0, ARENA_GROUND_Y, ARENA_W, 6);
    ctx.fillStyle = '#c4ae8c';
    ctx.fillRect(0, ARENA_GROUND_Y + 6, ARENA_W, 4);
    ctx.fillStyle = '#2b2130';
    ctx.fillRect(0, ARENA_GROUND_Y + 10, ARENA_W, 2);
    // Sidewalk tile seams
    ctx.fillStyle = '#2b2130';
    for (let x = 0; x < ARENA_W; x += 24) {
      ctx.fillRect(x, ARENA_GROUND_Y, 1, 10);
      ctx.fillStyle = 'rgba(255,248,238,0.12)';
      ctx.fillRect(x + 2, ARENA_GROUND_Y + 15, 16, 4);
      ctx.fillStyle = '#2b2130';
    }

    // Wrought-iron balcony floating platforms
    for (const plat of ARENA_PLATFORMS) {
      // Support brackets
      ctx.fillStyle = '#2b2130';
      ctx.fillRect(plat.x + 6, plat.y + 8, 4, 6);
      ctx.fillRect(plat.x + plat.w - 10, plat.y + 8, 4, 6);
      ctx.fillStyle = '#5c4b5c';
      ctx.fillRect(plat.x + 7, plat.y + 8, 2, 4);
      ctx.fillRect(plat.x + plat.w - 9, plat.y + 8, 2, 4);

      // Platform slab
      ctx.fillStyle = '#2b2130';
      ctx.fillRect(plat.x - 1, plat.y - 1, plat.w + 2, 10);
      ctx.fillStyle = '#f2e0c4';
      ctx.fillRect(plat.x, plat.y, plat.w, 4);
      ctx.fillStyle = '#a67b56';
      ctx.fillRect(plat.x, plat.y + 4, plat.w, 4);
      // Decorative rivets / stone joints
      ctx.fillStyle = '#2b2130';
      for (let rx = plat.x + 12; rx < plat.x + plat.w - 6; rx += 14) {
        ctx.fillRect(rx, plat.y, 1, 4);
        ctx.fillRect(rx + 6, plat.y + 5, 2, 2);
      }
    }

    // Render Boss!
    this.renderBossSprite(ctx);

    // Render BOTH Players simultaneously!
    const drawArenaPlayer = (p: NetPlayerSnap, skin: 'hero' | 'sheet', tag: string, color: string) => {
      const blink = p.invuln > 0 && Math.floor(this.elapsed * 18) % 2 === 0;
      if (!p.alive) {
        // Floating spirit heart waiting to be revived!
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = color;
        ctx.strokeStyle = '#2b2130';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x + 7, p.y + 10, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#2b2130';
        ctx.font = 'bold 5px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('REV', p.x + 7, p.y + 12);
        ctx.restore();
        return;
      }
      if (blink) ctx.globalAlpha = 0.45;
      const anim: PlayerAnimState =
        p.anim === 'run'
          ? Math.floor(this.elapsed * 10) % 2 === 0
            ? 'run1'
            : 'run2'
          : p.anim;
      drawPlayer(ctx, p.x + PLAYER_W * 0.5, p.y + PLAYER_H, p.facing, anim, 1, 1, false, this.elapsed, skin);
      ctx.globalAlpha = 1;
      ctx.font = 'bold 5.5px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#2b2130';
      ctx.fillText(tag, p.x + 8, p.y - 8);
      ctx.fillStyle = color;
      ctx.fillText(tag, p.x + 7, p.y - 9);
    };

    drawArenaPlayer(this.p1, 'hero', 'J1', '#ffd54a');
    if (this.role !== 'solo') {
      drawArenaPlayer(this.p2, 'sheet', 'J2', '#ff80b0');
      if (this.p1.alive && this.p2.alive) {
        this.renderHandHoldLink(
          ctx,
          this.p1.x + PLAYER_W * 0.5,
          this.p1.y + PLAYER_H - 11,
          this.p2.x + PLAYER_W * 0.5,
          this.p2.y + PLAYER_H - 11,
          this.handTension,
        );
      }
    }

    // Render Projectiles
    for (const s of this.shots) {
      ctx.save();
      ctx.translate(Math.floor(s.x), Math.floor(s.y));
      if (s.owner === 'p1' || s.owner === 'p2') {
        const pImg = this.getReadySprite(s.owner === 'p1' ? 'p1Shot' : 'p2Shot');
        if (pImg) {
          ctx.rotate(Math.atan2(s.vy, s.vx));
          ctx.imageSmoothingEnabled = true;
          const dw = 22;
          const dh = (pImg.naturalHeight / pImg.naturalWidth) * dw;
          ctx.drawImage(pImg, -dw * 0.5, -dh * 0.5, dw, dh);
        } else {
          // Subtle glow trail fallback while sprite loads
          ctx.fillStyle = s.owner === 'p1' ? 'rgba(255,213,74,0.35)' : 'rgba(255,100,155,0.35)';
          ctx.beginPath();
          ctx.arc(-s.vx * 0.018, -s.vy * 0.018, s.r * 1.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = s.owner === 'p1' ? '#ffd54a' : '#ff649b';
          ctx.strokeStyle = '#2b2130';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, s.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fffdf0';
          ctx.fillRect(-1.5, -1.5, 2, 2);
        }
      } else if (s.kind === 'feather') {
        const ang = Math.atan2(s.vy, s.vx) - Math.PI;
        const fImg = this.getReadySprite(this.boss.phase === 2 ? 'featherP2' : 'feather');
        ctx.rotate(ang);
        if (fImg) {
          ctx.imageSmoothingEnabled = true;
          const dw = this.boss.phase === 2 ? 32 : 28;
          const dh = (fImg.naturalHeight / fImg.naturalWidth) * dw;
          ctx.drawImage(fImg, -dw * 0.5, -dh * 0.5, dw, dh);
        } else {
          ctx.fillStyle = '#d7ecfa';
          ctx.strokeStyle = '#2b2130';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(0, 0, 8, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (s.kind === 'mate') {
        const mImg = this.getReadySprite('mateShot');
        if (mImg) {
          ctx.rotate(Math.atan2(s.vy, s.vx) - Math.PI);
          ctx.imageSmoothingEnabled = true;
          const dw = 24;
          const dh = (mImg.naturalHeight / mImg.naturalWidth) * dw;
          ctx.drawImage(mImg, -dw * 0.5, -dh * 0.5, dw, dh);
        } else {
          ctx.fillStyle = '#64ad54';
          ctx.strokeStyle = '#2b2130';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#b9f0a8';
          ctx.fillRect(-2, -3, 3, 2);
        }
      } else if (s.kind === 'cork') {
        const corkImg = this.getReadySprite('termoCork');
        if (corkImg) {
          ctx.rotate(Math.sin(this.elapsed * 9 + s.id) * 0.45);
          ctx.imageSmoothingEnabled = true;
          const dw = 22;
          const dh = (corkImg.naturalHeight / corkImg.naturalWidth) * dw;
          ctx.drawImage(corkImg, -dw * 0.5, -dh * 0.5, dw, dh);
        } else {
          ctx.fillStyle = '#d49a6a';
          ctx.strokeStyle = '#2b2130';
          ctx.lineWidth = 1.2;
          ctx.fillRect(-5, -4, 10, 8);
          ctx.strokeRect(-5, -4, 10, 8);
          ctx.fillStyle = '#f2c89c';
          ctx.fillRect(-3, -2, 4, 2);
        }
      } else if (s.kind === 'steam') {
        const stImg = this.getReadySprite(this.boss.id === 'termo' ? 'termoSteam' : 'steamShot');
        if (stImg) {
          ctx.imageSmoothingEnabled = true;
          const dw = this.boss.id === 'termo' ? 32 : 26;
          const dh = (stImg.naturalHeight / stImg.naturalWidth) * dw;
          ctx.drawImage(stImg, -dw * 0.5, -dh * 0.5, dw, dh);
        } else {
          ctx.fillStyle = 'rgba(255,248,238,0.92)';
          ctx.strokeStyle = '#2b2130';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        const cImg = this.getReadySprite('crumb');
        if (cImg) {
          ctx.rotate(this.elapsed * 4.5 + s.id);
          ctx.imageSmoothingEnabled = true;
          const dw = 20;
          const dh = (cImg.naturalHeight / cImg.naturalWidth) * dw;
          ctx.drawImage(cImg, -dw * 0.5, -dh * 0.5, dw, dh);
        } else {
          ctx.fillStyle = '#e5a454';
          ctx.strokeStyle = '#2b2130';
          ctx.lineWidth = 1.2;
          ctx.fillRect(-4, -4, 8, 8);
          ctx.strokeRect(-4, -4, 8, 8);
        }
      }
      ctx.restore();
    }
  }

  private renderBossSprite(ctx: CanvasRenderingContext2D): void {
    const b = this.boss;
    const cx = b.x + b.w * 0.5;
    const cy = b.y + b.h * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    if (b.state === 'ko') {
      ctx.rotate(Math.sin(this.elapsed * 18) * 0.2);
      ctx.globalAlpha = 0.65;
    }
    const isHit = b.flash > 0;
    const showHurtPose =
      this.bossHurtPoseTimer > 0 && (b.state === 'idle' || this.bossHurtPoseTimer > 0.24);
    const rageTint = b.phase === 2 && Math.floor(this.elapsed * 10) % 2 === 0;

    if (b.id === 'palomon') {
      // Pick exact animation frame from the 8 custom El Rey Palomón sprites!
      let pose: PalomonSpriteKey;
      if (b.state === 'ko') {
        pose = 'ko';
      } else if (showHurtPose) {
        pose = 'hurt';
      } else if (b.state === 'enraged') {
        pose = 'enraged';
      } else if (b.state === 'swoop') {
        pose = 'swoop';
      } else if (b.state === 'volley') {
        pose = 'volley';
      } else if (b.state === 'telegraph') {
        pose = 'telegraph';
      } else {
        pose = Math.floor(this.elapsed * 6.5) % 2 === 0 ? 'idle1' : 'idle2';
      }

      const sprite = this.getReadySprite(pose);
      if (sprite) {
        if (b.state === 'swoop' && b.dir === 1) {
          ctx.scale(-1, 1);
        }
        if (isHit) {
          ctx.translate(1.5, -0.75);
          if (this.supportsCtxFilter) ctx.filter = 'brightness(1.4)';
          else ctx.globalAlpha = 0.78;
        }
        const targetH = b.state === 'swoop' ? 56 : 70;
        const targetW = (sprite.naturalWidth / sprite.naturalHeight) * targetH;
        // Subtle Phase 2 crimson aura behind Palomón
        if (b.phase === 2 && b.state !== 'ko') {
          ctx.save();
          if (this.supportsCtxFilter) ctx.filter = 'none';
          ctx.globalAlpha = 0.25 + Math.sin(this.elapsed * 14) * 0.12;
          ctx.fillStyle = '#ff4d6d';
          ctx.beginPath();
          ctx.arc(0, 0, targetH * 0.56, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(sprite, -targetW * 0.5, -targetH * 0.5, targetW, targetH);
      } else {
        // Fallback silhouette while sprite loads
        ctx.fillStyle = isHit ? '#fff8ee' : '#58697d';
        ctx.strokeStyle = '#2b2130';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 4, 28, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (b.id === 'carpincho') {
      // Pick exact animation frame from the 8 custom El Gran Carpincho sprites!
      let pose: PalomonSpriteKey;
      if (b.state === 'ko') {
        pose = 'carpKo';
      } else if (showHurtPose) {
        pose = 'carpHurt';
      } else if (b.state === 'charge') {
        pose = 'carpCharge';
      } else if (b.state === 'volley') {
        pose = 'carpVolley';
      } else if (b.state === 'telegraph') {
        pose = 'carpTelegraph';
      } else if (b.phase === 2 && Math.floor(this.elapsed * 3.5) % 2 === 0) {
        pose = 'carpEnraged';
      } else {
        pose = Math.floor(this.elapsed * 5) % 2 === 0 ? 'carpIdle1' : 'carpIdle2';
      }

      const sprite = this.getReadySprite(pose);
      if (sprite) {
        if (b.state === 'charge' && b.dir === 1) {
          ctx.scale(-1, 1);
        }
        if (isHit) {
          ctx.translate(1.5, -0.5);
          if (this.supportsCtxFilter) ctx.filter = 'brightness(1.38)';
          else ctx.globalAlpha = 0.78;
        }
        const targetH = b.state === 'ko' ? 50 : b.state === 'charge' ? 56 : 70;
        const targetW = (sprite.naturalWidth / sprite.naturalHeight) * targetH;
        // Anchor feet solidly to bottom of boss hitbox / ARENA_GROUND_Y
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(sprite, -targetW * 0.5, b.h * 0.5 - targetH + 4, targetW, targetH);
      } else {
        // Fallback silhouette
        ctx.fillStyle = isHit ? '#fff8ee' : rageTint ? '#d46a44' : '#9c6b43';
        ctx.strokeStyle = '#2b2130';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-34, -22, 68, 48, 18);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      // TERMO SUPREMO (El Monumental) — 8 custom River Plate thermos poses!
      let pose: PalomonSpriteKey;
      if (b.state === 'ko') {
        pose = 'termoKo';
      } else if (showHurtPose) {
        pose = 'termoHurt';
      } else if (b.state === 'enraged') {
        pose =
          b.phase === 2 && Math.floor(this.elapsed * 5) % 2 === 0
            ? 'termoEnraged'
            : 'termoSteamAttack';
      } else if (b.state === 'volley') {
        pose = 'termoVolley';
      } else if (b.state === 'telegraph') {
        pose = 'termoTelegraph';
      } else if (b.phase === 2 && Math.floor(this.elapsed * 3.5) % 2 === 0) {
        pose = 'termoEnraged';
      } else {
        pose = Math.floor(this.elapsed * 4.5) % 2 === 0 ? 'termoIdle1' : 'termoIdle2';
      }

      const sprite = this.getReadySprite(pose);
      if (sprite) {
        if (isHit) {
          ctx.translate(1.5, -0.5);
          if (this.supportsCtxFilter) ctx.filter = 'brightness(1.38)';
          else ctx.globalAlpha = 0.78;
        }
        const targetH = b.state === 'ko' ? 58 : b.state === 'enraged' ? 76 : 74;
        const targetW = (sprite.naturalWidth / sprite.naturalHeight) * targetH;
        // Subtle Phase 2 red energy glow behind Termo Supremo
        if (b.phase === 2 && b.state !== 'ko') {
          ctx.save();
          if (this.supportsCtxFilter) ctx.filter = 'none';
          ctx.globalAlpha = 0.22 + Math.sin(this.elapsed * 14) * 0.1;
          ctx.fillStyle = '#ff2b4a';
          ctx.beginPath();
          ctx.arc(0, 0, targetH * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(sprite, -targetW * 0.5, b.h * 0.5 - targetH + 4, targetW, targetH);
      } else {
        // Fallback silhouette while sprite loads
        ctx.fillStyle = isHit ? '#fff8ee' : '#eef4fa';
        ctx.strokeStyle = '#2b2130';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-22, -26, 44, 58, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#d92638';
        ctx.beginPath();
        ctx.moveTo(-21, -8);
        ctx.lineTo(21, 14);
        ctx.lineTo(21, 24);
        ctx.lineTo(-21, 2);
        ctx.closePath();
        ctx.fill();
      }
    }

    if (b.state === 'telegraph') {
      if (this.supportsCtxFilter) ctx.filter = 'none';
      ctx.strokeStyle = '#ffd54a';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(b.w, b.h) * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  public destroy(): void {
    this.destroyed = true;
    this.spriteQueue = [];
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
  }
}
