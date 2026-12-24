import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Store } from '../lib/store';
import { useStore } from '../lib/store';
import { BUSIEST_MONTH, MONTHS_LONG, MONTH_COUNTS, START, DAY, TODAY } from '../lib/models';

const monthAt = (t: number) => new Date(START + Math.round(t) * DAY).getUTCMonth();

/** The platform sign: which month the ride is passing, and how busy it was. */
export function StationSign({ store }: { store: Store }) {
  useStore(store);
  const [month, setMonth] = useState(() => monthAt(store.T));
  useEffect(() => store.onTime((t) => setMonth(monthAt(t))), [store]);
  if (store.ui.view !== 'ride' || store.ui.film || store.ui.no3d) return null;
  const max = Math.max(...MONTH_COUNTS);
  return (
    <div className="sign" aria-hidden="true">
      <div className="sign-k" key={'k' + month}>{month === BUSIEST_MONTH ? 'Busiest month' : month === monthAt(TODAY) ? 'Now arriving' : 'Passing through'}</div>
      <div className="sign-m" key={'m' + month}>
        {[...MONTHS_LONG[month]].map((c, i) => <span key={i} style={{ '--i': i } as CSSProperties}>{c}</span>)}
      </div>
      <div className="sign-row">
        <b key={'n' + month}>{MONTH_COUNTS[month]}</b>
        <span>releases</span>
        <span className="sign-bars">
          {MONTH_COUNTS.map((n, i) => <i key={i} className={i === month ? 'on' : ''} style={{ height: Math.max(12, (n / max) * 100) + '%' }} />)}
        </span>
      </div>
    </div>
  );
}
