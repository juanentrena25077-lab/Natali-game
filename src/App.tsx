import { useEffect, useRef, useState } from 'react';
import {
  Gamepad2,
  Globe,
  Magnet,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  Shield,
  ShoppingBag,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { CoopCupheadView } from './components/CoopCupheadView';
import { CoopModal } from './components/CoopModal';
import { FinaleVideoModal } from './components/FinaleVideoModal';
import { KioscoShop } from './components/KioscoShop';
import { JoystickDirs, VirtualJoystick } from './components/VirtualJoystick';
import { WorldPlanetMap } from './components/WorldPlanetMap';
import { CoopRole } from './game/coopCore';
import { CoopNetStatus, CoopPeerSession } from './game/coopNet';
import { BuenosAiresGameEngine } from './game/engine';
import { createEmptyPowerUps } from './game/shop';
import { HudSnapshot, MAX_TIME, START_LIVES, VictorySnapshot, WORLD_LEVELS } from './game/types';

function PixelHeartIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 14" className={className} aria-hidden="true">
      <path
        d="M2 1h4v1h1v1h2V2h1V1h4v1h1v4h-1v2h-1v1h-1v1h-1v1h-1v1H7v-1H6v-1H5V9H4V8H3V6H2V2h0z"
        fill="#2b2130"
      />
      <path d="M3 2h3v1h1v1h2V3h1V2h3v4h-1v2h-1v1h-1v1H9v1H7v-1H6V9H5V8H4V6H3V2z" fill="#ff5a96" />
      <rect x="4" y="3" width="2" height="2" fill="#ffd0e3" />
    </svg>
  );
}

function PixelStarIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <path
        d="M7 1h2v3h1v1h5v2h-2v2h-1v1h1v5h-3v-1H9v-1H7v1H6v1H3v-5h1V9H3V7H1V5h5V4h1V1z"
        fill="#2b2130"
      />
      <path
        d="M7 2h2v3h5v2h-2v2h1v4h-3v-1H8v-1H6v1H4v-4h1V7H3V5h4V2z"
        fill="#ffd54a"
      />
      <rect x="6" y="5" width="2" height="3" fill="#fff5b8" />
    </svg>
  );
}

