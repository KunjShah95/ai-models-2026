import type { CSSProperties } from 'react';
import { pick, type Store } from '../lib/store';
import { useStore } from '../lib/store';
import {
  ACCESS, ACCESS_COUNTS, ACCESS_KEYS, BUSIEST_MONTH, LABS, BY_DATE, LAB_BY_KEY, MAKER_COUNT, MAKES, MONTHS, MONTHS_LONG, MONTH_COUNTS, OPEN_COUNT, RELEASES, labColor, makerName, monthOf, shortDate,
} from '../lib/models';
import { ACC_SVG, IconStar, SHAPE_SVG } from './Icons';

const Glyph = ({ html }: { html: string }) => <svg viewBox="0 0 14 14" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;

const ALL_MONTHS = MONTHS.map((_, i) => i);
const TOP_LABS = LABS.filter((l) => !l.dashed).map((l) => ({ l, n: RELEASES.filter((m) => m.lab === l.key).length })).sort((a, b) => b.n - a.n).slice(0, 6);
const WAFFLE = [...ACCESS_KEYS].reverse().flatMap((k) => Array.from({ length: ACCESS_COUNTS[k] || 0 }, () => k));

/** The year in four pictures. Each one is also a filter. */
function Year({ store }: { store: Store }) {
  const f = store.filters;
  const put = (patch: Partial<typeof f>) => store.setFilters({ ...f, ...patch });
  const peak = MONTH_COUNTS[BUSIEST_MONTH];
  return (
    <div className="bento">
      <section className="tile t-months">
        <h2><b>{RELEASES.length}</b> releases, and {MONTHS_LONG[BUSIEST_MONTH]} was the busiest month</h2>
        <div className="cols" role="group" aria-label="Releases per month. Pick a month to filter the list">
          {MONTH_COUNTS.map((n, i) => (
            <button key={i} className={i === BUSIEST_MONTH ? 'peak' : ''} style={{ '--h': n / peak, '--i': i } as CSSProperties}
              aria-label={`${MONTHS_LONG[i]}: ${n} releases`} aria-pressed={f.months.size < 12 && f.months.has(i)} onClick={() => put({ months: pick(f.months, i, ALL_MONTHS) })}>
              <em>{n}</em><i /><span>{MONTHS[i]}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="tile t-labs">
        <h2>Who shipped the most, of <b>{MAKER_COUNT}</b> labs</h2>
        <div className="hbars" role="group" aria-label="Releases per lab. Pick a lab to filter the list">
          {TOP_LABS.map(({ l, n }, i) => (
            <button key={l.key} style={{ '--w': n / TOP_LABS[0].n, '--c': labColor(l), '--i': i } as CSSProperties} aria-label={`${l.name}: ${n} releases`}
              aria-pressed={f.labs.size < LABS.length && f.labs.has(l.key)} onClick={() => put({ labs: pick(f.labs, l.key, LABS.map((x) => x.key)) })}>
              <span>{l.name}</span><i><u /></i><em>{n}</em>
            </button>
          ))}
        </div>
      </section>
      <section className="tile t-open">
        <h2><b>{OPEN_COUNT}</b> you can download</h2>
        <div className="waffle" aria-hidden="true">{WAFFLE.map((k, i) => <i key={i} className={k} />)}</div>
        <ul className="wkey">
          {[...ACCESS_KEYS].reverse().map((k) => (
            <li key={k}><button aria-pressed={f.access.size < 3 && f.access.has(k)} onClick={() => put({ access: pick(f.access, k, ACCESS_KEYS) })}><i className={k} />{ACCESS[k].name}<em>{ACCESS_COUNTS[k]}</em></button></li>
          ))}
        </ul>
      </section>
      <section className="tile t-makes">
        <h2>What they make</h2>
        <ul>
          {MAKES.map((m) => (
            <li key={m.k}><button aria-pressed={f.mods.size < MAKES.length && f.mods.has(m.k)} onClick={() => put({ mods: pick(f.mods, m.k, MAKES.map((x) => x.k)) })}>
              <Glyph html={SHAPE_SVG[m.k]} />{m.name}<em>{RELEASES.filter((r) => r.makes.includes(m.k)).length}</em>
            </button></li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function ListPanel({ store }: { store: Store }) {
  useStore(store);
  if (!store.ui.listOpen) return null;
  // Newest first: a returning visitor wants what's new at the top.
  const months = MONTHS_LONG.map((name, mo) => ({ name, mo, rows: BY_DATE.filter((m) => monthOf(m.day) === mo && store.visible(m)).reverse() }))
    .filter((g) => g.rows.length).reverse();
  return (
    <div id="list" className="lscroll" aria-label="All releases as a list" role="region" tabIndex={0}>
      <div className="lwrap">
        {store.ui.no3d && <p className="note">The 3D map cannot run in this browser, so here is the full list.</p>}
        <Year store={store} />
        {!months.length && (
          <div className="lempty">
            <h2>No releases match</h2>
            <p>Try removing one of the filters above.</p>
            <button className="primary" onClick={() => store.resetFilters()}>Clear all filters</button>
          </div>
        )}
        {months.map((g) => (
          <section key={g.mo}>
            <h3>{g.name}<span>{g.rows.length}</span></h3>
            {g.rows.map((m) => (
              <button key={m.id} className="lrow" aria-current={store.ui.sel === m || undefined} onClick={() => store.select(m, true)}>
                <span className="d">{m.monthOnly ? MONTHS[g.mo] : shortDate(m.day)}</span>
                <i style={{ background: labColor(LAB_BY_KEY[m.lab]) }} />
                <span className="nm"><b>{m.name}</b>{store.saved.has(m.slug) && <IconStar filled aria-label="Saved" />}<small>{makerName(m)}</small></span>
                <span className="mk">{m.makes.map((k) => MAKES.find((x) => x.k === k)?.name).join(', ').replace(/, ./g, (s) => s.toLowerCase())}</span>
                <span className={'ac ' + m.access}><Glyph html={ACC_SVG[m.access]} />{ACCESS[m.access].name}</span>
              </button>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
