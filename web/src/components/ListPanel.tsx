import { memo, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Access, Release } from '../types';
import { glide, isNarrow, pick, useStore, type Store } from '../lib/store';
import { ACCESS, ACCESS_KEYS, BY_DATE, LABS, LAB_BY_KEY, MAKES, MONTHS, MONTHS_LONG, OPEN_COUNT, RELEASES, inkOn, labColor, makerName, monthOf, shortDate } from '../lib/models';
import { lanesOf, laneColor } from '../lib/linemap';
import { IconClose, IconSearch, IconStar, SHAPE_SVG } from './Icons';

const Glyph = ({ html }: { html: string }) => <svg viewBox="0 0 14 14" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
const MAKE_KEYS = MAKES.map((m) => m.k);
const OPEN: Access[] = ['open-weights', 'open-source'];
const MAKE_COUNT = Object.fromEntries(MAKES.map((m) => [m.k, RELEASES.filter((r) => r.makes.includes(m.k)).length]));
const dateOf = (m: Release) => (m.monthOnly ? MONTHS[monthOf(m.day)] : shortDate(m.day));
const makesOf = (m: Release) => m.makes.map((k) => MAKES.find((x) => x.k === k)?.name).join(', ').replace(/, ./g, (s) => s.toLowerCase());

/** One stretch of the list: a month, or a lab. */
interface Group { key: string; name: string; short: string; color?: string; rows: Release[] }

function groups(by: 'date' | 'lab', items: Release[]): Group[] {
  // Newest first: a returning visitor wants what's new at the top.
  if (by === 'date') {
    return MONTHS_LONG.map((name, i) => ({ key: 'm' + i, name, short: MONTHS[i], rows: items.filter((m) => monthOf(m.day) === i).reverse() }))
      .filter((g) => g.rows.length).reverse();
  }
  const { major, minor } = lanesOf(items, BY_DATE);
  return [...major, ...minor].map((l) => ({ key: l.key, name: l.name, short: l.minor && !l.maker ? 'Smaller labs' : l.name, color: laneColor(l), rows: [...l.items].reverse() }));
}

/** One release: a stop on the line, drawn with the same marks as the map. */
const Row = memo(function Row({ m, same, sel, saved, byLab, onPick }: { m: Release; same: boolean; sel: boolean; saved: boolean; byLab: boolean; onPick: (m: Release) => void }) {
  return (
    <li>
      <button className={`lrow t${m.tier}${m.access === 'closed' ? '' : ' open'}${same ? ' same' : ''}`} data-row={m.slug} style={{ '--c': labColor(LAB_BY_KEY[m.lab]) } as CSSProperties}
        aria-current={sel || undefined} onClick={() => onPick(m)}>
        <span className="r-date">{dateOf(m)}</span>
        <i className="r-mark" />
        <span className="r-main">
          <b>{m.name}{saved && <IconStar filled aria-label="Saved" />}</b>
          <span className="r-sum">{m.summary}</span>
          <span className="r-sub">{byLab ? makesOf(m) : makerName(m)}{m.access !== 'closed' && <em>{ACCESS[m.access].name}</em>}</span>
        </span>
        <span className="r-lab">{makerName(m)}</span>
        <span className="r-makes">{makesOf(m)}</span>
        <span className="r-acc">{ACCESS[m.access].name}</span>
      </button>
    </li>
  );
});

/** Type a name, or tap one of the questions people come with. */
function Finder({ store }: { store: Store }) {
  const f = store.filters;
  const put = (patch: Partial<typeof f>) => store.setFilters({ ...f, ...patch });
  const open = f.access.size === 2 && !f.access.has('closed');
  return (
    <div className="find">
      <label className="find-box">
        <IconSearch />
        <span className="sr">Find a model, lab or skill in the list</span>
        <input id="listFind" type="search" autoComplete="off" spellCheck={false} placeholder="Find a model, lab or skill" value={f.q} onChange={(e) => put({ q: e.target.value })} />
        {f.q && <button type="button" className="x" aria-label="Clear the search" onClick={() => put({ q: '' })}><IconClose /></button>}
      </label>
      <div className="quick" role="group" aria-label="Quick filters">
        <button aria-pressed={open} onClick={() => put({ access: new Set(open ? ACCESS_KEYS : OPEN) })}><i className="ring" />You can download<em>{OPEN_COUNT}</em></button>
        {MAKES.map((m) => (
          <button key={m.k} aria-pressed={f.mods.size < MAKES.length && f.mods.has(m.k)} onClick={() => put({ mods: pick(f.mods, m.k, MAKE_KEYS) })}>
            <Glyph html={SHAPE_SVG[m.k]} />{m.name}<em>{MAKE_COUNT[m.k]}</em>
          </button>
        ))}
      </div>
    </div>
  );
}

