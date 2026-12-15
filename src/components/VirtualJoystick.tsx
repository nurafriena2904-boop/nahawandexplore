import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

interface VirtualJoystickProps {
  onChange: (x: number, z: number) => void;
}

export function VirtualJoystick({ onChange }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const resetStick = () => {
    activePointerIdRef.current = null;
    setActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onChange(0, 0);
  };

  useEffect(() => {
    const onBlurOrHide = () => {
      if (activePointerIdRef.current !== null) {
        resetStick();
      }
    };
    window.addEventListener('blur', onBlurOrHide);
    document.addEventListener('visibilitychange', onBlurOrHide);
    return () => {
      window.removeEventListener('blur', onBlurOrHide);
      document.removeEventListener('visibilitychange', onBlurOrHide);
      onChange(0, 0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateFromClientPoint = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = rect.width * 0.36;

    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    const clampedDist = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0.001 ? Math.cos(angle) * clampedDist : 0;
    const ky = dist > 0.001 ? Math.sin(angle) * clampedDist : 0;

    setKnobOffset({ x: kx, y: ky });

    const normMag = maxRadius > 0 ? clampedDist / maxRadius : 0;
    const deadzone = 0.12;
    if (normMag <= deadzone) {
      onChange(0, 0);
      return;
    }

    const scaled = (normMag - deadzone) / (1 - deadzone);
    const dirX = dist > 0.001 ? Math.cos(angle) : 0;
    const dirY = dist > 0.001 ? Math.sin(angle) : 0;
    // Screen Up (dy < 0) maps to positive forward (+Z), Right (dx > 0) maps to +X
    onChange(dirX * scaled, -dirY * scaled);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (activePointerIdRef.current !== null) return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    activePointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic/test pointer events without active pointer capture
    }
    setActive(true);
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    resetStick();
  };

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="Kayu Bedik Analog 360 Darjah"
      data-testid="virtual-joystick"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handlePointerEnd}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative w-28 h-28 sm:w-32 sm:h-32 rounded-full border-2 flex items-center justify-center shadow-2xl select-none cursor-grab active:cursor-grabbing transition-colors ${
        active ? 'border-amber-300/85' : 'border-amber-300/45'
      }`}
      style={{
        backgroundColor: active ? 'rgba(17, 31, 22, 0.56)' : 'rgba(17, 31, 22, 0.42)',
        touchAction: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
      }}
    >
      {/* Subtle inner guide ring & cardinal ticks */}
      <div className="absolute inset-3 rounded-full border border-amber-200/20 pointer-events-none" />
      <span className="absolute top-2 left-1/2 -translate-x-1/2 w-1 h-1.5 rounded-full bg-amber-200/45 pointer-events-none" />
      <span className="absolute bottom-2 left-1/2 -translate-x-1/2 w-1 h-1.5 rounded-full bg-amber-200/45 pointer-events-none" />
      <span className="absolute left-2 top-1/2 -translate-y-1/2 w-1.5 h-1 rounded-full bg-amber-200/45 pointer-events-none" />
      <span className="absolute right-2 top-1/2 -translate-y-1/2 w-1.5 h-1 rounded-full bg-amber-200/45 pointer-events-none" />

      {/* Draggable Thumb Knob */}
      <div
        data-testid="virtual-joystick-knob"
        className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 pointer-events-none shadow-lg ${
          active
            ? 'border-amber-100 bg-amber-400/90 scale-105'
            : 'border-amber-200/75 bg-emerald-900/75'
        } ${active ? '' : 'transition-transform duration-150 ease-out'}`}
        style={{
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
      >
        <div className="w-full h-full rounded-full flex items-center justify-center">
          <div
            className={`w-3.5 h-3.5 rounded-full ${
              active ? 'bg-emerald-950/60' : 'bg-amber-300/65'
            }`}
          />
        </div>
      </div>
    </div>
  );
}
