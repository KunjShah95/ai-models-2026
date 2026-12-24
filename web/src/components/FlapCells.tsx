import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';

const WHEEL = ' ABCDEFGHIKLMNOPRSTUVWY0123456789';
const STEP = 78;

/** Large split-flap cells that really turn: each leaf folds down over the last one until the right letter lands.
    The cells are decoration; the caller gives the text to assistive tech. */
export function FlapCells({ lines, cols, accent }: { lines: string[]; cols: number; accent?: RegExp }) {
  const cells = lines.map((l) => [...l.toUpperCase().padEnd(cols)]);
  // How many leaves each cell turns before it lands: the left lands first, a few stragglers late.
  const turns = (r: number, c: number) => 4 + ((c * 7 + r * 5) % 5) + Math.floor(c / 2);
  const max = Math.max(...cells.flatMap((l, r) => l.map((_, c) => turns(r, c))));
  const [tick, setTick] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? max : 0));
  useEffect(() => {
    if (tick >= max) return;
    const id = window.setTimeout(() => setTick((t) => t + 1), tick === 0 ? 260 : STEP);
    return () => window.clearTimeout(id);
  }, [tick, max]);
  const leaf = (r: number, c: number, at: number) => {
    const n = turns(r, c);
    return at >= n ? cells[r][c] : at <= 0 ? ' ' : WHEEL[(WHEEL.indexOf(cells[r][c]) - (n - at) + WHEEL.length * 2) % WHEEL.length];
  };
  return (
    <span className="cells" aria-hidden="true" style={{ '--cols': cols } as CSSProperties}>
      {cells.map((line, r) => (
        <span className="cl" key={r}>
          {line.map((_, c) => {
            const at = Math.min(tick, turns(r, c)), now = leaf(r, c, at), was = leaf(r, c, at - 1), turning = at > 0 && tick <= turns(r, c);
            const lit = accent && accent.test(lines[r].slice(c, c + 1)) ? ' lit' : '';
            return (
              <span className={'cell' + lit} key={c}>
                <i className="up"><b>{now}</b></i>
                <i className="dn"><b>{turning ? was : now}</b></i>
                {turning && <i className="up fold" key={'f' + at}><b>{was}</b></i>}
                {turning && <i className="dn land" key={'l' + at}><b>{now}</b></i>}
              </span>
            );
          })}
        </span>
      ))}
    </span>
  );
}