function TitleEmblem() {
  return (
    <svg
      viewBox="0 0 540 132"
      className="w-[min(92vw,540px)] h-auto drop-shadow-[0_6px_0_rgba(43,33,48,0.85)]"
      role="img"
      aria-label="Aventuras en Buenos Aires - Para Natalia"
    >
      {/* Decorative tiny pixel hearts flanking emblem */}
      <g transform="translate(28, 30)">
        <rect x="4" y="0" width="8" height="4" fill="#ff649b" stroke="#2b2130" strokeWidth="2" />
        <rect x="16" y="0" width="8" height="4" fill="#ff649b" stroke="#2b2130" strokeWidth="2" />
        <rect x="2" y="4" width="24" height="10" fill="#ff649b" stroke="#2b2130" strokeWidth="2" />
        <rect x="6" y="14" width="16" height="6" fill="#ff649b" stroke="#2b2130" strokeWidth="2" />
        <rect x="10" y="20" width="8" height="4" fill="#ff649b" stroke="#2b2130" strokeWidth="2" />
        <rect x="5" y="4" width="4" height="4" fill="#ffd6e6" />
      </g>
      <g transform="translate(484, 30)">
        <rect x="4" y="0" width="8" height="4" fill="#ff649b" stroke="#2b2130" strokeWidth="2" />
        <rect x="16" y="0" width="8" height="4" fill="#ff649b" stroke="#2b2130" strokeWidth="2" />
        <rect x="2" y="4" width="24" height="10" fill="#ff649b" stroke="#2b2130" strokeWidth="2" />
        <rect x="6" y="14" width="16" height="6" fill="#ff649b" stroke="#2b2130" strokeWidth="2" />
        <rect x="10" y="20" width="8" height="4" fill="#ff649b" stroke="#2b2130" strokeWidth="2" />
        <rect x="5" y="4" width="4" height="4" fill="#ffd6e6" />
      </g>

      {/* Main Retro Title */}
      <text
        x="270"
        y="40"
        textAnchor="middle"
        fill="#fff8e8"
        stroke="#2b2130"
        strokeWidth="8"
        paintOrder="stroke fill"
        fontFamily="'Press Start 2P', monospace"
        fontSize="24"
        letterSpacing="1"
      >
        AVENTURAS EN
      </text>
      <text
        x="270"
        y="78"
        textAnchor="middle"
        fill="#ffd54a"
        stroke="#2b2130"
        strokeWidth="9"
        paintOrder="stroke fill"
        fontFamily="'Press Start 2P', monospace"
        fontSize="28"
        letterSpacing="1"
      >
        BUENOS AIRES
      </text>

      {/* Ribbon bar for dedication */}
      <rect x="122" y="94" width="296" height="28" fill="#ff649b" stroke="#2b2130" strokeWidth="4" />
      <rect x="126" y="98" width="288" height="4" fill="#ffa8c9" />
      <text
        x="270"
        y="114"
        textAnchor="middle"
        fill="#fff8ee"
        stroke="#2b2130"
        strokeWidth="3"
        paintOrder="stroke fill"
        fontFamily="'Press Start 2P', monospace"
        fontSize="12"
        letterSpacing="1"
      >
        PARA NATALIA ♥
      </text>
    </svg>
  );
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  score: 0,
  bestScore: 0,
  lives: START_LIVES,
  stars: 0,
  heartsCollected: 0,
  alfajores: 0,
  timeLeft: MAX_TIME,
  muted: false,
  progress: 0,
  combo: 0,
  isTouchHint: false,
  playerSkin: 'hero',
  levelId: 1,
  levelCode: '1-1',
  levelName: 'PLAZA DE MAYO',
  powerUps: createEmptyPowerUps(),
  shopReturnPhase: 'worldmap',
  abilityCharge: 0,
  abilityActive: false,
  abilityTimeLeft: 0,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BuenosAiresGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [endSnap, setEndSnap] = useState<VictorySnapshot | null>(null);
  const [selectedLevelId, setSelectedLevelId] = useState<number>(1);
  const [touchMode, setTouchMode] = useState<'auto' | 'on' | 'off'>(() => {
    try {
      const saved = localStorage.getItem('buenos_aires_touch_mode_v1');
      if (saved === 'on' || saved === 'off' || saved === 'auto') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'auto';
  });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showFinaleVideo, setShowFinaleVideo] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [activeJump, setActiveJump] = useState(false);
  const jumpPointers = useRef<Set<number>>(new Set());

  const [coopView, setCoopView] = useState<'closed' | 'lobby' | 'playing'>('closed');
  const [coopRole, setCoopRole] = useState<CoopRole>('solo');
  const [coopStatus, setCoopStatus] = useState<CoopNetStatus>('idle');
  const [coopCode, setCoopCode] = useState('');
  const [coopError, setCoopError] = useState<string | null>(null);
  const coopSessionRef = useRef<CoopPeerSession | null>(null);

  useEffect(() => {
    const syncFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    syncFs();
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('buenos_aires_touch_mode_v1', touchMode);
    } catch {
      // Ignore storage errors
    }
  }, [touchMode]);

  useEffect(() => {
    if (hud.phase === 'victory' && hud.levelId === WORLD_LEVELS.length) {
      setShowFinaleVideo(true);
    } else if (hud.phase !== 'victory') {
      setShowFinaleVideo(false);
    }
    if (hud.phase !== 'paused') {
      setConfirmReset(false);
    }
  }, [hud.phase, hud.levelId]);

  useEffect(() => {
    engineRef.current?.setSuspended(coopView === 'playing');
  }, [coopView]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = new BuenosAiresGameEngine(
      canvas,
      (next) => setHud(next),
      (snap) => setEndSnap(snap),
      autostart,
    );
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleStart = () => {
    engineRef.current?.startNewGame();
  };

  const handleOpenWorldMap = (e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.currentTarget.blur();
    const currentId = engineRef.current?.getActiveLevelId() ?? hud.levelId;
    setSelectedLevelId(currentId);
    engineRef.current?.openWorldMap();
  };

  const handleTogglePause = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    engineRef.current?.togglePause();
  };

  const handleToggleMute = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    engineRef.current?.toggleMute();
  };

  const cleanupCoopSession = () => {
    coopSessionRef.current?.destroy();
    coopSessionRef.current = null;
  };

  const prepareCoopSession = (role: CoopRole) => {
    cleanupCoopSession();
    const session = new CoopPeerSession();
    session.role = role;
    coopSessionRef.current = session;
    setCoopRole(role);
    setCoopError(null);
    session.onStatus((status, detail) => {
      setCoopStatus(status);
      if (status === 'error') {
        setCoopError(detail ?? 'Error de conexión.');
      } else if (status === 'connected') {
        setCoopError(null);
        setCoopView('playing');
      }
    });
    return session;
  };

  const handleOpenCoop = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    cleanupCoopSession();
    setCoopStatus('idle');
    setCoopCode('');
    setCoopError(null);
    setCoopView('lobby');
  };

  const handleCloseCoop = () => {
    cleanupCoopSession();
    setCoopStatus('idle');
    setCoopCode('');
    setCoopError(null);
    setCoopView('closed');
  };

  const handleCoopCreateRoom = async () => {
    const session = prepareCoopSession('host');
    const code = await session.createRoom();
    if (code) setCoopCode(code);
  };

  const handleCoopJoinRoom = async (rawCode: string) => {
    const session = prepareCoopSession('guest');
    setCoopCode(rawCode);
    await session.joinRoom(rawCode);
  };

  const handleCoopPlaySolo = () => {
    prepareCoopSession('solo');
    setCoopCode('');
    setCoopStatus('idle');
    setCoopView('playing');
  };

  useEffect(() => {
    return () => {
      coopSessionRef.current?.destroy();
      coopSessionRef.current = null;
    };
  }, []);

  const handleRestart = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    engineRef.current?.startNewGame();
  };

  const handleToggleFullscreen = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    try {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      const root = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };
      const orient = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
        unlock?: () => void;
      };
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        if (orient?.unlock) orient.unlock();
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } else {
        if (root.requestFullscreen) {
          await root.requestFullscreen({ navigationUI: 'hide' });
        } else if (root.webkitRequestFullscreen) {
          await root.webkitRequestFullscreen();
        }
        // Best-effort landscape lock on mobile browsers for true edge-to-edge widescreen play
        try {
          if (orient?.lock) await orient.lock('landscape');
        } catch {
          // Ignored on desktop or iOS Safari
        }
      }
    } catch {
      // Ignore fullscreen denial inside sandboxed iframes or unsupported mobile browsers
    }
  };

  const handleJoystickChange = (dirs: JoystickDirs) => {
    engineRef.current?.setTouchInput('left', dirs.left);
    engineRef.current?.setTouchInput('right', dirs.right);
    engineRef.current?.setTouchInput('down', dirs.down);
  };

  const handleJumpPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic events
    }
    jumpPointers.current.add(e.pointerId);
    engineRef.current?.setTouchInput('jump', true);
    setActiveJump(true);
  };

  const handleJumpPointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!jumpPointers.current.has(e.pointerId)) return;
    e.preventDefault();
    jumpPointers.current.delete(e.pointerId);
    const held = jumpPointers.current.size > 0;
    engineRef.current?.setTouchInput('jump', held);
    setActiveJump(held);
  };

  const handleToggleTouchControls = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    setTouchMode((prev) => (prev === 'on' ? 'off' : 'on'));
    jumpPointers.current.clear();
    engineRef.current?.setTouchInput('left', false);
    engineRef.current?.setTouchInput('right', false);
    engineRef.current?.setTouchInput('down', false);
    engineRef.current?.setTouchInput('jump', false);
    setActiveJump(false);
  };

  const isPlaying = hud.phase === 'playing';
  const touchForceAttr = touchMode === 'on' ? 'true' : touchMode === 'off' ? 'false' : 'auto';

  useEffect(() => {
    if (!isPlaying) {
      jumpPointers.current.clear();
      setActiveJump(false);
    }
  }, [isPlaying]);

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden flex items-center justify-center ba-backdrop">
      {/* Isolated Pixel-Art Canvas Viewport (edge-to-edge on landscape/fullscreen) */}
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className="pixel-canvas game-canvas-fit block"
        aria-label="Aventuras en Buenos Aires"
      />

      {/* Pointer-events-none HUD Overlay Wrapper */}
      <div className="fixed inset-0 pointer-events-none flex flex-col justify-between hud-safe-top">
        {/* === TOP HUD BAR (Only during Playing / Paused / End modals) === */}
        {hud.phase !== 'title' && hud.phase !== 'worldmap' && hud.phase !== 'shop' && (
          <header className="w-full flex items-start justify-between gap-2 text-[#fff8ee] pointer-events-none">
            {/* Left cluster: Active Character Name | Score | Hearts + Ability Bar */}
            <div className="flex flex-col gap-1 min-w-[92px]">
              <div
                data-testid="hud-player-name"
                className="text-[10px] sm:text-sm leading-tight pixel-text-shadow tracking-wider"
              >
                {hud.playerSkin === 'hero' ? 'JUAN' : 'NATALIA'}
              </div>
              <div
                className="text-xs sm:text-base leading-tight tabular-nums pixel-text-shadow"
                data-testid="hud-score"
              >
                {String(hud.score).padStart(5, '0')}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5" data-testid="hud-lives">
                <PixelHeartIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                <span className="text-[10px] sm:text-sm tabular-nums pixel-text-shadow-sm">
                  x{hud.lives}
                </span>
                {(hud.powerUps.shield ||
                  hud.powerUps.speed ||
                  hud.powerUps.magnet ||
                  hud.powerUps.doubleJump) && (
                  <div className="flex items-center gap-1 ml-1" data-testid="hud-powerups">
                    {hud.powerUps.shield && (
                      <span
                        title="Escudo Celeste"
                        className="w-4 h-4 bg-[#74b9e8] border border-[#2b2130] flex items-center justify-center"
                      >
                        <Shield className="w-2.5 h-2.5 text-[#fff8ee]" />
                      </span>
                    )}
                    {hud.powerUps.speed && (
                      <span
                        title="Mate Turbo"
                        className="w-4 h-4 bg-[#67b064] border border-[#2b2130] flex items-center justify-center"
                      >
                        <Zap className="w-2.5 h-2.5 text-[#ffd54a] fill-[#ffd54a]" />
                      </span>
                    )}
                    {hud.powerUps.magnet && (
                      <span
                        title="Imán Porteño"
                        className="w-4 h-4 bg-[#ffd54a] border border-[#2b2130] flex items-center justify-center"
                      >
                        <Magnet className="w-2.5 h-2.5 text-[#2b2130]" />
                      </span>
                    )}
                    {hud.powerUps.doubleJump && (
                      <span
                        title="Doble Salto"
                        className="w-4 h-4 bg-[#c38ef5] border border-[#2b2130] flex items-center justify-center"
                      >
                        <Sparkles className="w-2.5 h-2.5 text-[#fff8ee]" />
                      </span>
                    )}
                  </div>
                )}
              </div>
              {/* Consumable-charged Special Ability Meter */}
              <div
                data-testid="hud-ability-bar"
                className="flex items-center gap-1.5 mt-0.5 pointer-events-auto"
              >
                <div className="w-20 sm:w-28 h-2.5 bg-[#2b2130]/85 border-[2px] border-[#fff3d6]/75 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      hud.abilityActive
                        ? 'bg-[#74b9e8]'
                        : hud.abilityCharge >= 100
                          ? hud.playerSkin === 'sheet'
                            ? 'bg-[#ff649b] animate-pulse'
                            : 'bg-[#ffd54a] animate-pulse'
                          : hud.playerSkin === 'sheet'
                            ? 'bg-[#e8709e]'
                            : 'bg-[#e0b84c]'
                    }`}
                    style={{
                      width: `${hud.abilityActive ? Math.round((hud.abilityTimeLeft / 5.5) * 100) : Math.round(hud.abilityCharge)}%`,
                    }}
                  />
                </div>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="ability-btn"
                  disabled={!hud.abilityActive && hud.abilityCharge < 100}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    engineRef.current?.activateSpecialAbility();
                  }}
                  className={`pixel-btn px-2 py-1 text-[7px] sm:text-[8px] leading-none flex items-center gap-1 whitespace-nowrap ${
                    hud.abilityCharge >= 100
                      ? hud.playerSkin === 'sheet'
                        ? 'bg-[#ff649b] hover:bg-[#ff79aa] text-[#fff8ee] cursor-pointer animate-pulse'
                        : 'bg-[#ffd54a] hover:bg-[#ffe06b] text-[#2b2130] cursor-pointer animate-pulse'
                      : hud.abilityActive
                        ? 'bg-[#4298c9] text-[#fff8ee] cursor-default'
                        : 'bg-[#2b2130]/90 text-[#fff3d6]/90 cursor-not-allowed'
                  }`}
                  aria-label="Activar habilidad especial"
                  title="Comé mates o alfajores para cargar (tecla E)"
                >
                  <Zap className="w-2.5 h-2.5" />
                  <span>
                    {hud.abilityActive
                      ? `${Math.ceil(hud.abilityTimeLeft)}s`
                      : hud.abilityCharge >= 100
                        ? 'PODER (E)'
                        : `${Math.round(hud.abilityCharge)}%`}
                  </span>
                </button>
              </div>
            </div>

            {/* Center cluster: MUNDO X-X | BUENOS AIRES - PARA NATALIA ♥ */}
            <div className="hidden sm:flex flex-col items-center text-center gap-1 pt-0.5">
              <div className="text-xs sm:text-sm pixel-text-shadow tracking-wider">
                MUNDO {hud.levelCode}
              </div>
              <div className="text-[9px] sm:text-[10px] text-[#ffe9ee] pixel-text-shadow-sm tracking-wide">
                {hud.levelName} · {hud.playerSkin === 'hero' ? 'PARA NATALIA ♥' : 'PARA JUAN ♥'}
              </div>
              {/* Subtle world progress rail */}
              <div className="w-36 h-1.5 bg-[#2b2130]/75 border border-[#fff3d6]/60 mt-0.5 overflow-hidden">
                <div
                  className="h-full bg-[#ff649b] transition-transform duration-150 origin-left"
                  style={{ transform: `scaleX(${Math.max(0.03, hud.progress)})` }}
                />
              </div>
            </div>

            {/* Right cluster: Stars | Time | Utility Icon Buttons */}
            <div className="flex items-start gap-2 sm:gap-4">
              <div className="flex items-center gap-1 pt-0.5" data-testid="hud-stars">
                <PixelStarIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                <span className="text-[10px] sm:text-sm tabular-nums pixel-text-shadow-sm">
                  x{hud.stars}
                </span>
              </div>

              <div className="flex flex-col items-end gap-0.5">
                <span className="text-[8px] sm:text-xs pixel-text-shadow-sm">TIEMPO</span>
                <span
                  className={`text-xs sm:text-base tabular-nums pixel-text-shadow ${
                    hud.timeLeft <= 30 ? 'text-[#ff7894]' : 'text-[#fff8ee]'
                  }`}
                  data-testid="hud-time"
                >
                  {hud.timeLeft}
                </span>
              </div>

              {/* Compact Utility Controls */}
              <div className="flex items-center gap-1 pointer-events-auto">
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="fullscreen-btn"
                  onClick={handleToggleFullscreen}
                  aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
                  title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
                  className="pixel-btn w-8 h-8 sm:w-9 sm:h-9 bg-[#43334c] hover:bg-[#574363] text-[#fff6e6] flex items-center justify-center cursor-pointer"
                >
                  {isFullscreen ? (
                    <Minimize className="w-4 h-4" />
                  ) : (
                    <Maximize className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={handleToggleTouchControls}
                  aria-label="Mostrar u ocultar controles táctiles"
                  className={`pixel-btn w-8 h-8 sm:w-9 sm:h-9 ${
                    touchMode === 'on'
                      ? 'bg-[#ff649b] hover:bg-[#ff79aa]'
                      : 'bg-[#43334c] hover:bg-[#574363]'
                  } text-[#fff6e6] flex items-center justify-center cursor-pointer`}
                >
                  <Gamepad2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={handleToggleMute}
                  aria-label={hud.muted ? 'Activar sonido' : 'Silenciar'}
                  className="pixel-btn w-8 h-8 sm:w-9 sm:h-9 bg-[#43334c] hover:bg-[#574363] text-[#fff6e6] flex items-center justify-center cursor-pointer"
                >
                  {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={handleTogglePause}
                  aria-label={hud.phase === 'paused' ? 'Reanudar' : 'Pausar'}
                  className="pixel-btn w-8 h-8 sm:w-9 sm:h-9 bg-[#43334c] hover:bg-[#574363] text-[#fff6e6] flex items-center justify-center cursor-pointer"
                >
                  {hud.phase === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </header>
        )}

        {/* === TITLE SCREEN (Calm upper lavender sky negative space!) === */}
        {hud.phase === 'title' && (
          <div className="fixed inset-0 flex flex-col items-center justify-between py-4 sm:py-6 px-4 pointer-events-none">
            <div className="flex flex-col items-center gap-3 mt-1 sm:mt-2">
              <TitleEmblem />

              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 pointer-events-auto">
                <button
                  type="button"
                  data-start="true"
                  onClick={handleStart}
                  className="pixel-btn bg-[#ff649b] hover:bg-[#ff79aa] text-[#fff8ee] px-6 sm:px-8 py-3 text-xs sm:text-base tracking-wider cursor-pointer"
                >
                  JUGAR
                </button>
                <button
                  type="button"
                  data-open-planet="true"
                  onClick={handleOpenWorldMap}
                  className="pixel-btn bg-[#4298c9] hover:bg-[#55addd] text-[#fff8ee] px-3.5 sm:px-4 py-3 text-xs sm:text-sm cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Globe className="w-4 h-4" />
                  <span>PLANETA</span>
                </button>
                <button
                  type="button"
                  data-testid="open-coop-btn"
                  onClick={handleOpenCoop}
                  className="pixel-btn bg-[#9b4dca] hover:bg-[#b062df] text-[#fff8ee] px-3.5 sm:px-4 py-3 text-xs sm:text-sm cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Users className="w-4 h-4" />
                  <span>CO-OP ONLINE</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    engineRef.current?.togglePlayerSkin();
                  }}
                  aria-label="Cambiar personaje"
                  className="pixel-btn bg-[#529468] hover:bg-[#64ab7b] text-[#fff8ee] px-3.5 py-3 text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                >
                  {hud.playerSkin === 'hero' ? 'JUAN' : 'NATALIA'}
                </button>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={hud.muted ? 'Activar sonido' : 'Silenciar'}
                  className="pixel-btn bg-[#43334c] hover:bg-[#574363] text-[#fff6e6] px-3.5 py-3 text-xs sm:text-sm cursor-pointer flex items-center gap-2"
                >
                  {hud.muted ? (
                    <>
                      <VolumeX className="w-4 h-4" />
                      <span>MUTE</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4" />
                      <span>SFX</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  data-testid="title-fullscreen-btn"
                  onClick={handleToggleFullscreen}
                  aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
                  title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
                  className="pixel-btn bg-[#43334c] hover:bg-[#574363] text-[#fff6e6] px-3.5 py-3 text-xs sm:text-sm cursor-pointer flex items-center justify-center"
                >
                  {isFullscreen ? (
                    <Minimize className="w-4 h-4" />
                  ) : (
                    <Maximize className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Flat borderless bottom control hint line */}
            <p className="text-[9px] sm:text-[10px] text-[#fff6e6] pixel-text-shadow-sm text-center tracking-wide">
              ←→ Mover · ↓/S Agacharse/Bajar · Espacio/↑ Saltar · E Poder · Esc Pausa
            </p>
          </div>
        )}

        {/* === ERGONOMIC MOBILE CONTROLLER (Portrait, Landscape Phones & Touch Tablets) === */}
        {isPlaying && (
          <div
            data-force={touchForceAttr}
            data-testid="mobile-controls"
            className="touch-controls-shell w-full items-end justify-between pointer-events-none pt-1"
          >
            {/* Left thumb: Smooth analog-style Virtual Joystick (Izquierda, Derecha, Abajo) */}
            <VirtualJoystick
              onChange={handleJoystickChange}
              resetSignal={`${isPlaying}-${touchMode}`}
            />

            {/* Right thumb: Big responsive Jump action button */}
            <button
              type="button"
              data-active={activeJump}
              aria-label="Saltar"
              onPointerDown={handleJumpPointerDown}
              onPointerUp={handleJumpPointerEnd}
              onPointerCancel={handleJumpPointerEnd}
              onContextMenu={(e) => e.preventDefault()}
              className="touch-btn touch-btn-jump pointer-events-auto flex flex-col items-center justify-center gap-1 text-[#fff8ee]"
            >
              <svg viewBox="0 0 12 10" className="w-4 h-3.5 pointer-events-none" aria-hidden="true">
                <path d="M6 1L1 8h10L6 1z" fill="currentColor" />
              </svg>
              <span className="text-[8px] tracking-wider leading-none pointer-events-none">SALTAR</span>
            </button>
          </div>
        )}
      </div>

      {/* === 3D PLANET LEVEL SELECTOR === */}
      {hud.phase === 'worldmap' && (
        <WorldPlanetMap
          unlockedUpTo={engineRef.current?.getUnlockedUpTo() ?? 3}
          selectedLevelId={selectedLevelId}
          onSelectLevel={(lv) => setSelectedLevelId(lv.id)}
          onPlayLevel={(lv) => {
            setSelectedLevelId(lv.id);
            engineRef.current?.startLevel(lv.id);
          }}
          onOpenShop={() => engineRef.current?.openShop('worldmap')}
          onBack={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* === KIOSCO PORTEÑO POWER-UP SHOP === */}
      {hud.phase === 'shop' && (
        <KioscoShop
          stars={hud.stars}
          lives={hud.lives}
          powerUps={hud.powerUps}
          currentLevelId={hud.levelId}
          returnPhase={hud.shopReturnPhase}
          onBuy={(id) => engineRef.current?.buyShopItem(id)}
          onContinue={() => engineRef.current?.continueFromShop()}
          onBack={() => engineRef.current?.closeShop()}
        />
      )}

      {/* === PAUSE MODAL === */}
      {hud.phase === 'paused' && (
        <div className="fixed inset-0 flex items-center justify-center p-4 bg-[#1c1324]/55 pointer-events-auto z-20">
          <div className="pixel-panel p-6 sm:p-8 flex flex-col items-center gap-5 max-w-sm w-full text-center">
            <h2 className="text-lg sm:text-xl text-[#ffd54a] pixel-text-shadow-sm">PAUSA</h2>
            <div className="flex flex-col gap-3 w-full">
              <button
                type="button"
                onClick={handleTogglePause}
                className="pixel-btn bg-[#ff649b] hover:bg-[#ff79aa] text-[#fff8ee] py-3 text-xs sm:text-sm cursor-pointer"
              >
                CONTINUAR
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="pixel-btn bg-[#529468] hover:bg-[#64ab7b] text-[#fff8ee] py-3 text-xs sm:text-sm cursor-pointer flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>REINICIAR</span>
              </button>
              <button
                type="button"
                onClick={handleOpenWorldMap}
                className="pixel-btn bg-[#4298c9] hover:bg-[#55addd] text-[#fff8ee] py-3 text-xs sm:text-sm cursor-pointer flex items-center justify-center gap-2"
              >
                <Globe className="w-4 h-4" />
                <span>MAPA</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="pixel-btn bg-[#4c4259] hover:bg-[#605470] text-[#fff8ee] py-3 text-xs sm:text-sm cursor-pointer"
              >
                INICIO
              </button>
              <button
                type="button"
                data-testid="reset-save-btn"
                onClick={() => {
                  if (!confirmReset) {
                    setConfirmReset(true);
                    return;
                  }
                  setConfirmReset(false);
                  engineRef.current?.resetSavedProgress();
                }}
                className={`pixel-btn py-2 text-[9px] sm:text-[10px] cursor-pointer ${
                  confirmReset
                    ? 'bg-[#c9384a] hover:bg-[#de495c] text-[#fff8ee]'
                    : 'bg-[#2b2130]/90 hover:bg-[#3f3147] text-[#cbbad6]'
                }`}
              >
                {confirmReset ? '¿BORRAR TODO? TOCÁ DE NUEVO' : 'BORRAR PARTIDA'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === FINAL LEVEL LOVE-LETTER VIDEO === */}
      {hud.phase === 'victory' && hud.levelId === WORLD_LEVELS.length && showFinaleVideo && (
        <FinaleVideoModal onContinue={() => setShowFinaleVideo(false)} />
      )}

      {/* === VICTORY MODAL === */}
      {hud.phase === 'victory' && !showFinaleVideo && (
        <div className="fixed inset-0 flex items-center justify-center p-4 bg-[#1c1324]/55 pointer-events-auto z-20">
          <div className="pixel-panel p-6 sm:p-8 flex flex-col items-center gap-4 max-w-md w-full text-center">
            <div className="flex items-center gap-2">
              <PixelHeartIcon className="w-7 h-7" />
              <PixelHeartIcon className="w-8 h-8" />
              <PixelHeartIcon className="w-7 h-7" />
            </div>
            <h2 className="text-sm sm:text-base text-[#ff91b8] leading-relaxed pixel-text-shadow-sm">
              {hud.playerSkin === 'sheet' ? '¡LLEGASTE CON JUAN!' : '¡LLEGASTE CON NATALIA!'}
            </h2>
            <p className="text-base sm:text-lg text-[#ffd54a] pixel-text-shadow-sm">
              Te amo ♥
            </p>
            <div className="grid grid-cols-3 gap-2 w-full my-2 text-center">
              <div className="bg-[#23192d]/80 border-2 border-[#fff3d6]/40 p-2.5">
                <div className="text-[8px] text-[#cbbad6]">PUNTOS</div>
                <div className="text-xs sm:text-sm text-[#fff8ee] tabular-nums mt-1">
                  {endSnap?.score ?? hud.score}
                </div>
              </div>
              <div className="bg-[#23192d]/80 border-2 border-[#fff3d6]/40 p-2.5">
                <div className="text-[8px] text-[#cbbad6]">ESTRELLAS</div>
                <div className="text-xs sm:text-sm text-[#ffd54a] tabular-nums mt-1">
                  {endSnap?.stars ?? hud.stars}
                </div>
              </div>
              <div className="bg-[#23192d]/80 border-2 border-[#fff3d6]/40 p-2.5">
                <div className="text-[8px] text-[#cbbad6]">TIEMPO</div>
                <div className="text-xs sm:text-sm text-[#74b9e8] tabular-nums mt-1">
                  {endSnap?.timeUsed ?? 0}s
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 w-full">
              <button
                type="button"
                data-open-shop="true"
                onClick={() => engineRef.current?.openShop('victory')}
                className="pixel-btn flex-1 bg-[#d98a1c] hover:bg-[#eea030] text-[#fff8ee] py-3 text-xs tracking-wider cursor-pointer flex items-center justify-center gap-1.5"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>TIENDA</span>
              </button>
              <button
                type="button"
                onClick={handleOpenWorldMap}
                className="pixel-btn flex-1 bg-[#4298c9] hover:bg-[#55addd] text-[#fff8ee] py-3 text-xs tracking-wider cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Globe className="w-4 h-4" />
                <span>MAPA</span>
              </button>
              {WORLD_LEVELS.some((l) => l.id === hud.levelId + 1) ? (
                <button
                  type="button"
                  data-start="true"
                  onClick={() => engineRef.current?.startNextLevel()}
                  className="pixel-btn w-full bg-[#ff649b] hover:bg-[#ff79aa] text-[#fff8ee] py-3.5 text-xs sm:text-sm tracking-wider cursor-pointer"
                >
                  SIGUIENTE NIVEL
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setShowFinaleVideo(true)}
                    className="pixel-btn w-full bg-[#4298c9] hover:bg-[#55addd] text-[#fff8ee] py-3 text-xs sm:text-sm tracking-wider cursor-pointer"
                  >
                    VER VIDEO FINAL ♥
                  </button>
                  <button
                    type="button"
                    data-start="true"
                    onClick={handleStart}
                    className="pixel-btn w-full bg-[#ff649b] hover:bg-[#ff79aa] text-[#fff8ee] py-3.5 text-xs sm:text-sm tracking-wider cursor-pointer"
                  >
                    JUGAR DE NUEVO
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* === GAME OVER MODAL === */}
      {hud.phase === 'gameover' && (
        <div className="fixed inset-0 flex items-center justify-center p-4 bg-[#1c1324]/65 pointer-events-auto z-20">
          <div className="pixel-panel p-6 sm:p-8 flex flex-col items-center gap-4 max-w-md w-full text-center">
            <PixelHeartIcon className="w-8 h-8 opacity-65" />
            <h2 className="text-sm sm:text-base text-[#ff91b8] leading-relaxed pixel-text-shadow-sm">
              ¡Inténtalo de nuevo, mi amor!
            </h2>
            <div className="grid grid-cols-3 gap-2 w-full my-1 text-center">
              <div className="bg-[#23192d]/80 border-2 border-[#fff3d6]/40 p-2.5">
                <div className="text-[8px] text-[#cbbad6]">PUNTOS</div>
                <div className="text-xs sm:text-sm text-[#fff8ee] tabular-nums mt-1">
                  {endSnap?.score ?? hud.score}
                </div>
              </div>
              <div className="bg-[#23192d]/80 border-2 border-[#fff3d6]/40 p-2.5">
                <div className="text-[8px] text-[#cbbad6]">MEJOR</div>
                <div className="text-xs sm:text-sm text-[#ffd54a] tabular-nums mt-1">
                  {endSnap?.bestScore ?? hud.bestScore}
                </div>
              </div>
              <div className="bg-[#23192d]/80 border-2 border-[#fff3d6]/40 p-2.5">
                <div className="text-[8px] text-[#cbbad6]">AVANCE</div>
                <div className="text-xs sm:text-sm text-[#74b9e8] tabular-nums mt-1">
                  {Math.round((endSnap?.progress ?? hud.progress) * 100)}%
                </div>
              </div>
            </div>
            <button
              type="button"
              data-start="true"
              onClick={handleStart}
              className="pixel-btn w-full bg-[#ff649b] hover:bg-[#ff79aa] text-[#fff8ee] py-3.5 text-xs sm:text-sm tracking-wider cursor-pointer"
            >
              REINTENTAR
            </button>
          </div>
        </div>
      )}

      {/* === CO-OP ONLINE LOBBY === */}
      {coopView === 'lobby' && (
        <CoopModal
          status={coopStatus}
          roomCode={coopCode}
          errorMsg={coopError}
          onCreateRoom={handleCoopCreateRoom}
          onJoinRoom={handleCoopJoinRoom}
          onPlaySolo={handleCoopPlaySolo}
          onClose={handleCloseCoop}
        />
      )}

      {/* === CO-OP CUPHEAD-STYLE MAP & BOSSES === */}
      {coopView === 'playing' && coopSessionRef.current && (
        <CoopCupheadView
          session={coopSessionRef.current}
          role={coopRole}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          onExit={handleCloseCoop}
        />
      )}
    </div>
  );
}
