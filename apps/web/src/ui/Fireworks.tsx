import { useEffect, useRef } from 'react';

const DURATION = 1800;
const PIECES = 36;
const COLORS = ['--push', '--pull', '--leg', '--accent', '--mark'];

/** Три залпа блинами соревновательных цветов. Без звука; сам гаснет меньше чем за две секунды. */
export function Fireworks() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    const scale = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = width * scale;
    canvas.height = height * scale;
    context.scale(scale, scale);

    const style = getComputedStyle(document.documentElement);
    const colors = COLORS.map((name) => style.getPropertyValue(name).trim());
    const bursts = [
      { x: 0.5, y: 0.28, delay: 0 },
      { x: 0.2, y: 0.18, delay: 250 },
      { x: 0.8, y: 0.22, delay: 450 },
    ];
    const pieces = bursts.flatMap((burst) =>
      Array.from({ length: PIECES }, (_, index) => {
        const angle = (index / PIECES) * Math.PI * 2 + Math.random() * 0.3;
        const speed = 90 + Math.random() * 190;
        return {
          ...burst,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 3 + Math.random() * 5,
          color: colors[index % colors.length]!,
        };
      }),
    );

    let frame = 0;
    const started = performance.now();
    const draw = (now: number) => {
      const elapsed = now - started;
      context.clearRect(0, 0, width, height);
      if (elapsed > DURATION) return;

      for (const piece of pieces) {
        const age = (elapsed - piece.delay) / 1000;
        if (age < 0) continue;
        const x = piece.x * width + piece.vx * age;
        const y = piece.y * height + piece.vy * age + 190 * age * age;
        context.globalAlpha = Math.max(0, 1 - age / ((DURATION - piece.delay) / 1000));
        // Блин: кольцо с отверстием под гриф.
        context.strokeStyle = piece.color;
        context.lineWidth = piece.radius * 0.8;
        context.beginPath();
        context.arc(x, y, piece.radius, 0, Math.PI * 2);
        context.stroke();
      }
      context.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 size-full" />
  );
}
