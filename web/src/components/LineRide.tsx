import type { CSSProperties } from 'react';
import type { Release } from '../types';
import type { Store } from '../lib/store';
import { BY_DATE, LAB_BY_KEY, fmtDate, makerName, shortDate } from '../lib/models';

/** A strip of the maker's own line, two stops either side of this one. */
export function LineRide({ store, m }: { store: Store; m: Release }) {
  const line = BY_DATE.filter((x) => (m.lab === 'others' ? makerName(x) === makerName(m) : x.lab === m.lab));
  if (line.length < 2) return null;
  const at = line.indexOf(m);
  const from = Math.max(0, Math.min(at - 2, line.length - 5));
  const stops = line.slice(from, from + 5);
  return (
    <div className="psec rise" style={{ '--i': 3 } as CSSProperties}>
      <h3>{m.lab === 'others' ? makerName(m) : LAB_BY_KEY[m.lab].name} line, stop {at + 1} of {line.length}</h3>
      <ol className={'ride' + (from > 0 ? ' more-up' : '') + (from + 5 < line.length ? ' more-down' : '')}>
        {stops.map((s, i) => {
          const prev = line[from + i - 1];
          const gap = prev ? s.day - prev.day : 0;
          return (
            <li key={s.id} className={s === m ? 'here' : ''}>
              <button aria-current={s === m ? 'step' : undefined} title={fmtDate(s)} onClick={() => s !== m && store.visit(s)}>
                <span className="n">{s.name}</span>
                <span className="d">{shortDate(s.day)}{gap > 0 && <em>+{gap}d</em>}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
