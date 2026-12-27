import { RetroAudio } from './audio';
import {
  ARENA_GROUND_Y,
  ARENA_H,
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
  MAP_W,
  NetBossSnap,
  NetPlayerSnap,
  NetProjectileSnap,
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
  private bossAttackStep = 0;

  // Map positions
  private p1Map = { x: 86, y: 174, facing: 1 as 1 | -1, moving: false };
  private p2Map = { x: 112, y: 186, facing: 1 as 1 | -1, moving: false };

  // Boss arena actors
  private p1: NetPlayerSnap = defaultPlayer(78);
  private p2: NetPlayerSnap = defaultPlayer(112);
  private boss: NetBossSnap = defaultBoss('palomon');
  private shots: NetProjectileSnap[] = [];
  private nextShotId = 1;
  private fireCooldown = 0;
  private jumpWasPressed = false;
  private particles: Particle[] = [];

  private bgImages = new Map<string, HTMLImageElement>();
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

    this.session = session;
    this.role = role;
    this.onHud = onHud;

    void preloadJuanFullSheets();
    void preloadNataliaFullSheets();
    void preloadHeroSpriteSheet();
    void preloadNataliSpriteSheet();
    COOP_BOSSES.forEach((b) => this.preloadBg(b.bgUrl));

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
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    this.bgImages.set(url, img);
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
      this.p2 = msg.p2;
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
      this.p1 = msg.p1;
      this.boss = msg.boss;
      this.shots = msg.shots;
      this.fightStatus = msg.status;
      this.fightElapsed = msg.elapsed;
      this.defeated = msg.defeated;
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
    this.bossActionTimer = 1.4;
    this.bossSubTimer = 0;
    this.bossAttackStep = 0;
    this.p1 = defaultPlayer(76);
    this.p2 = defaultPlayer(112);
    this.boss = defaultBoss(def.id);
    this.shots = [];
    this.particles = [];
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

    if (dx !== 0 || dy !== 0) {
      me.x = Math.max(46, Math.min(MAP_W - 46, me.x + (dx / len) * MAP_SPEED * dt));
      me.y = Math.max(76, Math.min(MAP_H - 42, me.y + (dy / len) * MAP_SPEED * dt));
      if (dx !== 0) me.facing = dx > 0 ? 1 : -1;
      me.moving = true;
    } else {
      me.moving = false;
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
  }

  private damageBoss(dmg: number): void {
    if (this.fightStatus !== 'fight') return;
    this.boss.hp = Math.max(0, this.boss.hp - dmg);
    this.boss.flash = 0.1;
    this.boss.phase = computeBossPhase(this.boss.hp, this.boss.maxHp);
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
      this.emitHud(true);
    }
  }

  private updateBossAI(dt: number): void {
    const b = this.boss;
    if (b.flash > 0) b.flash = Math.max(0, b.flash - dt);
    if (this.fightStatus !== 'fight') return;

    const fast = b.phase === 2 ? 1.38 : 1;
    this.bossActionTimer -= dt * fast;
    this.bossSubTimer -= dt * fast;

    if (b.id === 'palomon') {
      // Hover bobbing pigeon monarch with feather spreads, swoops, and crumb rain
      if (b.state === 'idle' || b.state === 'volley') {
        const targetX = 330 + Math.sin(this.fightElapsed * 1.15 * fast) * 58;
        const targetY = 86 + Math.cos(this.fightElapsed * 2.1) * 32;
        b.x += (targetX - b.x) * Math.min(1, dt * 3.5);
        b.y += (targetY - b.y) * Math.min(1, dt * 3.5);
      }

      if (b.state === 'idle' && this.bossActionTimer <= 0) {
        const pick = this.bossAttackStep++ % 3;
        if (pick === 0) {
          b.state = 'volley';
          this.bossActionTimer = 1.6;
          this.bossSubTimer = 0.05;
        } else if (pick === 1) {
          b.state = 'telegraph';
          this.bossActionTimer = 0.65;
        } else {
          b.state = 'enraged'; // Crumb rain!
          this.bossActionTimer = 1.7;
          this.bossSubTimer = 0.1;
        }
      } else if (b.state === 'volley') {
        if (this.bossSubTimer <= 0) {
          this.bossSubTimer = b.phase === 2 ? 0.55 : 0.78;
          const cx = b.x + 8;
          const cy = b.y + b.h * 0.52;
          const count = b.phase === 2 ? 5 : 3;
          for (let i = 0; i < count; i++) {
            const ang = Math.PI + (i - (count - 1) * 0.5) * 0.24;
            this.shots.push({
              id: this.nextShotId++,
              x: cx,
              y: cy,
              vx: Math.cos(ang) * 145 * fast,
              vy: Math.sin(ang) * 145 * fast,
              r: 5,
              owner: 'boss',
              kind: 'feather',
            });
          }
        }
        if (this.bossActionTimer <= 0) {
          b.state = 'idle';
          this.bossActionTimer = 1.25;
        }
      } else if (b.state === 'telegraph' && this.bossActionTimer <= 0) {
        b.state = 'swoop';
        b.dir = -1;
        this.bossActionTimer = 2.2;
      } else if (b.state === 'swoop') {
        b.x += b.dir * 215 * fast * dt;
        b.y += ((ARENA_GROUND_Y - b.h - 14) - b.y) * Math.min(1, dt * 4);
        if (b.x < 18) b.dir = 1;
        if (b.x > 360 && b.dir === 1) {
          b.state = 'idle';
          this.bossActionTimer = 1.3;
        }
      } else if (b.state === 'enraged') {
        if (this.bossSubTimer <= 0) {
          this.bossSubTimer = b.phase === 2 ? 0.24 : 0.34;
          const rx = 28 + Math.random() * 290;
          this.shots.push({
            id: this.nextShotId++,
            x: rx,
            y: 10,
            vx: 0,
            vy: 135 * fast,
            r: 5,
            owner: 'boss',
            kind: 'crumb',
          });
        }
        if (this.bossActionTimer <= 0) {
          b.state = 'idle';
          this.bossActionTimer = 1.2;
        }
      }
    } else if (b.id === 'carpincho') {
      // Chill giant capybara: ground rolling charge + lobbed hot mate splashes + steam rings
      b.y = ARENA_GROUND_Y - b.h;
      if (b.state === 'idle' && this.bossActionTimer <= 0) {
        const pick = this.bossAttackStep++ % 2;
        if (pick === 0) {
          b.state = 'volley';
          this.bossActionTimer = 1.9;
          this.bossSubTimer = 0.08;
        } else {
          b.state = 'telegraph';
          this.bossActionTimer = 0.65;
        }
      } else if (b.state === 'volley') {
        if (this.bossSubTimer <= 0) {
          this.bossSubTimer = b.phase === 2 ? 0.5 : 0.72;
          const cx = b.x + 10;
          const cy = b.y + 18;
          this.shots.push({
            id: this.nextShotId++,
            x: cx,
            y: cy,
            vx: -(120 + Math.random() * 115),
            vy: -(165 + Math.random() * 55),
            r: 6,
            owner: 'boss',
            kind: 'mate',
          });
          if (b.phase === 2) {
            this.shots.push({
              id: this.nextShotId++,
              x: cx,
              y: ARENA_GROUND_Y - 14,
              vx: -175,
              vy: 0,
              r: 6,
              owner: 'boss',
              kind: 'steam',
            });
          }
        }
        if (this.bossActionTimer <= 0) {
          b.state = 'idle';
          this.bossActionTimer = 1.2;
        }
      } else if (b.state === 'telegraph' && this.bossActionTimer <= 0) {
        b.state = 'charge';
        b.dir = -1;
        this.bossActionTimer = 3.0;
      } else if (b.state === 'charge') {
        b.x += b.dir * 205 * fast * dt;
        if (b.x < 16) b.dir = 1;
        if (b.x > 350 && b.dir === 1) {
          b.x = 350;
          b.state = 'idle';
          this.bossActionTimer = 1.3;
        }
      }
    } else {
      // TERMO SUPREMO (El Monumental): pressurized steam bursts + bouncing cork bombs!
      const bob = Math.sin(this.fightElapsed * 2.5 * fast) * 14;
      b.y = ARENA_GROUND_Y - b.h + (b.state === 'idle' ? Math.min(0, bob) : 0);
      if (b.state === 'idle' && this.bossActionTimer <= 0) {
        const pick = this.bossAttackStep++ % 2;
        if (pick === 0) {
          b.state = 'volley'; // Bouncing cork bombs
          this.bossActionTimer = 2.0;
          this.bossSubTimer = 0.08;
        } else {
          b.state = 'enraged'; // Boiling steam lines
          this.bossActionTimer = 1.9;
          this.bossSubTimer = 0.05;
        }
      } else if (b.state === 'volley') {
        if (this.bossSubTimer <= 0) {
          this.bossSubTimer = b.phase === 2 ? 0.55 : 0.8;
          this.shots.push({
            id: this.nextShotId++,
            x: b.x + 8,
            y: b.y + 12,
            vx: -(125 + Math.random() * 65) * fast,
            vy: -140,
            r: 6,
            owner: 'boss',
            kind: 'cork',
          });
        }
        if (this.bossActionTimer <= 0) {
          b.state = 'idle';
          this.bossActionTimer = 1.15;
        }
      } else if (b.state === 'enraged') {
        if (this.bossSubTimer <= 0) {
          this.bossSubTimer = b.phase === 2 ? 0.28 : 0.4;
          const high = Math.random() > 0.45;
          this.shots.push({
            id: this.nextShotId++,
            x: b.x + 6,
            y: high ? ARENA_GROUND_Y - 38 : ARENA_GROUND_Y - 12,
            vx: -195 * fast,
            vy: 0,
            r: 6,
            owner: 'boss',
            kind: 'steam',
          });
        }
        if (this.bossActionTimer <= 0) {
          b.state = 'idle';
          this.bossActionTimer = 1.15;
        }
      }
    }
  }

  private updateBossArena(dt: number): void {
    const inp = this.mergedInput();

    if (this.role === 'guest') {
      // Client predicts own Natalia smoothly and sends lightweight position/attack state
      const firedShot = this.stepLocalPlayer(this.p2, dt, inp);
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

    const p1Shot = this.stepLocalPlayer(this.p1, dt, inp);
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

    // Broadcast authoritative snapshot at ~20 Hz to Player 2
    if (this.role === 'host' && this.elapsed - this.lastNetSend >= 0.05) {
      this.lastNetSend = this.elapsed;
      this.session.send({
        t: 'host_state',
        p1: this.p1,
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

    // Particles
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, 1 - pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.floor(pt.x), Math.floor(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  private renderOverworldMap(ctx: CanvasRenderingContext2D): void {
    // Ocean / Río de la Plata water backdrop
    ctx.fillStyle = '#3372a0';
    ctx.fillRect(0, 0, MAP_W, MAP_H);

    // Soft wave horizon stripes
    ctx.fillStyle = '#3f81b0';
    for (let y = 16; y < MAP_H; y += 34) {
      ctx.fillRect(0, y, MAP_W, 8);
    }

    // Subtle animated water sparkles
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let i = 0; i < 16; i++) {
      const rx = ((i * 52 + this.elapsed * 11) % (MAP_W + 40)) - 20;
      const ry = 20 + (i % 6) * 42;
      ctx.fillRect(Math.floor(rx), ry, i % 3 === 0 ? 22 : 12, 2);
    }

    // Cozy Cuphead-style Buenos Aires island landmass with coastal shadow
    ctx.fillStyle = 'rgba(22, 46, 68, 0.35)';
    ctx.beginPath();
    ctx.roundRect(38, 62, MAP_W - 72, MAP_H - 96, 48);
    ctx.fill();

    ctx.fillStyle = '#2b2130';
    ctx.beginPath();
    ctx.roundRect(34, 52, MAP_W - 68, MAP_H - 92, 48);
    ctx.fill();

    ctx.fillStyle = '#d4b483';
    ctx.beginPath();
    ctx.roundRect(38, 56, MAP_W - 76, MAP_H - 100, 44);
    ctx.fill();

    // Inner lush grass island
    ctx.fillStyle = '#5e9e5b';
    ctx.beginPath();
    ctx.roundRect(42, 56, MAP_W - 84, MAP_H - 110, 40);
    ctx.fill();

    ctx.fillStyle = '#73b86e';
    ctx.beginPath();
    ctx.roundRect(48, 60, MAP_W - 96, MAP_H - 122, 34);
    ctx.fill();

    // Tiny decorative grass tufts
    ctx.fillStyle = '#4e874b';
    const tufts = [
      [82, 84], [134, 108], [198, 76], [280, 178], [344, 96], [404, 134], [156, 198], [248, 194],
    ];
    for (const [gx, gy] of tufts) {
      ctx.fillRect(gx, gy, 2, 4);
      ctx.fillRect(gx + 3, gy - 1, 2, 5);
    }

    // Palermo Lake patch with shimmer & tiny wooden dock
    ctx.fillStyle = '#2b2130';
    ctx.beginPath();
    ctx.ellipse(244, 118, 56, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5aa4cc';
    ctx.beginPath();
    ctx.ellipse(244, 118, 53, 27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8ad0f0';
    ctx.beginPath();
    ctx.ellipse(234, 110, 22, 8, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Plaza de Mayo pink plaza patch + miniature Casa Rosada silhouette
    ctx.fillStyle = '#2b2130';
    ctx.beginPath();
    ctx.roundRect(78, 130, 80, 56, 10);
    ctx.fill();
    ctx.fillStyle = '#e6aaa6';
    ctx.beginPath();
    ctx.roundRect(80, 132, 76, 52, 8);
    ctx.fill();
    // Mini Casa Rosada facade above Plaza node
    ctx.fillStyle = '#d47482';
    ctx.fillRect(98, 120, 40, 14);
    ctx.fillStyle = '#2b2130';
    ctx.strokeRect(98, 120, 40, 14);
    ctx.fillStyle = '#ffd54a';
    ctx.fillRect(114, 126, 8, 8); // Central arch
    ctx.fillStyle = '#74b9e8';
    ctx.fillRect(117, 112, 2, 8); // Flagpole
    ctx.fillStyle = '#74b9e8';
    ctx.fillRect(119, 112, 7, 4); // Argentine flag
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(119, 113.5, 7, 1.2);

    // Mini Obelisco near center-left
    ctx.fillStyle = '#2b2130';
    ctx.fillRect(184, 96, 8, 28);
    ctx.fillStyle = '#f2ede4';
    ctx.fillRect(185, 97, 6, 26);
    ctx.beginPath();
    ctx.moveTo(184, 97);
    ctx.lineTo(188, 90);
    ctx.lineTo(192, 97);
    ctx.closePath();
    ctx.fillStyle = '#f2ede4';
    ctx.fill();
    ctx.strokeStyle = '#2b2130';
    ctx.lineWidth = 1;
    ctx.stroke();

    // El Monumental red-and-white oval stadium + River Plate sash
    ctx.fillStyle = '#2b2130';
    ctx.beginPath();
    ctx.ellipse(368, 158, 48, 31, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff5ea';
    ctx.beginPath();
    ctx.ellipse(368, 158, 45, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d92638';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.strokeStyle = '#2b2130';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(368, 158, 33, 19, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#539e50';
    ctx.fill();

    // Winding cobblestone road connecting the 3 Cuphead boss arenas!
    ctx.strokeStyle = '#705844';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(86, 174);
    ctx.lineTo(118, 162);
    ctx.quadraticCurveTo(182, 158, 244, 118);
    ctx.quadraticCurveTo(310, 118, 368, 158);
    ctx.stroke();

    ctx.strokeStyle = '#f0dec0';
    ctx.lineWidth = 12;
    ctx.stroke();

    ctx.strokeStyle = '#5c4636';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Lush multi-lobed jacarandá trees with shadows
    const trees = [
      [68, 98], [156, 86], [190, 192], [306, 86], [316, 194], [412, 98],
    ];
    const fillLobes = (tx: number, ty: number, rMain: number, rSide: number, color: string) => {
      ctx.fillStyle = color;
      for (const [ox, oy, r] of [[0, -11, rMain], [-7, -8, rSide], [7, -8, rSide]]) {
        ctx.beginPath();
        ctx.arc(tx + ox, ty + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    for (const [tx, ty] of trees) {
      ctx.fillStyle = 'rgba(20,14,28,0.25)';
      ctx.beginPath();
      ctx.ellipse(tx, ty + 6, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c4138';
      ctx.fillRect(tx - 2, ty - 6, 5, 12);
      fillLobes(tx, ty, 12, 7, '#2b2130');
      fillLobes(tx, ty, 10, 5.5, '#8b57bd');
      ctx.fillStyle = '#c89cf2';
      ctx.beginPath();
      ctx.arc(tx - 3, ty - 14, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(tx + 4, ty - 12, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Boss Nodes with clean pill labels
    for (const node of COOP_BOSSES) {
      const done = this.defeated.includes(node.id);
      const pulse = 1 + Math.sin(this.elapsed * 5 + node.mapX) * 0.08;
      ctx.save();
      ctx.translate(node.mapX, node.mapY);
      ctx.fillStyle = 'rgba(20,14,28,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 12, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2b2130';
      ctx.beginPath();
      ctx.arc(0, 0, 16 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = done ? '#ffd54a' : node.accent;
      ctx.beginPath();
      ctx.arc(0, 0, 13 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Inner ring shine
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 10 * pulse, -2.4, -0.8);
      ctx.stroke();

      ctx.font = 'bold 8px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#2b2130';
      ctx.fillText(done ? '★' : '!', 0, 1);

      // Clean high-contrast label plaque underneath
      ctx.font = 'bold 5.5px "Press Start 2P", monospace';
      const labelW = ctx.measureText(node.zone).width + 8;
      ctx.fillStyle = 'rgba(35, 25, 45, 0.88)';
      ctx.fillRect(-labelW / 2, 18, labelW, 11);
      ctx.strokeStyle = done ? '#ffd54a' : '#fff3d6';
      ctx.lineWidth = 1;
      ctx.strokeRect(-labelW / 2, 18, labelW, 11);
      ctx.fillStyle = done ? '#ffd54a' : '#fff8ee';
      ctx.fillText(node.zone, 0, 24);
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
    }
  }

  private renderBossArena(ctx: CanvasRenderingContext2D): void {
    // Background landmark image
    const bg = this.activeBossDef ? this.bgImages.get(this.activeBossDef.bgUrl) : null;
    ctx.fillStyle = '#23192d';
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    if (bg && bg.complete && bg.naturalWidth > 0) {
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
    }

    // Render Projectiles
    for (const s of this.shots) {
      ctx.save();
      ctx.translate(Math.floor(s.x), Math.floor(s.y));
      if (s.owner === 'p1' || s.owner === 'p2') {
        // Subtle glow trail behind player shot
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
      } else if (s.kind === 'feather') {
        const ang = Math.atan2(s.vy, s.vx);
        ctx.rotate(ang);
        ctx.fillStyle = '#d7ecfa';
        ctx.strokeStyle = '#2b2130';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 8, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#6da6cc';
        ctx.fillRect(-4, -0.5, 8, 1);
      } else if (s.kind === 'mate') {
        ctx.fillStyle = '#64ad54';
        ctx.strokeStyle = '#2b2130';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#b9f0a8';
        ctx.fillRect(-2, -3, 3, 2);
      } else if (s.kind === 'cork') {
        ctx.fillStyle = '#d49a6a';
        ctx.strokeStyle = '#2b2130';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-5, -4, 10, 8);
        ctx.strokeRect(-5, -4, 10, 8);
        ctx.fillStyle = '#f2c89c';
        ctx.fillRect(-3, -2, 4, 2);
      } else if (s.kind === 'steam') {
        ctx.fillStyle = 'rgba(255,248,238,0.92)';
        ctx.strokeStyle = '#2b2130';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#e5a454';
        ctx.strokeStyle = '#2b2130';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-4, -4, 8, 8);
        ctx.strokeRect(-4, -4, 8, 8);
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
    const rageTint = b.phase === 2 && Math.floor(this.elapsed * 10) % 2 === 0;

    if (b.id === 'palomon') {
      // Giant crowned pigeon boss!
      const wingY = Math.sin(this.elapsed * 14) * 9;
      // Tail feathers
      ctx.fillStyle = isHit ? '#fff8ee' : '#3d4c5c';
      ctx.strokeStyle = '#2b2130';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, 6);
      ctx.lineTo(40, -2);
      ctx.lineTo(42, 10);
      ctx.lineTo(36, 18);
      ctx.lineTo(20, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Feet
      ctx.strokeStyle = '#e06c64';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-6, 22);
      ctx.lineTo(-10, 30);
      ctx.moveTo(6, 22);
      ctx.lineTo(2, 30);
      ctx.stroke();
      // Plump body
      ctx.fillStyle = isHit ? '#fff8ee' : '#58697d';
      ctx.strokeStyle = '#2b2130';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 4, 28, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Chest iridescence sheen
      if (!isHit) {
        ctx.fillStyle = '#7391ab';
        ctx.beginPath();
        ctx.ellipse(-10, 8, 12, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Layered flapping wing
      ctx.fillStyle = isHit ? '#fff8ee' : '#7d92ab';
      ctx.beginPath();
      ctx.ellipse(8, -2 + wingY * 0.6, 20, 11, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!isHit) {
        ctx.strokeStyle = '#2b2130';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -1 + wingY * 0.6);
        ctx.lineTo(20, -4 + wingY * 0.6);
        ctx.moveTo(2, 3 + wingY * 0.6);
        ctx.lineTo(18, 1 + wingY * 0.6);
        ctx.stroke();
      }
      // Head + beak
      ctx.fillStyle = isHit ? '#fff8ee' : rageTint ? '#ff649b' : '#4a89a6';
      ctx.strokeStyle = '#2b2130';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-18, -10, 13.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd54a';
      ctx.beginPath();
      ctx.moveTo(-29, -12);
      ctx.lineTo(-42, -7);
      ctx.lineTo(-29, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Golden Crown + crimson jewel
      ctx.fillStyle = '#ffd54a';
      ctx.beginPath();
      ctx.moveTo(-28, -22);
      ctx.lineTo(-26, -34);
      ctx.lineTo(-19, -26);
      ctx.lineTo(-14, -35);
      ctx.lineTo(-9, -22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff4d6d';
      ctx.fillRect(-19, -25, 4, 4);
      // Fierce Eye + angry eyebrow
      ctx.fillStyle = '#fff8ee';
      ctx.fillRect(-24, -15, 7, 6);
      ctx.fillStyle = rageTint ? '#d92638' : '#2b2130';
      ctx.fillRect(-23, -14, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-23, -14, 1.5, 1.5);
      ctx.strokeStyle = '#2b2130';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-26, -18);
      ctx.lineTo(-16, -14);
      ctx.stroke();
    } else if (b.id === 'carpincho') {
      // Giant shaded capybara boss!
      ctx.fillStyle = isHit ? '#fff8ee' : rageTint ? '#d46a44' : '#9c6b43';
      ctx.strokeStyle = '#2b2130';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-34, -22, 68, 48, 18);
      ctx.fill();
      ctx.stroke();
      // Belly highlight
      if (!isHit) {
        ctx.fillStyle = '#b88356';
        ctx.beginPath();
        ctx.ellipse(-4, 10, 22, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Snout & nostrils
      ctx.fillStyle = isHit ? '#fff8ee' : '#7a5030';
      ctx.beginPath();
      ctx.roundRect(-42, -12, 22, 20, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2b2130';
      ctx.fillRect(-38, -6, 3, 4);
      // Ears
      ctx.fillStyle = '#7a5030';
      ctx.fillRect(-8, -28, 10, 8);
      ctx.strokeRect(-8, -28, 10, 8);
      // Cool sunglasses
      ctx.fillStyle = '#1b1622';
      ctx.fillRect(-30, -16, 16, 7);
      ctx.fillStyle = '#74b9e8';
      ctx.fillRect(-28, -14, 5, 2);
      // Giant mate gourd + bombilla straw resting on back
      ctx.strokeStyle = '#d9e3eb';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(16, -26);
      ctx.lineTo(26, -38);
      ctx.stroke();
      ctx.fillStyle = '#67b064';
      ctx.strokeStyle = '#2b2130';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(14, -24, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#805232';
      ctx.fillRect(6, -32, 16, 4);
    } else {
      // Termo Supremo (River Plate red-and-white thermos!)
      // Side handle
      ctx.strokeStyle = '#2b2130';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(18, -14, 12, 32, 6);
      ctx.stroke();
      ctx.strokeStyle = '#4c4259';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = isHit ? '#fff8ee' : '#eef4fa';
      ctx.strokeStyle = '#2b2130';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-22, -26, 44, 58, 8);
      ctx.fill();
      ctx.stroke();
      // Diagonal River Plate stripe
      ctx.fillStyle = '#d92638';
      ctx.beginPath();
      ctx.moveTo(-21, -8);
      ctx.lineTo(21, 14);
      ctx.lineTo(21, 24);
      ctx.lineTo(-21, 2);
      ctx.closePath();
      ctx.fill();
      // Pressure cap
      ctx.fillStyle = b.state === 'enraged' ? '#ff649b' : '#2b2130';
      ctx.fillRect(-16, -36, 32, 12);
      ctx.fillStyle = '#d92638';
      ctx.fillRect(-14, -34, 28, 3);
      // Angry eyes + brows
      ctx.fillStyle = '#fff8ee';
      ctx.fillRect(-16, -14, 10, 7);
      ctx.fillRect(2, -14, 10, 7);
      ctx.fillStyle = rageTint ? '#ff2b4a' : '#2b2130';
      ctx.fillRect(-14, -12, 5, 4);
      ctx.fillRect(4, -12, 5, 4);
      ctx.strokeStyle = '#2b2130';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-17, -16);
      ctx.lineTo(-5, -13);
      ctx.moveTo(13, -16);
      ctx.lineTo(1, -13);
      ctx.stroke();
    }

    if (b.state === 'telegraph') {
      ctx.strokeStyle = '#ffd54a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(b.w, b.h) * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
  }
}
