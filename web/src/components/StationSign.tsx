import { useEffect, useState } from 'react';
import type { Store } from '../lib/store';
import { useStore } from '../lib/store';
import { BUSIEST_MONTH, MONTHS_LONG, MONTH_COUNTS, START, DAY } from '../lib/models';

const monthAt = (t: number) => new Date(START + Math.round(t) * DAY).getUTCMonth();

/** The platform sign: which month the ride is passing, and how busy it was. */
export function StationSign({ store }: { store: Store }) {
  useStore(store);
  const [month, setMonth] = useState(() => monthAt(store.T));
  useEffect(() => store.onTime((t) => setMonth(monthAt(t))), [store]);
  const u = store.ui;
  if (u.view !== 'ride' || u.film || u.no3d || u.listOpen) return null;
  return (
    <div className="sign" aria-hidden="true">
      <b key={month}>{MONTHS_LONG[month]}</b>
      <span>{MONTH_COUNTS[month]} releases{month === BUSIEST_MONTH ? ', the busiest month' : ''}</span>
    </div>
  );
}
