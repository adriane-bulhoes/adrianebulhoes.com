import { useEffect, useRef } from 'react';

/**
 * Seismograph + embers background. Scrolling seismic traces (one per "station")
 * with occasional tremor bursts, plus slow rising embers. Renders the fixed
 * #bg-canvas element (styled in global.css). Honors prefers-reduced-motion by
 * drawing a single static frame.
 */

type Trace = { y: number; amp: number; delay: number; col: string; a: number };

const TRACES: Trace[] = [
  { y: 0.16, amp: 38, delay: 0, col: '216,199,158', a: 0.1 },
  { y: 0.34, amp: 52, delay: 380, col: '224,113,47', a: 0.14 },
  { y: 0.52, amp: 64, delay: 760, col: '192,90,32', a: 0.16 },
  { y: 0.70, amp: 52, delay: 1140, col: '224,113,47', a: 0.14 },
  { y: 0.88, amp: 38, delay: 1520, col: '160,60,30', a: 0.12 },
];

const SPEED = 0.09; // px per ms the trace scrolls left
const TAU = 2600; // ms for a tremor to decay
const EMBERS = 42;

const hash = (n: number) => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};

type Ember = { x: number; y: number; r: number; v: number; drift: number; ph: number };

export default function WaveCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = 0;

    const events: { t: number; amp: number }[] = [];
    let nextEvent = 600;

    const embers: Ember[] = [];
    const spawn = (initial: boolean): Ember => ({
      x: Math.random() * canvas.width,
      y: initial ? Math.random() * canvas.height : canvas.height + 10,
      r: 0.6 + Math.random() * 1.6,
      v: 0.012 + Math.random() * 0.03,
      drift: (Math.random() - 0.5) * 0.01,
      ph: Math.random() * Math.PI * 2,
    });

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      embers.length = 0;
      for (let i = 0; i < EMBERS; i++) embers.push(spawn(true));
    };
    resize();
    window.addEventListener('resize', resize);

    const envelope = (t: number) => {
      let e = 0.12;
      for (const ev of events) {
        const dt = t - ev.t;
        if (dt > 0) e += ev.amp * Math.exp(-dt / TAU) * Math.min(1, dt / 120);
      }
      return e;
    };

    const draw = (now: number) => {
      const dtFrame = last ? Math.min(now - last, 60) : 16;
      last = now;

      if (now > nextEvent) {
        events.push({ t: now, amp: 0.8 + Math.random() * 1.6 });
        nextEvent = now + 3500 + Math.random() * 6500;
      }
      while (events.length && now - events[0].t > TAU * 6) events.shift();

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const tr of TRACES) {
        const base = canvas.height * tr.y;
        ctx.beginPath();
        for (let x = 0; x <= canvas.width; x += 3) {
          const tx = now - (canvas.width - x) / SPEED - tr.delay;
          const n = hash(Math.floor(tx * 0.035)) * 0.7 + hash(Math.floor(tx * 0.011) + 91) * 0.5;
          const y = base + n * tr.amp * envelope(tx);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(${tr.col},${tr.a})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      for (const e of embers) {
        e.y -= e.v * dtFrame;
        e.x += Math.sin(now * 0.0006 + e.ph) * 0.15 + e.drift * dtFrame;
        if (e.y < -10) Object.assign(e, spawn(false));
        const fade = Math.min(1, e.y / (canvas.height * 0.35));
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(224,113,47,${0.35 * fade})`;
        ctx.fill();
      }

      if (!reduce) raf = requestAnimationFrame(draw);
    };

    if (reduce) {
      events.push({ t: -1500, amp: 1.6 });
      draw(0);
    } else {
      raf = requestAnimationFrame(draw);
    }

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(raf);
    };
  }, []);

  return <canvas id="bg-canvas" ref={ref} aria-hidden="true" />;
}
