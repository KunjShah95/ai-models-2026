import { useLayoutEffect, useRef } from 'react';
import type { Store } from '../lib/store';
import { useStore } from '../lib/store';
import { MAKER_COUNT, OPEN_COUNT, RELEASES } from '../lib/models';
import type { View } from '../types';
import { IconBoard, IconFilm, IconList, IconMap, IconMoon, IconRide, IconRing, IconSearch, IconSun, Mark } from './Icons';

const VIEWS = [
  { k: 'map', name: 'Map', Icon: IconMap, tip: 'The whole year at a glance' },
  { k: 'ride', name: '3D ride', Icon: IconRide, tip: 'Travel through the year' },
  { k: 'ring', name: 'Year ring', Icon: IconRing, tip: 'The year as a clock' },
  { k: 'list', name: 'List', Icon: IconList, tip: 'Every release as a table' },
] as const;

/** Four ways to see the same releases, in one place. */
function ViewTabs({ store }: { store: Store }) {
  const now = store.ui.listOpen ? 'list' : store.ui.view;
  const nav = useRef<HTMLElement>(null);
  // The lit plate slides to the view you picked.
  useLayoutEffect(() => {
    const el = nav.current!;
    const place = () => {
      const b = el.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (b) { el.style.setProperty('--x', b.offsetLeft + 'px'); el.style.setProperty('--w', b.offsetWidth + 'px'); }
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, [now]);
  return (
    <nav className="views" aria-label="View" ref={nav}>
      {VIEWS.map(({ k, name, Icon, tip }) => (
        <button
          key={k}
          data-view={k}
          id={k === 'list' ? 'listBtn' : undefined}
          title={tip}
          aria-pressed={now === k}
          disabled={store.ui.no3d && (k === 'ride' || k === 'ring')}
          onClick={() => {
            store.setListOpen(k === 'list');
            if (k !== 'list') store.setView(k as View);
          }}
        >
          <Icon />
          <span>{name}</span>
        </button>
      ))}
    </nav>
  );
}

export function Header({ store }: { store: Store }) {
  useStore(store);
  const dark = store.ui.theme === 'dark';
  return (
    <header className="top">
      <div className="brand">
        <button className="home" aria-label="Back to the opening" title="Back to the opening" disabled={store.ui.no3d} onClick={() => store.openStage()}><Mark /></button>
        <div className="brand-text">
          <h1>
            <span className="h1-long">Every AI model released in 2026</span>
            <span className="h1-short">AI models of 2026</span>
          </h1>
          <p id="stats">
            {RELEASES.length} releases, {MAKER_COUNT} labs<span className="sx">, {OPEN_COUNT} you can download</span>
          </p>
        </div>
      </div>
      <ViewTabs store={store} />
      <div className="actions">
        <button className="search-btn" id="searchBtn" aria-label="Search models, labs and skills" onClick={() => store.overlay('palette')}>
          <IconSearch />
          <span className="lbl">Search models</span>
          <kbd className="lbl">/</kbd>
        </button>
        <button className="tbtn" id="boardBtn" aria-label={store.fresh.size ? `What’s new, ${store.fresh.size} since your last visit` : 'What’s new'} onClick={() => store.overlay('board')}>
          <IconBoard />
          <span className="lbl">What’s new</span>
          {store.fresh.size > 0 && <span className="n">{store.fresh.size}</span>}
        </button>
        <button className="tbtn" id="filmBtn" aria-label="Watch the film: the year in one minute" title="The year in one minute" disabled={store.ui.no3d} onClick={() => store.scene?.startFilm()}>
          <IconFilm />
          <span className="lbl">Film</span>
        </button>
        <button className="tbtn icon" id="themeBtn" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} title={dark ? 'Light theme' : 'Dark theme'} onClick={() => store.toggleTheme()}>
          {dark ? <IconSun /> : <IconMoon />}
        </button>
      </div>
    </header>
  );
}
