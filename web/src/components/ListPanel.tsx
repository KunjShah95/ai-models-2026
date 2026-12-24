import type { CSSProperties } from 'react';
import type { Store } from '../lib/store';
import { useStore } from '../lib/store';
import {
  ACCESS, ACCESS_COUNTS, BUSIEST_MONTH, BY_DATE, LAST_LABEL, MAKER_COUNT, MONTHS, MONTHS_LONG, MONTH_COUNTS, OPEN_COUNT, RELEASES, labColor, LAB_BY_KEY, makerName, monthOf, shortDate,
} from '../lib/models';

function Donut({ value, total }: { value: number; total: number }) {
  const pct = Math.round((value / total) * 100);
  return (
    <div className="donut" style={{ '--p': pct, '--c': 'var(--accent)' } as CSSProperties} role="img" aria-label={`${pct}% can be downloaded`}>
      <b>{pct}%</b>
    </div>
  );
}

function Spark() {
  const max = Math.max(...MONTH_COUNTS);
  return (
    <div className="spark" aria-hidden="true">
      {MONTH_COUNTS.map((n, i) => (
        <i key={i} style={{ height: `${Math.max(8, (n / max) * 100)}%`, background: i === BUSIEST_MONTH ? 'var(--accent)' : 'color-mix(in srgb, var(--ink) 26%, transparent)' }} />
      ))}
    </div>
  );
}

function Bento() {
  const latest = BY_DATE[BY_DATE.length - 1];
  return (
    <div className="bento">
      <div className="bento-tile wide">
        <span className="b-k">Releases</span>
        <b className="b-n">{RELEASES.length}</b>
        <span className="b-s">{MAKER_COUNT} labs, one line each</span>
      </div>
      <div className="bento-tile">
        <span className="b-k">Downloadable</span>
        <div className="b-row"><Donut value={OPEN_COUNT} total={RELEASES.length} /><span className="b-s">{ACCESS_COUNTS['open-source']} open source<br />{ACCESS_COUNTS['open-weights']} open weights</span></div>
      </div>
      <div className="bento-tile">
        <span className="b-k">Busiest month</span>
        <b className="b-n sm">{MONTHS_LONG[BUSIEST_MONTH]}</b>
        <Spark />
      </div>
      <div className="bento-tile">
        <span className="b-k">Latest</span>
        <b className="b-n sm">{shortDate(latest.day)}</b>
        <span className="b-s">Data through {LAST_LABEL}</span>
      </div>
    </div>
  );
}

export function ListPanel({ store }: { store: Store }) {
  useStore(store);
  if (!store.ui.listOpen) return null;
  // Newest first: a returning visitor wants what's new at the top.
  const rows = BY_DATE.filter((m) => store.visible(m)).reverse();
  let cur = -1;
  return (
    <div id="list" aria-label="All releases as a list" role="region">
      {store.ui.no3d && <p className="note">3D is not available in this browser, so here is the full list.</p>}
      <Bento />
      <div className="lscroll" aria-hidden={false}>
        {!rows.length && <p className="lempty">No releases match these filters.</p>}
        {rows.map((m) => {
          const mo = monthOf(m.day);
          const header = mo !== cur ? <h3 key={'h' + m.id}>{MONTHS_LONG[mo]}</h3> : null;
          if (mo !== cur) cur = mo;
          return (
            <div key={m.id}>
              {header}
              <button className="lrow" onClick={() => store.visit(m)}>
                <span className="d">{m.monthOnly ? MONTHS[mo] : shortDate(m.day)}</span>
                <span className="nm"><i style={{ background: labColor(LAB_BY_KEY[m.lab]) }} /><span>{m.name}{store.saved.has(m.slug) ? ' ★' : ''}</span></span>
                <span className="mo">{makerName(m)}{m.access !== 'closed' ? ', ' + ACCESS[m.access].name.toLowerCase() : ''}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
