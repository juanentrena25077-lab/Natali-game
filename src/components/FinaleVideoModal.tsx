import { useEffect, useRef, useState } from 'react';
import { Heart, RotateCcw, Volume2, VolumeX } from 'lucide-react';

export const FINALE_VIDEO_URL = './assets/aistudio/gemini_generated_video__1__13c9b833.mp4';

interface FinaleVideoModalProps {
  onContinue: () => void;
}

export function FinaleVideoModal({ onContinue }: FinaleVideoModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    const tryPlay = async () => {
      vid.currentTime = 0;
      vid.muted = false;
      setMuted(false);
      try {
        await vid.play();
        setAutoplayBlocked(false);
      } catch {
        // Fallback cleanly to muted autoplay if browser policy blocks unmuted playback
        vid.muted = true;
        setMuted(true);
        setAutoplayBlocked(true);
        try {
          await vid.play();
        } catch {
          // User can tap play/unmute button directly
        }
      }
    };

    void tryPlay();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onContinue();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onContinue]);

  const handleToggleMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const next = !vid.muted;
    vid.muted = next;
    setMuted(next);
    setAutoplayBlocked(false);
    if (vid.paused) {
      void vid.play().catch(() => {});
    }
  };

  const handleReplay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    setEnded(false);
    vid.currentTime = 0;
    void vid.play().catch(() => {});
  };

  return (
    <div
      data-testid="finale-video-modal"
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-6 bg-[#181022]/92 pointer-events-auto"
    >
      <div className="flex flex-col items-center gap-3 sm:gap-4 w-full max-w-4xl">
        <div className="flex items-center gap-2 text-[#ff91b8] text-xs sm:text-sm tracking-wider pixel-text-shadow-sm">
          <Heart className="w-4 h-4 fill-[#ff649b] text-[#ff649b]" />
          <span>CARTA FINAL PARA VOS</span>
          <Heart className="w-4 h-4 fill-[#ff649b] text-[#ff649b]" />
        </div>

        <div className="relative w-full aspect-video border-[4px] border-[#ffd54a] shadow-[0_0_0_4px_#2b2130,0_18px_48px_rgba(0,0,0,0.65)] bg-[#1f162b] overflow-hidden">
          <video
            ref={videoRef}
            src={FINALE_VIDEO_URL}
            playsInline
            onEnded={() => setEnded(true)}
            className="w-full h-full object-cover"
          />

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Activar sonido del video' : 'Silenciar video'}
            className={`pixel-btn absolute top-3 right-3 px-2.5 py-2 text-[9px] flex items-center gap-1.5 cursor-pointer ${
              autoplayBlocked && muted
                ? 'bg-[#ff649b] hover:bg-[#ff79aa] text-[#fff8ee] animate-pulse'
                : 'bg-[#2b2130]/90 hover:bg-[#43334c] text-[#fff8ee]'
            }`}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{muted ? 'ACTIVAR AUDIO' : 'AUDIO'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 w-full">
          <button
            type="button"
            onClick={handleReplay}
            className="pixel-btn bg-[#4298c9] hover:bg-[#55addd] text-[#fff8ee] px-4 py-2.5 text-[10px] sm:text-xs cursor-pointer flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>VER DE NUEVO</span>
          </button>
          <button
            type="button"
            data-testid="finale-video-continue"
            onClick={onContinue}
            className={`pixel-btn px-5 py-2.5 text-[10px] sm:text-xs cursor-pointer ${
              ended
                ? 'bg-[#ff649b] hover:bg-[#ff79aa] text-[#fff8ee] animate-pulse'
                : 'bg-[#529468] hover:bg-[#64ab7b] text-[#fff8ee]'
            }`}
          >
            VER RESUMEN ♥
          </button>
        </div>
      </div>
    </div>
  );
}
