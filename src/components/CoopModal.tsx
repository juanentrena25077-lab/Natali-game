import { useState } from 'react';
import { ArrowLeft, Check, Copy, Loader2, Shirt, Users } from 'lucide-react';
import { CoopRole, normalizeRoomCode } from '../game/coopCore';
import { CoopNetStatus } from '../game/coopNet';
import { CoopSkinsModal } from './CoopSkinsModal';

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
  const [skinsOpen, setSkinsOpen] = useState(false);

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
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#140e1d]/84 pointer-events-auto"
    >
      <div className="pixel-panel w-full max-w-lg p-5 sm:p-7 flex flex-col gap-5 text-center text-[#fff8ee]">
        {/* Header */}
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-2.5 text-[#ffd54a]">
            <Users className="w-5 h-5" />
            <h2 className="text-sm sm:text-base tracking-wide pixel-text-shadow-sm">
              CO-OP ONLINE
            </h2>
          </div>
          <p className="text-[8px] sm:text-[9px] text-[#cbbad6]">
            2 jugadores · Mapa de Buenos Aires · 3 jefes
          </p>
        </div>

        {/* Waiting Room OR Two Clear Actions */}
        {isWaiting ? (
          <div className="flex flex-col items-center gap-4 py-3 border-y-2 border-[#fff3d6]/20">
            {status === 'creating' ? (
              <div className="flex items-center gap-2.5 text-[10px] text-[#fff8ee] py-5">
                <Loader2 className="w-4 h-4 animate-spin text-[#ffd54a]" />
                <span>CREANDO SALA...</span>
              </div>
            ) : (
              <>
                <span className="text-[8px] sm:text-[9px] text-[#cbbad6]">
                  PASALE ESTE CÓDIGO AL JUGADOR 2
                </span>
                <div
                  data-testid="coop-room-code"
                  className="text-3xl sm:text-4xl tracking-[0.22em] text-[#ffd54a] pixel-text-shadow select-text"
                >
                  {roomCode}
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="pixel-btn min-h-[44px] bg-[#4298c9] hover:bg-[#55addd] text-[#fff8ee] px-5 py-2 text-[9px] flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'COPIADO' : 'COPIAR CÓDIGO'}</span>
                </button>
                <div className="flex items-center gap-2 text-[9px] text-[#ff91b8]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Esperando al Jugador 2...</span>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {/* Option 1: Host */}
            <button
              type="button"
              data-testid="coop-create-btn"
              disabled={isJoining}
              onClick={onCreateRoom}
              className="pixel-btn min-h-[54px] w-full bg-[#ff649b] hover:bg-[#ff79aa] disabled:opacity-60 text-[#fff8ee] px-5 py-3 text-[10px] sm:text-xs cursor-pointer whitespace-nowrap"
            >
              Crear Sala (Jugador 1)
            </button>

            {/* Option 2: Guest */}
            <form
              className="flex flex-col gap-2.5 pt-3 border-t-2 border-[#fff3d6]/20 text-left"
              onSubmit={(e) => {
                e.preventDefault();
                onJoinRoom(joinCode);
              }}
            >
              <label
                htmlFor="coop-code-input"
                className="text-[9px] text-[#74b9e8]"
              >
                Unirse a Sala (Jugador 2)
              </label>
              <div className="flex items-stretch gap-2.5">
                <input
                  id="coop-code-input"
                  data-testid="coop-code-input"
                  type="text"
                  autoComplete="off"
                  maxLength={6}
                  placeholder="ABCDE"
                  value={joinCode}
                  onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                  className="flex-1 min-w-0 min-h-[48px] bg-[#140e1c] border-2 border-[#74b9e8]/80 px-3 text-center text-sm sm:text-base tracking-[0.2em] text-[#ffd54a] placeholder:text-[#6f5f82] focus:outline-none focus:border-[#ffd54a]"
                />
                <button
                  type="submit"
                  data-testid="coop-join-btn"
                  disabled={isJoining || joinCode.length < 4}
                  className="pixel-btn min-h-[48px] bg-[#4298c9] hover:bg-[#55addd] disabled:opacity-50 text-[#fff8ee] px-5 text-[9px] sm:text-[10px] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isJoining ? '...' : 'UNIRSE'}
                </button>
              </div>
            </form>
          </div>
        )}

        {errorMsg && (
          <div className="w-full bg-[#6e1f33]/90 border-2 border-[#ff649b] px-3.5 py-2.5 text-[9px] text-[#fff8ee]">
            {errorMsg}
          </div>
        )}

        {/* Clean Bottom Action Bar */}
        <div className="grid grid-cols-3 gap-2.5 pt-2 border-t-2 border-[#fff3d6]/15">
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn min-h-[44px] bg-[#43334c] hover:bg-[#574363] text-[#fff8ee] px-2.5 py-2 text-[8px] sm:text-[9px] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>VOLVER</span>
          </button>
          <button
            type="button"
            data-testid="coop-skins-btn"
            onClick={() => setSkinsOpen(true)}
            className="pixel-btn min-h-[44px] bg-[#7b55a8] hover:bg-[#8f66bf] text-[#fff8ee] px-2.5 py-2 text-[8px] sm:text-[9px] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Shirt className="w-3.5 h-3.5 shrink-0" />
            <span>SKINS</span>
          </button>
          <button
            type="button"
            data-testid="coop-solo-btn"
            onClick={onPlaySolo}
            className="pixel-btn min-h-[44px] bg-[#4a8c62] hover:bg-[#5aa474] text-[#fff8ee] px-2.5 py-2 text-[8px] sm:text-[9px] flex items-center justify-center cursor-pointer whitespace-nowrap"
          >
            SOLO
          </button>
        </div>
      </div>

      {skinsOpen && <CoopSkinsModal onClose={() => setSkinsOpen(false)} />}
    </div>
  );
}

export type { CoopRole };