/** By date or by lab. */
export function ListOrder({ store }: { store: Store }) {
  useStore(store);
  const by = store.ui.listBy;
  return (
    <div className="depth" role="group" aria-label="How to group the list">
      <button data-by="date" aria-pressed={by === 'date'} onClick={() => store.patchUI({ listBy: 'date' })}>By date</button>
      <button data-by="lab" aria-pressed={by === 'lab'} onClick={() => store.patchUI({ listBy: 'lab' })}>By lab</button>
    </div>
  );
}

export function ListPanel({ store }: { store: Store }) {
  useStore(store);
  return store.ui.listOpen ? <List store={store} /> : null;
}

function List({ store }: { store: Store }) {
  const box = useRef<HTMLDivElement>(null), toc = useRef<HTMLElement>(null);
  const [at, setAt] = useState('');
  const { sel, listBy: by, panelOpen } = store.ui;
  // Typing stays quick: the rows catch up right after the letters.
  const ids = useDeferredValue(BY_DATE.filter((m) => store.visible(m)).map((m) => m.id).join());
  const list = useMemo(() => {
    const on = new Set(ids ? ids.split(',').map(Number) : []);
    return groups(by, BY_DATE.filter((m) => on.has(m.id)));
  }, [ids, by, store.ui.theme]);
  const most = Math.max(...list.map((g) => g.rows.length), 1);
  const onPick = useRef((m: Release) => { store.stopPlay(); store.select(m, true); }).current;

  const sections = () => [...box.current!.querySelectorAll<HTMLElement>('.lgroup')];
  // The index is a column beside the list, or a bar on top of it when the list is narrow.
  const barHeight = () => (toc.current && getComputedStyle(toc.current).flexDirection === 'row' ? toc.current.offsetHeight : 0);
  const mark = () => {
    const y = box.current!.scrollTop + barHeight() + 24;
    const all = sections();
    const now = all.reduce((a, s) => (s.offsetTop <= y ? s : a), all[0]);
    setAt(now?.dataset.key || '');
  };
  const go = (key: string) => {
    const s = sections().find((x) => x.dataset.key === key);
    if (s) box.current!.scrollTo({ top: s.offsetTop - barHeight(), behavior: glide() });
  };

  const was = useRef(by);
  useLayoutEffect(() => {
    if (was.current !== by) { box.current!.scrollTop = 0; was.current = by; }
    mark();
  }, [ids, by]);

  // Keep the current entry of the index in sight.
  useEffect(() => {
    const nav = toc.current, b = nav?.querySelector<HTMLElement>('[aria-current]');
    if (!nav || !b) return;
    nav.scrollTo({ left: b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2, top: b.offsetTop - (nav.clientHeight - b.offsetHeight) / 2, behavior: glide() });
  }, [at]);

  // Arrow keys and links can open a release that is off screen.
  useEffect(() => {
    if (sel) box.current!.querySelector(`[data-row="${sel.slug}"]`)?.scrollIntoView({ block: 'nearest', behavior: glide() });
  }, [sel, by]);

  const active = store.activeFilterCount();
  return (
    <div id="list" ref={box} className={(by === 'lab' ? 'by-lab' : 'by-date') + (panelOpen && isNarrow() ? ' under-sheet' : '')} aria-label="All releases as a list" role="region" tabIndex={0} onScroll={mark}>
      <div className="lwrap">
        <Finder store={store} />
        {active > 0 && <p className="lsum"><b>{store.visibleCount()}</b> of {RELEASES.length} releases<button onClick={() => store.resetFilters()}>Clear all</button></p>}
        {!list.length ? (
          <div className="lempty">
            <h2>No releases match</h2>
            <p>{store.filters.q ? `Nothing here for “${store.filters.q}”. Check the spelling, or clear the filters.` : 'Try removing one of the filters.'}</p>
            <button className="primary" onClick={() => store.resetFilters()}>Clear all filters</button>
          </div>
        ) : (
          <div className="lcols">
            <nav className="toc" ref={toc} aria-label={by === 'date' ? 'Go to a month' : 'Go to a lab'}>
              {list.map((g) => (
                <button key={g.key} aria-current={at === g.key || undefined} style={{ '--w': g.rows.length / most, '--c': g.color } as CSSProperties} onClick={() => go(g.key)}>
                  <span>{g.short}</span><em>{g.rows.length}</em><i />
                </button>
              ))}
            </nav>
            <div className="lmain">
              {list.map((g) => (
                <section key={g.key} className="lgroup" data-key={g.key} style={g.color ? { '--c': g.color, '--on': inkOn(g.color) } as CSSProperties : undefined}>
                  <h2><b>{g.name}</b><span>{g.rows.length} {g.rows.length === 1 ? 'release' : 'releases'}</span></h2>
                  <ol>
                    {g.rows.map((m, i) => (
                      <Row key={m.id} m={m} same={i > 0 && dateOf(g.rows[i - 1]) === dateOf(m)} sel={sel === m} saved={store.saved.has(m.slug)} byLab={by === 'lab' && !!(LABS.find((l) => l.key === g.key && !l.dashed) || m.maker === g.key)} onPick={onPick} />
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
