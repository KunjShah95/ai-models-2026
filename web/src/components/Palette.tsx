import { useEffect, useState } from 'react';
import type { Store } from '../lib/store';
import { useStore } from '../lib/store';
import { BY_DATE, LABS, LAB_BY_KEY, labColor, makerName, shortDate } from '../lib/models';
import { Modal } from './Modal';
import { IconSearch } from './Icons';

interface Item {
  id: string;
  label: string;
  hint: string;
  color?: string;
  run: () => void;
}

const NEWEST = [...BY_DATE].reverse();

function items(store: Store, q: string): Item[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (s: string) => words.every((w) => s.toLowerCase().includes(w));
  const close = () => store.overlay(null);
  const actions: Item[] = [
    { id: 'a-board', label: 'Open the arrivals board', hint: 'B', run: () => store.overlay('board') },
    { id: 'a-random', label: 'Surprise me with a station', hint: 'Random', run: () => store.visit(BY_DATE[Math.floor(Math.random() * BY_DATE.length)]) },
    { id: 'a-ride', label: 'Ride view', hint: '1', run: () => { close(); store.setView('ride'); } },
    { id: 'a-map', label: 'Map view', hint: '2', run: () => { close(); store.setView('map'); } },
    { id: 'a-ring', label: 'Ring view', hint: '3', run: () => { close(); store.setView('ring'); } },
    { id: 'a-list', label: 'Show the full list', hint: 'List', run: () => { close(); if (!store.ui.listOpen) store.toggleList(); } },
    { id: 'a-theme', label: 'Switch light or dark', hint: 'Theme', run: () => { close(); store.toggleTheme(); } },
    { id: 'a-film', label: 'Watch the one-minute film', hint: 'Film', run: () => { close(); store.scene?.startFilm(); } },
    { id: 'a-reset', label: 'Clear all filters', hint: 'Filters', run: () => { close(); store.resetFilters(); } },
  ];
  const models: Item[] = NEWEST.filter((m) => hit(`${m.name} ${makerName(m)} ${m.makes.join(' ')}`)).slice(0, words.length ? 30 : 5).map((m) => ({
    id: 'm-' + m.id, label: m.name, hint: `${makerName(m)} · ${shortDate(m.day)}`, color: labColor(LAB_BY_KEY[m.lab]), run: () => store.visit(m),
  }));
  if (!words.length) return [...models, ...actions];
  const labs: Item[] = LABS.filter((l) => hit(l.name)).map((l) => ({
    id: 'l-' + l.key, label: `Show only ${l.name}`, hint: 'Line', color: labColor(l),
    run: () => { close(); store.setFilters({ ...store.filters, labs: new Set([l.key]) }); store.closePanel(); },
  }));
  return [...labs, ...models, ...actions.filter((a) => hit(a.label))];
}

function Search({ store }: { store: Store }) {
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const list = items(store, q);
  const cur = Math.min(at, list.length - 1);
  useEffect(() => {
    document.getElementById('opt-' + list[cur]?.id)?.scrollIntoView({ block: 'nearest' });
  }, [cur, q]);
  return (
    <>
      <div className="pal-in">
        <IconSearch />
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="pal-list"
          aria-activedescendant={list[cur] ? 'opt-' + list[cur].id : undefined}
          aria-label="Search models, labs and actions"
          placeholder="Where to? A model, a lab, an action"
          autoComplete="off"
          spellCheck={false}
          value={q}
          onChange={(e) => { setQ(e.target.value); setAt(0); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setAt((cur + 1) % Math.max(1, list.length)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((cur - 1 + list.length) % Math.max(1, list.length)); }
            else if (e.key === 'Enter') { e.preventDefault(); list[cur]?.run(); }
          }}
        />
        <kbd>Esc</kbd>
      </div>
      {!list.length && <p className="empty">Nothing matches “{q}”. Try a lab name such as Mistral, or a skill such as video.</p>}
      <ul className="pal-list" id="pal-list" role="listbox" aria-label="Results">
        {list.map((it, i) => (
          <li key={it.id} id={'opt-' + it.id} role="option" aria-selected={i === cur} onPointerMove={() => i !== cur && setAt(i)} onClick={it.run}>
            <i style={it.color ? { background: it.color } : undefined} />
            <span>{it.label}</span>
            <small>{it.hint}</small>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Palette({ store }: { store: Store }) {
  useStore(store);
  return (
    <Modal open={store.ui.paletteOpen} onClose={() => store.overlay(null)} className="palette" label="Search">
      <Search store={store} />
    </Modal>
  );
}
