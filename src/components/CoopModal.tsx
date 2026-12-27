import { useState } from 'react';
import { ArrowLeft, Check, Copy, Loader2, Users } from 'lucide-react';
import { CoopRole, normalizeRoomCode } from '../game/coopCore';
import { CoopNetStatus } from '../game/coopNet';

interface CoopModalProps {
  status: CoopNetStatus;
  roomCode: string;
  errorMsg: string | null;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onPlaySolo: () => void;
  onClose: () => void;
}

export function CoopModal({
  status,
  roomCode,
  errorMsg,
  onCreateRoom,
  onJoinRoom,
  onPlaySolo,
  onClose,
}: CoopModalProps) {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const isWaiting = status === 'waiting' || status === 'creating';
  const isJoining = status === 'joining';

  const handleCopy = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted browsers
    }
  };

  return (
    <div
      data-testid="coop-lobby-modal"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#1a1126]/82 pointer-events-auto"
    >
      <div className="pixel-panel p-5 sm:p-7 max-w-md w-full flex flex-col items-center gap-4 text-center">
        <div className="flex items-center gap-2 text-[#ffd54a]">
          <Users className="w-5 h-5" />
          <h2 className="text-sm sm:text-base tracking-wider pixel-text-shadow-sm">
            MODO CO-OP ONLINE
          </h2>
        </div>

        <p className="text-[9px] sm:text-[10px] text-[#ffe9ee]/90 leading-relaxed">
          Mapa y jefes estilo Cuphead para 2 jugadores con PeerJS
        </p>

        {/* Host waiting room showing BIG short code */}
        {isWaiting ? (
          <div className="w-full flex flex-col items-center gap-3 bg-[#21172d]/90 border-2 border-[#ffd54a]/70 p-4">
            {status === 'creating' ? (
              <div className="flex items-center gap-2 text-xs text-[#fff8ee] py-3">
                <Loader2 className="w-4 h-4 animate-spin text-[#ffd54a]" />
                <span>CREANDO SALA...</span>
              </div>
            ) : (
              <>
                <span className="text-[9px] text-[#cbbad6]">CÓDIGO PARA EL JUGADOR 2</span>
                <div
                  data-testid="coop-room-code"
                  className="text-3xl sm:text-4xl tracking-[0.22em] text-[#ffd54a] pixel-text-shadow select-text"
                >
                  {roomCode}
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="pixel-btn bg-[#4298c9] hover:bg-[#55addd] text-[#fff8ee] px-3.5 py-1.5 text-[9px] flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'COPIADO' : 'COPIAR CÓDIGO'}</span>
                </button>
                <div className="flex items-center gap-2 text-[9px] text-[#ff91b8] mt-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Esperando al Jugador 2...</span>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="w-full flex flex-col gap-3">
            {/* Button 1: Host */}
            <button
              type="button"
              data-testid="coop-create-btn"
              disabled={isJoining}
              onClick={onCreateRoom}
              className="pixel-btn w-full bg-[#ff649b] hover:bg-[#ff79aa] disabled:opacity-60 text-[#fff8ee] py-3.5 px-3 text-[10px] sm:text-xs cursor-pointer"
            >
              Crear Sala (Jugador 1)
            </button>

            <div className="flex items-center gap-2 text-[8px] text-[#cbbad6]">
              <span className="flex-1 h-0.5 bg-[#fff3d6]/25" />
              <span>O</span>
              <span className="flex-1 h-0.5 bg-[#fff3d6]/25" />
            </div>

            {/* Button 2: Guest join with code input */}
            <form
              className="w-full flex flex-col gap-2 bg-[#21172d]/85 border-2 border-[#fff3d6]/40 p-3"
              onSubmit={(e) => {
                e.preventDefault();
                onJoinRoom(joinCode);
              }}
            >
              <label htmlFor="coop-code-input" className="text-[8px] sm:text-[9px] text-[#74b9e8]">
                Unirse a Sala (Jugador 2)
              </label>
              <div className="flex gap-2">
                <input
                  id="coop-code-input"
                  data-testid="coop-code-input"
                  type="text"
                  autoComplete="off"
                  maxLength={6}
                  placeholder="ABCDE"
                  value={joinCode}
                  onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                  className="flex-1 min-w-0 bg-[#140e1c] border-2 border-[#74b9e8]/80 px-2.5 py-2 text-center text-sm tracking-[0.18em] text-[#ffd54a] placeholder:text-[#7a6b8c] focus:outline-none focus:border-[#ffd54a]"
                />
                <button
                  type="submit"
                  data-testid="coop-join-btn"
                  disabled={isJoining || joinCode.length < 4}
                  className="pixel-btn bg-[#4298c9] hover:bg-[#55addd] disabled:opacity-50 text-[#fff8ee] px-3 py-2 text-[9px] sm:text-[10px] cursor-pointer whitespace-nowrap"
                >
                  {isJoining ? '...' : 'CONECTAR'}
                </button>
              </div>
            </form>
          </div>
        )}

        {errorMsg && (
          <div className="w-full bg-[#6e1f33]/90 border-2 border-[#ff649b] px-3 py-2 text-[9px] text-[#fff8ee]">
            {errorMsg}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 w-full pt-1">
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn bg-[#43334c] hover:bg-[#574363] text-[#fff8ee] px-3 py-2 text-[9px] flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>VOLVER</span>
          </button>
          <button
            type="button"
            data-testid="coop-solo-btn"
            onClick={onPlaySolo}
            className="pixel-btn bg-[#529468] hover:bg-[#64ab7b] text-[#fff8ee] px-3 py-2 text-[9px] cursor-pointer"
          >
            PROBAR MAPA SOLO
          </button>
        </div>
      </div>
    </div>
  );
}

export type { CoopRole };
