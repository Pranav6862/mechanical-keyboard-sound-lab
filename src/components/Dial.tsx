import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { animate } from 'animejs';
import type { FeelKey } from '../data/profiles';

const clamp = (value: number) => Math.max(0, Math.min(1, Math.round(value * 100) / 100));

/** Reactive volume control, operable with a pointer, touch or keyboard. */
export default function Dial({ pulse, value, onChange, accent, night, feel }: {
  pulse: number; value: number; onChange: (value: number) => void; accent: string; night: boolean; feel: FeelKey;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef(0);
  const energyRef = useRef(0);
  const rippleAtRef = useRef(0);
  const valueRef = useRef(value);
  // Only the light follows this eased value; the real volume changes instantly.
  const haloRef = useRef({ volume: value });
  const dragRef = useRef<{ pointer: number; centerX: number; centerY: number; lastAngle: number | null; value: number } | null>(null);
  valueRef.current = value;

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      haloRef.current.volume = value;
      return;
    }
    const transition = animate(haloRef.current, { volume: value, duration: 220, ease: 'out(3)' });
    return () => { transition.cancel(); };
  }, [value]);

  useEffect(() => {
    if (pulse === 0) return;
    energyRef.current = Math.min(1, energyRef.current + 0.55);
    rippleAtRef.current = performance.now();
  }, [pulse]);

  useEffect(() => {
    const cv = canvasRef.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const S = 260; cv.width = S * dpr; cv.height = S * dpr;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let t = 0;
    let visible = true;
    let lastDraw = 0;
    const draw = (now: number) => {
      // Keep this decorative canvas light while typing and skip it offscreen.
      if (visible && !document.hidden && now - lastDraw >= 24) {
        lastDraw = now;
        if (!motion.matches) t += 0.026;
        energyRef.current *= 0.91;
        const character: Record<FeelKey, number> = { soft: .60, linear: .70, tactile: .80, clicky: .85, thocky: 1, silent: .35 };
        const e = motion.matches ? 0 : energyRef.current * character[feel];
        const elapsed = (now - rippleAtRef.current) / 1000;
        const ripplePosition = elapsed * .9;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, S, S);
        const cx = S / 2, cy = S / 2;
        // A faint orbit gives the existing dotted ring continuity, without a
        // new 3D layer or an effect in the audio scheduling path.
        ctx.beginPath();
        ctx.arc(cx, cy, 108, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * haloRef.current.volume);
        ctx.strokeStyle = accent;
        ctx.globalAlpha = .10 + e * .09;
        ctx.lineWidth = 1;
        ctx.stroke();
        for (let i = 0; i < 60; i++) {
          const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
          const lit = Math.max(0, Math.min(1, haloRef.current.volume * 60 - i));
          const wave = motion.matches ? .5 : Math.sin(t * 1.6 + i * .19) * .5 + .5;
          const relative = ((i / 60 - ripplePosition) % 1 + 1) % 1;
          const gap = Math.min(relative, 1 - relative);
          const ripple = e * Math.max(0, 1 - gap * 8);
          const radius = 108 + wave * e * 2 + ripple * 2.5;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, 2 + lit * .7 + e * lit * .5 + ripple * .8, 0, Math.PI * 2);
          ctx.fillStyle = lit > 0 ? accent : night ? '#ffffff' : '#191b1a';
          ctx.globalAlpha = lit > 0 ? .13 + lit * Math.min(.87, .45 + wave * .2 + ripple * .18) : .13 + ripple * .12;
          ctx.fill();
        }
        // A fine, restrained signal sits beneath the value rather than crossing it.
        ctx.beginPath();
        for (let x = 73; x <= 187; x += 2) {
          const envelope = Math.sin(((x - 73) / 114) * Math.PI);
          const y = 182 + Math.sin((x - 73) * .075 + t * 2.3) * (1.6 + e * 5) * envelope;
          x === 73 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.globalAlpha = .55;
        ctx.lineWidth = 1.25;
        ctx.lineCap = 'round';
        ctx.strokeStyle = accent;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      rafRef.current = requestAnimationFrame(draw);
    };
    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? true; }) : null;
    observer?.observe(cv);
    rafRef.current = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(rafRef.current); observer?.disconnect(); };
  }, [accent, night, feel]);

  const startDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.focus();
    e.currentTarget.setPointerCapture(e.pointerId);
    const bounds = e.currentTarget.getBoundingClientRect();
    const centerX = bounds.left + bounds.width / 2, centerY = bounds.top + bounds.height / 2;
    const dx = e.clientX - centerX, dy = e.clientY - centerY;
    dragRef.current = { pointer: e.pointerId, centerX, centerY, lastAngle: Math.hypot(dx, dy) >= 18 ? Math.atan2(dy, dx) : null, value: valueRef.current };
  };
  const moveDrag = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointer !== e.pointerId) return;
    const dx = e.clientX - drag.centerX, dy = e.clientY - drag.centerY;
    // There is no stable angle in the centre of a knob; wait for the pointer to move out.
    if (Math.hypot(dx, dy) < 18) { drag.lastAngle = null; return; }
    const angle = Math.atan2(dy, dx);
    if (drag.lastAngle !== null) {
      let delta = angle - drag.lastAngle;
      if (delta > Math.PI) delta -= 2 * Math.PI;
      if (delta < -Math.PI) delta += 2 * Math.PI;
      drag.value = Math.max(0, Math.min(1, drag.value + delta / (Math.PI * 1.5)));
      onChange(clamp(drag.value));
    }
    drag.lastAngle = angle;
  };
  const stopDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointer === e.pointerId) dragRef.current = null;
  };
  const adjustKey = (e: KeyboardEvent<HTMLDivElement>) => {
    let next: number;
    switch (e.key) {
      case 'ArrowRight': case 'ArrowUp': next = valueRef.current + .01; break;
      case 'ArrowLeft': case 'ArrowDown': next = valueRef.current - .01; break;
      case 'PageUp': next = valueRef.current + .1; break;
      case 'PageDown': next = valueRef.current - .1; break;
      case 'Home': next = 0; break;
      case 'End': next = 1; break;
      default: return;
    }
    e.preventDefault(); e.stopPropagation();
    onChange(clamp(next));
  };

  const stopAdjustmentRelease = (e: KeyboardEvent<HTMLDivElement>) => {
    // Avoid an unrelated keyboard-release sound when adjusting with arrow keys.
    if (['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) e.stopPropagation();
  };

  return (
    <div className="volume-dial relative mx-auto" role="slider" tabIndex={0} aria-label="Volume dial" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} aria-valuetext={`${Math.round(value * 100)} percent`} aria-describedby="volume-dial-hint" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={stopDrag} onPointerCancel={stopDrag} onLostPointerCapture={stopDrag} onKeyDown={adjustKey} onKeyUp={stopAdjustmentRelease}>
      <div className="volume-dial-face breathe absolute inset-6 rounded-full glass flex flex-col items-center justify-center shadow-inner">
        <span className="volume-dial-label text-[10px] tracking-[0.25em] opacity-60 font-semibold">VOLUME</span>
        <span className="volume-dial-number text-4xl font-extrabold tabular-nums">{Math.round(value * 100)}<span className="text-base opacity-50">%</span></span>
        <span id="volume-dial-hint" className="sr-only">Drag around the dial clockwise to increase volume or counterclockwise to decrease it. Use arrow keys for one percent steps.</span>
      </div>
      <canvas ref={canvasRef} className="breathe absolute inset-0" style={{ width: 260, height: 260, pointerEvents: 'none' }} aria-hidden="true" />
    </div>
  );
}
