import { useState } from 'react';
import type { CSSProperties } from 'react';
import type { Store } from '../lib/store';
import { useStore } from '../lib/store';
import { BY_DATE, LAB_BY_KEY, labColor, makerName, shortDate } from '../lib/models';
import { IconArrowRight, IconClose } from './Icons';

const NEWEST = BY_DATE.slice(-3).reverse();

/** The three newest releases. Only in the ride, which leaves from January: on the map they are already in sight. */
export function Latest({ store }: { store: Store }) {
  useStore(store);
  const [gone, setGone] = useState(false);
  const u = store.ui;
  if (gone || u.view !== 'ride' || u.film || u.listOpen || u.panelOpen || u.playing || u.no3d) return null;
  return (
    <aside className="latest" aria-label="Latest releases">
      <header>
        <h2>Latest releases</h2>
        <button className="x" aria-label="Hide latest releases" onClick={() => setGone(true)}><IconClose /></button>
      </header>
      <ol>
        {NEWEST.map((m) => (
          <li key={m.id} style={{ '--c': labColor(LAB_BY_KEY[m.lab]) } as CSSProperties}>
            <button onClick={() => store.visit(m)}>
              <span className="n">{m.name}<small>{makerName(m)}, {shortDate(m.day)}</small></span>
              <IconArrowRight />
            </button>
          </li>
        ))}
      </ol>
    </aside>
  );
}
