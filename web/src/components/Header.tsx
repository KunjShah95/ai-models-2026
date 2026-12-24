import { useLayoutEffect, useRef, useState } from 'react';
import type { Store } from '../lib/store';
import { useStore } from '../lib/store';
import { ACCESS_COUNTS, MAKER_COUNT, RANGE_LABEL, RELEASES } from '../lib/models';
import type { View } from '../types';
import { IconBoard, IconFilm, IconFilter, IconList, IconMoon, IconSearch, IconSun, Mark } from './Icons';

const VIEWS: { k: View; name: string }[] = [
  { k: 'ride', name: 'Ride' },
  { k: 'map', name: 'Map' },
  { k: 'ring', name: 'Ring' },
];

function ViewSwitch({ store }: { store: Store }) {
  useStore(store);
  const seg = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState({ w: 0, x: 0 });
  useLayoutEffect(() => {
    const el = seg.current;
    if (!el) return;
    const update = () => {
      const on = el.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
      if (on) setThumb({ w: on.offsetWidth, x: on.offsetLeft });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    document.fonts?.ready.then(update).catch(() => {});
    return () => ro.disconnect();
  }, [store.ui.view]);
  return (
    <div className={'seg' + (thumb.w ? ' ready' : '')} ref={seg} role="group" aria-label="View">
      <span className="thumb" aria-hidden="true" style={{ width: thumb.w, transform: `translateX(${thumb.x}px)` }} />
      {VIEWS.map((v) => (
        <button key={v.k} data-view={v.k} aria-pressed={store.ui.view === v.k} onClick={() => store.setView(v.k)}>
          {v.name}
        </button>
      ))}
    </div>
  );
}

export function Header({ store }: { store: Store }) {
  useStore(store);
  const themeBtn = useRef<HTMLButtonElement>(null);
  const dark = store.ui.theme === 'dark';
  return (
    <header className="top">
      <div className="brand">
        <Mark />
        <div className="brand-text">
          <h1>
            Every AI model released in 2026<span className="h1x">, on one map</span>
          </h1>
          <p id="stats">
            {RELEASES.length} releases from {MAKER_COUNT} labs
            <span className="sx">
              : {ACCESS_COUNTS.closed} closed, {ACCESS_COUNTS['open-weights']} open weights, {ACCESS_COUNTS['open-source']} open source. {RANGE_LABEL}.
            </span>
          </p>
        </div>
      </div>
      <ViewSwitch store={store} />
      <div className="actions">
        <button className="tbtn search-btn" id="searchBtn" aria-label="Search models and actions" onClick={() => store.overlay('palette')}>
          <IconSearch />
          <span className="lbl">Search</span>
          <kbd className="lbl">{/Mac|iP(hone|ad)/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        <button className="tbtn" id="boardBtn" aria-label={store.fresh.size ? `Arrivals board, ${store.fresh.size} new` : 'Arrivals board'} onClick={() => store.overlay('board')}>
          <IconBoard />
          <span className="lbl">Arrivals</span>
          <span className={'n' + (store.fresh.size ? ' on' : '')}>{store.fresh.size || ''}</span>
        </button>
        <button className="tbtn" id="listBtn" aria-pressed={store.ui.listOpen} aria-controls="list" onClick={() => store.toggleList()}>
          <IconList />
          <span className="lbl">List</span>
        </button>
        <button className="tbtn" id="filtersBtn" aria-pressed={store.ui.filtersOpen} aria-controls="filters" onClick={() => store.toggleFilters()}>
          <IconFilter />
          <span className="lbl">Filters</span>
          <span className={'n' + (store.activeFilterCount() > 0 ? ' on' : '')} id="fcount">{store.activeFilterCount() || ''}</span>
        </button>
        <button className="tbtn wide" id="filmBtn" aria-label="Watch the film: the year in one minute" onClick={() => store.scene?.startFilm()}>
          <IconFilm />
          <span className="lbl">Film</span>
        </button>
        <button
          className="tbtn icon"
          id="themeBtn"
          ref={themeBtn}
          aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
          onClick={() => store.toggleTheme()}
        >
          {dark ? <IconSun /> : <IconMoon />}
        </button>
      </div>
    </header>
  );
}
