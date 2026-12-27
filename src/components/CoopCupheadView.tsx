import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Crosshair,
  Heart,
  Maximize,
  Minimize,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CoopRole } from '../game/coopCore';
import { CoopCupheadEngine, CoopHudSnapshot } from '../game/coopEngine';
import { CoopPeerSession } from '../game/coopNet';
import { JoystickDirs, VirtualJoystick } from './VirtualJoystick';

interface CoopCupheadViewProps {
  session: CoopPeerSession;
  role: CoopRole;
  isFullscreen: boolean;
  onToggleFullscreen: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onExit: () => void;
}

const INITIAL_HUD: CoopHudSnapshot = {
  scene: 'map',
  role: 'solo',
  nearbyBoss: null,
  activeBoss: null,
  bossHp: 0,
  bossMaxHp: 100,
  bossPhase: 1,
  p1Hp: 3,
  p2Hp: 3,
  p1Alive: true,
  p2Alive: true,
  fightStatus: 'fight',
  defeated: [],
  muted: false,
  peerConnected: false,
  roomCode: '',
  disconnectMsg: null,
};

export function CoopCupheadView({
  session,
  role,
  isFullscreen,
  onToggleFullscreen,
  onExit,
}: CoopCupheadViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CoopCupheadEngine | null>(null);
  const [hud, setHud] = useState<CoopHudSnapshot>({ ...INITIAL_HUD, role });
  const [attackHeld, setAttackHeld] = useState(false);
  const [jumpHeld, setJumpHeld] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new CoopCupheadEngine(canvas, session, role, (snap) => setHud(snap));
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [session, role]);

  const handleJoystick = (dirs: JoystickDirs) => {
    // On the overworld map, allow walking upward too when stick isn't pulling down
    engineRef.current?.setTouchDirs(dirs);
  };

  const bossPct = hud.bossMaxHp > 0 ? Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100)) : 0;

  return (
    <div
      data-testid="coop-cuphead-view"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#181022] overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        className="pixel-canvas game-canvas-fit block"
        aria-label="Modo Co-op Cuphead Buenos Aires"
      />

      {/* Top HUD */}
      <div className="fixed inset-0 pointer-events-none flex flex-col justify-between hud-safe-top">
        <header className="w-full flex items-start justify-between gap-2 text-[#fff8ee]">
          {/* Left: Players HP & Role */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 text-[9px] sm:text-[10px] pixel-text-shadow-sm">
              <span className="text-[#ffd54a]">J1</span>
              <div className="flex items-center gap-0.5">
                {[0, 1, 2].map((i) => (
                  <Heart
                    key={`p1-${i}`}
                    className={`w-3.5 h-3.5 ${
                      i < hud.p1Hp
                        ? 'fill-[#ffd54a] text-[#2b2130]'
                        : 'fill-[#2b2130]/60 text-[#6e5d7a]'
                    }`}
                  />
                ))}
              </div>
              {hud.role !== 'solo' && (
                <>
                  <span className="text-[#ff80b0] ml-1.5">J2</span>
                  <div className="flex items-center gap-0.5">
                    {[0, 1, 2].map((i) => (
                      <Heart
                        key={`p2-${i}`}
                        className={`w-3.5 h-3.5 ${
                          i < hud.p2Hp
                            ? 'fill-[#ff649b] text-[#2b2130]'
                            : 'fill-[#2b2130]/60 text-[#6e5d7a]'
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
            {hud.roomCode && (
              <div className="text-[8px] text-[#cbbad6] pixel-text-shadow-sm">
                SALA: <span className="text-[#ffd54a]">{hud.roomCode}</span>
              </div>
            )}
          </div>

          {/* Center label */}
          <div className="hidden sm:flex flex-col items-center text-center">
            <span className="text-[10px] sm:text-xs text-[#ffd54a] pixel-text-shadow">
              {hud.scene === 'map'
                ? 'MAPA DE JEFES · BUENOS AIRES'
                : hud.activeBoss?.title ?? 'JEFE'}
            </span>
            <span className="text-[8px] text-[#ffe9ee] pixel-text-shadow-sm">
              {hud.scene === 'map'
                ? `JEFES: ${hud.defeated.length}/3 · CAMINÁ Y ENTRÁ`
                : `FASE ${hud.bossPhase} · Z/J/E ATACAR · ESPACIO SALTAR`}
            </span>
          </div>

          {/* Right utilities */}
          <div className="flex items-center gap-1.5 pointer-events-auto">
            {hud.scene === 'boss' && (
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMap()}
                className="pixel-btn bg-[#4298c9] hover:bg-[#55addd] text-[#fff8ee] px-2.5 py-2 text-[8px] cursor-pointer"
              >
                MAPA
              </button>
            )}
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label="Pantalla completa"
              className="pixel-btn w-8 h-8 bg-[#43334c] hover:bg-[#574363] text-[#fff8ee] flex items-center justify-center cursor-pointer"
            >
              {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              aria-label="Silenciar"
              className="pixel-btn w-8 h-8 bg-[#43334c] hover:bg-[#574363] text-[#fff8ee] flex items-center justify-center cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onExit}
              aria-label="Salir del modo co-op"
              className="pixel-btn bg-[#4c4259] hover:bg-[#605470] text-[#fff8ee] px-2.5 py-2 text-[8px] flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>SALIR</span>
            </button>
          </div>
        </header>

        {/* Bottom area: Boss prompt on map OR Cuphead Boss HP Bar + Touch Controls */}
        <div className="w-full flex flex-col items-center gap-2 pb-2">
          {/* Map boss node prompt */}
          {hud.scene === 'map' && hud.nearbyBoss && (
            <div className="pixel-panel px-4 py-2.5 flex items-center gap-3 pointer-events-auto">
              <div className="text-left">
                <div className="text-[10px] sm:text-xs text-[#ffd54a]">{hud.nearbyBoss.title}</div>
                <div className="text-[8px] text-[#ffe9ee]">{hud.nearbyBoss.subtitle}</div>
              </div>
              {hud.role !== 'guest' ? (
                <button
                  type="button"
                  data-testid="coop-enter-boss-btn"
                  onClick={() => engineRef.current?.triggerEnterNearbyBoss()}
                  className="pixel-btn bg-[#ff649b] hover:bg-[#ff79aa] text-[#fff8ee] px-3.5 py-2 text-[9px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>JUGAR</span>
                </button>
              ) : (
                <span className="text-[8px] text-[#74b9e8]">Esperando a J1</span>
              )}
            </div>
          )}

          {/* Cuphead-style Boss HP Bar */}
          {hud.scene === 'boss' && hud.fightStatus === 'fight' && (
            <div className="w-[min(92vw,420px)] flex flex-col gap-0.5 px-2">
              <div className="flex justify-between text-[8px] text-[#fff8ee] pixel-text-shadow-sm">
                <span>{hud.activeBoss?.title}</span>
                <span>{Math.ceil(bossPct)}%</span>
              </div>
              <div className="relative w-full h-3.5 bg-[#23192d]/90 border-[3px] border-[#fff3d6] overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${
                    hud.bossPhase === 2 ? 'bg-[#ff4d6d]' : 'bg-[#ffd54a]'
                  }`}
                  style={{ width: `${bossPct}%` }}
                />
                {/* Phase 2 marker */}
                <span className="absolute top-0 bottom-0 left-1/2 w-[2px] bg-[#2b2130]" />
              </div>
            </div>
          )}

          {/* Mobile Touch Controls */}
          <div
            data-force="auto"
            className="touch-controls-shell w-full items-end justify-between pointer-events-none"
          >
            <VirtualJoystick onChange={handleJoystick} resetSignal={hud.scene} showUp={hud.scene === 'map'} />
            {hud.scene === 'boss' && (
              <div className="flex items-end gap-2 pointer-events-auto">
                <button
                  type="button"
                  data-active={attackHeld}
                  aria-label="Atacar"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    setAttackHeld(true);
                    engineRef.current?.setTouchAttack(true);
                  }}
                  onPointerUp={() => {
                    setAttackHeld(false);
                    engineRef.current?.setTouchAttack(false);
                  }}
                  onPointerCancel={() => {
                    setAttackHeld(false);
                    engineRef.current?.setTouchAttack(false);
                  }}
                  className="touch-btn w-16 h-16 flex flex-col items-center justify-center gap-0.5 bg-[#4298c9]/80 text-[#fff8ee]"
                >
                  <Crosshair className="w-4 h-4" />
                  <span className="text-[7px]">TIRO</span>
                </button>
                <button
                  type="button"
                  data-active={jumpHeld}
                  aria-label="Saltar"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    setJumpHeld(true);
                    engineRef.current?.setTouchJump(true);
                  }}
                  onPointerUp={() => {
                    setJumpHeld(false);
                    engineRef.current?.setTouchJump(false);
                  }}
                  onPointerCancel={() => {
                    setJumpHeld(false);
                    engineRef.current?.setTouchJump(false);
                  }}
                  className="touch-btn touch-btn-jump flex flex-col items-center justify-center gap-1 text-[#fff8ee]"
                >
                  <span className="text-[8px]">SALTAR</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Boss Victory / Defeat overlay */}
      {hud.scene === 'boss' && hud.fightStatus !== 'fight' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#181022]/62 pointer-events-auto">
          <div className="pixel-panel p-6 sm:p-8 max-w-sm w-full flex flex-col items-center gap-4 text-center">
            <h2
              className={`text-lg sm:text-xl pixel-text-shadow-sm ${
                hud.fightStatus === 'win' ? 'text-[#ffd54a]' : 'text-[#ff7894]'
              }`}
            >
              {hud.fightStatus === 'win' ? '¡KNOCKOUT!' : '¡CASI LO LOGRAN!'}
            </h2>
            <p className="text-[10px] text-[#ffe9ee]">
              {hud.fightStatus === 'win'
                ? `¡Derrotaron a ${hud.activeBoss?.title}!`
                : '¡Prueben otra vez en equipo!'}
            </p>
            <div className="flex flex-col gap-2 w-full">
              {hud.role !== 'guest' && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.rematchBoss()}
                  className="pixel-btn bg-[#ff649b] hover:bg-[#ff79aa] text-[#fff8ee] py-3 text-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{hud.fightStatus === 'win' ? 'JUGAR DE NUEVO' : 'REVANCHA'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMap()}
                className="pixel-btn bg-[#4298c9] hover:bg-[#55addd] text-[#fff8ee] py-3 text-xs cursor-pointer"
              >
                VOLVER AL MAPA
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Disconnect banner */}
      {hud.disconnectMsg && (
        <div className="fixed inset-x-0 top-14 z-50 flex justify-center px-4 pointer-events-none">
          <div className="pixel-panel px-4 py-2 text-[9px] text-[#ff91b8]">
            {hud.disconnectMsg}
          </div>
        </div>
      )}
    </div>
  );
}
