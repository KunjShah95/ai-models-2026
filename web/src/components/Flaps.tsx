import { useEffect, useState } from 'react';

const GLYPHS = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789';

/** Split-flap lettering: cells riffle through glyphs and land left to right.
    Timed by the clock, not by frame count, so a busy 3D scene cannot leave the board unreadable. */
export function Flaps({ text, delay, animate }: { text: string; delay: number; animate: boolean }) {
  const length = text.replace(/ /g, '').length;
  const total = delay + 380;
  const [ms, setMs] = useState(() => (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches ? total : 0));
  useEffect(() => {
    if (ms >= total) return;
    const start = performance.now() - ms;
    const id = window.setTimeout(() => setMs(performance.now() - start), 45);
    return () => window.clearTimeout(id);
  }, [ms, total]);
  let i = 0;
  return (
    <span className="flaps" aria-hidden="true">
      {text.split(' ').map((word, w) => (
        <span className="fw" key={w}>
          {[...word].map((ch, c) => {
            const n = i++;
            const landed = ms >= delay + (380 * (n + 1)) / length;
            return <i key={c}>{landed ? ch : GLYPHS[(n * 7 + Math.floor(ms / 45)) % GLYPHS.length]}</i>;
          })}
        </span>
      ))}
    </span>
  );
}
