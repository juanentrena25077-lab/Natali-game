import { useEffect, useRef } from 'react';

export interface JoystickDirs {
  left: boolean;
  right: boolean;
  down: boolean;
  up?: boolean;
}

interface VirtualJoystickProps {
  onChange: (dirs: JoystickDirs) => void;
  resetSignal?: string | number | boolean;
  showUp?: boolean;
}

export function resolveJoystickDirs(nx: number, ny: number): JoystickDirs {
  return {
    left: nx < -0.28,
    right: nx > 0.28,
    down: ny > 0.52,
    up: ny < -0.52,
  };
}

export function VirtualJoystick({ onChange, resetSignal, showUp = false }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const leftHintRef = useRef<HTMLSpanElement | null>(null);
  const rightHintRef = useRef<HTMLSpanElement | null>(null);
  const downHintRef = useRef<HTMLSpanElement | null>(null);
  const upHintRef = useRef<HTMLSpanElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const lastDirs = useRef<JoystickDirs>({ left: false, right: false, down: false, up: false });

  const applyVisual = (dx: number, dy: number, dirs: JoystickDirs) => {
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    }
    if (leftHintRef.current) leftHintRef.current.dataset.active = String(dirs.left);
    if (rightHintRef.current) rightHintRef.current.dataset.active = String(dirs.right);
    if (downHintRef.current) downHintRef.current.dataset.active = String(dirs.down);
    if (upHintRef.current) upHintRef.current.dataset.active = String(Boolean(dirs.up));
  };

  const emitIfChanged = (next: JoystickDirs) => {
    const prev = lastDirs.current;
    if (
      prev.left !== next.left ||
      prev.right !== next.right ||
      prev.down !== next.down ||
      Boolean(prev.up) !== Boolean(next.up)
    ) {
      lastDirs.current = next;
      onChange(next);
    }
  };

  const releaseStick = () => {
    activePointerId.current = null;
    if (knobRef.current) knobRef.current.dataset.dragging = 'false';
    const neutral: JoystickDirs = { left: false, right: false, down: false, up: false };
    applyVisual(0, 0, neutral);
    emitIfChanged(neutral);
  };

  useEffect(() => {
    releaseStick();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetSignal]);

  const updateFromPoint = (clientX: number, clientY: number) => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = Math.max(24, rect.width * 0.34);

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      const scale = maxR / dist;
      dx *= scale;
      dy *= scale;
    }

    const nx = dx / maxR;
    const ny = dy / maxR;
    const dirs = resolveJoystickDirs(nx, ny);
    applyVisual(dx, dy, dirs);
    emitIfChanged(dirs);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== null) return;
    e.preventDefault();
    activePointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic event capture errors
    }
    if (knobRef.current) knobRef.current.dataset.dragging = 'true';
    updateFromPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateFromPoint(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    releaseStick();
  };

  return (
    <div
      ref={baseRef}
      data-testid="virtual-joystick"
      aria-label="Joystick de movimiento"
      className="touch-joystick-base pointer-events-auto relative flex items-center justify-center rounded-full"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={releaseStick}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Subtle directional guides */}
      {showUp && (
        <span
          ref={upHintRef}
          data-active="false"
          className="touch-joystick-arrow top-1.5 left-1/2 -translate-x-1/2"
          aria-hidden="true"
        >
          ▲
        </span>
      )}
      <span
        ref={leftHintRef}
        data-active="false"
        className="touch-joystick-arrow left-2 top-1/2 -translate-y-1/2"
        aria-hidden="true"
      >
        ◀
      </span>
      <span
        ref={rightHintRef}
        data-active="false"
        className="touch-joystick-arrow right-2 top-1/2 -translate-y-1/2"
        aria-hidden="true"
      >
        ▶
      </span>
      <span
        ref={downHintRef}
        data-active="false"
        className="touch-joystick-arrow bottom-1.5 left-1/2 -translate-x-1/2"
        aria-hidden="true"
      >
        ▼
      </span>

      {/* Smooth draggable thumbstick knob (moves directly via GPU translate3d, 0 React re-renders!) */}
      <div
        ref={knobRef}
        data-testid="joystick-knob"
        data-dragging="false"
        className="touch-joystick-knob rounded-full pointer-events-none flex items-center justify-center"
      >
        <span className="w-3 h-3 rounded-full bg-[#fff8ee]/45 border border-[#2b2130]/50" />
      </div>
    </div>
  );
}
