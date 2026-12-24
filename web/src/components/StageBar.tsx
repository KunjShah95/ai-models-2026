import type { ReactNode } from 'react';
import { pick, type Store } from '../lib/store';
import { useStore } from '../lib/store';
import { ACCESS, ACCESS_KEYS, LABS, MAKES, MONTHS, RELEASES, VER, VER_KEYS, labColor } from '../lib/models';
import { IconClose, IconFilter, IconKey } from './Icons';
import { MapDepth } from './LineMap';
import { ListOrder } from './ListPanel';

interface Token { id: string; label: string; mark?: ReactNode; off: () => void }

/** Up to three picks are named one by one; more than that is summed up in a single chip. */
function tokens<T>(id: string, all: readonly T[], on: Set<T>, name: (k: T) => string, plural: string, set: (s: Set<T>) => void, mark?: (k: T) => ReactNode): Token[] {
  if (on.size === all.length) return [];
  const picked = all.filter((k) => on.has(k));
  if (picked.length > 3) return [{ id, label: `${picked.length} ${plural}`, off: () => set(new Set(all)) }];
  return picked.map((k) => ({ id: id + String(k), label: name(k), mark: mark?.(k), off: () => set(pick(on, k, all)) }));
}

/** Always says what is on screen: how many releases, which filters are on, and how to undo them. */
export function StageBar({ store }: { store: Store }) {
  useStore(store);
  const f = store.filters;
  const put = (patch: Partial<typeof f>) => store.setFilters({ ...f, ...patch });
  const chips: Token[] = [
    ...(f.q ? [{ id: 'q', label: `“${f.q}”`, off: () => put({ q: '' }) }] : []),
    ...tokens('l', LABS.map((l) => l.key), f.labs, (k) => LABS.find((l) => l.key === k)!.name, 'labs', (labs) => put({ labs }),
      (k) => <i style={{ background: labColor(LABS.find((l) => l.key === k)!) }} />),
    ...tokens('a', ACCESS_KEYS, f.access, (k) => ACCESS[k].name, 'access types', (access) => put({ access })),
    ...tokens('m', MAKES.map((m) => m.k), f.mods, (k) => MAKES.find((m) => m.k === k)!.name, 'types', (mods) => put({ mods })),
    ...tokens('t', MONTHS.map((_, i) => i), f.months, (i) => MONTHS[i], 'months', (months) => put({ months })),
    ...tokens('v', VER_KEYS, f.ver, (k) => VER[k].short, 'sources', (ver) => put({ ver })),
  ];
  const n = store.visibleCount(), active = store.activeFilterCount();
  return (
    <>
      <div className="stagebar">
        <button className="fbtn" id="filtersBtn" aria-expanded={store.ui.filtersOpen} aria-controls="filters" onClick={() => store.toggleFilters()}>
          <IconFilter />Filters
          {active > 0 && <span className="n" id="fcount">{active}</span>}
        </button>
        <p className="count" role="status">
          {active ? <><b>{n}</b> of {RELEASES.length} releases</> : <><b>{RELEASES.length}</b> releases</>}
        </p>
        {chips.length > 0 && (
          <div className="active" role="group" aria-label="Active filters">
            {chips.map((c) => (
              <button key={c.id} aria-label={`Remove filter ${c.label}`} onClick={c.off}>{c.mark}{c.label}<IconClose /></button>
            ))}
            <button className="clear" onClick={() => store.resetFilters()} aria-label="Clear all filters">Clear all</button>
          </div>
        )}
        {store.mapShown() ? <MapDepth store={store} /> : store.ui.listOpen ? <ListOrder store={store} /> : !store.ui.keyOpen && (
          <button className="fbtn keybtn" id="keyBtn" onClick={() => store.setKeyOpen(true)}><IconKey /><span>How to read this</span></button>
        )}
      </div>
      {n === 0 && !store.ui.listOpen && (
        <div className="none">
          <h2>No releases match</h2>
          <p>Try removing one of the filters above.</p>
          <button className="primary" onClick={() => store.resetFilters()}>Clear all filters</button>
        </div>
      )}
    </>
  );
}
