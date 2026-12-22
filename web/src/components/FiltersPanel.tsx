import type { ReactNode } from 'react';
import type { Access, Checked, Make } from '../types';
import type { Store } from '../lib/store';
import { useStore } from '../lib/store';
import { ACCESS, ACCESS_KEYS, LABS, MAKES, MONTHS, MONTH_COUNTS, RELEASES, VER, VER_KEYS, labColor } from '../lib/models';
import { ACC_SVG, IconClose, IconSearch, SHAPE_SVG } from './Icons';

function Chip({ label, pressed, icon, onClick, extraClass, data }: { label: ReactNode; pressed: boolean; icon?: ReactNode; onClick: () => void; extraClass?: string; data?: Record<string, string> }) {
  return (
    <button type="button" className={'chip' + (extraClass ? ' ' + extraClass : '')} aria-pressed={pressed} onClick={onClick} {...data}>
      {icon}
      <span>{label}</span>
    </button>
  );
}

function Swatch({ color, dashed }: { color: string; dashed?: boolean }) {
  return <i className={'sw' + (dashed ? ' dash' : '')} style={{ background: color, color }} />;
}

function ShapeIcon({ k }: { k: Make }) {
  return <svg viewBox="0 0 14 14" aria-hidden="true" dangerouslySetInnerHTML={{ __html: SHAPE_SVG[k] }} />;
}

function AccIcon({ k }: { k: Access }) {
  return <svg viewBox="0 0 14 14" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ACC_SVG[k] }} />;
}

export function FiltersPanel({ store }: { store: Store }) {
  useStore(store);
  const f = store.filters;
  const open = store.ui.filtersOpen;
  const allLabs = f.labs.size === LABS.length;

  const toggleLab = (k: string) => {
    const labs = new Set(f.labs);
    labs.has(k) ? labs.delete(k) : labs.add(k);
    store.setFilters({ ...f, labs });
  };
  const toggleMod = (k: Make) => {
    const mods = new Set(f.mods);
    mods.has(k) ? mods.delete(k) : mods.add(k);
    store.setFilters({ ...f, mods });
  };
  const toggleAcc = (k: Access) => {
    const access = new Set(f.access);
    access.has(k) ? access.delete(k) : access.add(k);
    store.setFilters({ ...f, access });
  };
  const toggleVer = (k: Checked) => {
    const ver = new Set(f.ver);
    ver.has(k) ? ver.delete(k) : ver.add(k);
    store.setFilters({ ...f, ver });
  };

  const allMonths = f.months.size === 12;
  const maxMonth = Math.max(...MONTH_COUNTS);
  const toggleMonth = (i: number) => {
    // From "all months", a click means "only this month"; after that, clicks add or remove months.
    const months = f.months.size === 12 ? new Set<number>() : new Set(f.months);
    months.has(i) ? months.delete(i) : months.add(i);
    if (months.size === 0) for (let k = 0; k < 12; k++) months.add(k);
    store.setFilters({ ...f, months });
  };

  return (
    <aside id="filters" className={open ? '' : 'closed'} aria-label="Filters" aria-hidden={!open}>
      <div className="fhead">
        <h2>Filters</h2>
        <button className="x" id="filtersClose" aria-label="Close filters" onClick={() => store.setFiltersOpen(false)}>
          <IconClose />
        </button>
      </div>
      <div className="search-wrap">
        <IconSearch className="search-ic" />
        <label className="sr" htmlFor="q">Search models</label>
        <input id="q" className="search" type="search" placeholder="Search models, labs, skills" autoComplete="off" value={f.q} onChange={(e) => store.setFilters({ ...f, q: e.target.value.trim().toLowerCase() })} />
        <kbd className="search-kbd">/</kbd>
      </div>

      <div className="fgroup">
        <h3>
          Labs
          <button onClick={() => {
            const labs = allLabs ? new Set<string>() : new Set(LABS.map((l) => l.key));
            store.setFilters({ ...f, labs });
          }}>{allLabs ? 'Hide all' : 'Show all'}</button>
        </h3>
        <div className="chips" id="labChips">
          {LABS.map((l) => (
            <Chip key={l.key} label={<>{l.name} {RELEASES.filter((m) => m.lab === l.key).length}</>} pressed={f.labs.has(l.key)} icon={<Swatch color={labColor(l)} dashed={l.dashed} />} onClick={() => toggleLab(l.key)} />
          ))}
        </div>
      </div>

      <div className="fgroup">
        <h3>What it makes</h3>
        <div className="chips" id="modChips">
          {MAKES.map((m) => (
            <Chip key={m.k} label={m.name} pressed={f.mods.has(m.k)} icon={<ShapeIcon k={m.k} />} onClick={() => toggleMod(m.k)} />
          ))}
        </div>
      </div>

      <div className="fgroup">
        <h3>
          Month
          <button onClick={() => store.setFilters({ ...f, months: allMonths ? new Set() : new Set(MONTHS.map((_, i) => i)) })}>
            {allMonths ? 'Hide all' : 'Show all'}
          </button>
        </h3>
        <div className="months-grid" id="monthChips">
          {MONTHS.map((name, i) => (
            <button key={name} className="mchip" aria-pressed={f.months.has(i)} onClick={() => toggleMonth(i)}
              aria-label={`${name}: ${MONTH_COUNTS[i]} releases`}>
              <span className="mn">{name}</span>
              <span className="mc">{MONTH_COUNTS[i]}</span>
              <i style={{ transform: `scaleX(${MONTH_COUNTS[i] / maxMonth})` }} aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>

      <div className="fgroup">
        <h3>Access</h3>
        <div className="chips" id="accChips">
          {ACCESS_KEYS.map((k) => (
            <Chip key={k} label={<>{ACCESS[k].name} {RELEASES.filter((m) => m.access === k).length}</>} pressed={f.access.has(k)} icon={<AccIcon k={k} />} onClick={() => toggleAcc(k)} data={{ 'data-acc': k }} />
          ))}
        </div>
      </div>

      <div className="fgroup">
        <h3>How it was checked</h3>
        <div className="chips" id="vChips">
          {VER_KEYS.map((k) => (
            <Chip key={k} label={<>{VER[k].short} {RELEASES.filter((m) => m.checked === k).length}</>} pressed={f.ver.has(k)}
              icon={<i className="sw dot" style={{ background: VER[k].color }} />} onClick={() => toggleVer(k)} />
          ))}
        </div>
      </div>

      <button className="reset" id="reset" onClick={() => store.resetFilters()}>Clear all filters</button>

      <div className="keys" aria-hidden="true">
        <span><kbd>/</kbd> search</span>
        <span><kbd>&larr;</kbd> <kbd>&rarr;</kbd> step</span>
        <span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> views</span>
        <span><kbd>Space</kbd> play</span>
      </div>

      <div className="legend">
        <p style={{ margin: '0 0 10px' }}>
          <a href="/models/">Every release as a page</a> &middot; <a href="/data/models.csv">Data</a> &middot; <a href="/film/">Film</a>
        </p>
        <b>Reading the map.</b> Each lab is one line. Each stop is a release, placed on its date. Bigger stops are flagships. The stop&apos;s shape shows what the model mainly makes. A second dark ring means open source, and a second grey ring means open weights under a licence with limits.
      </div>
    </aside>
  );
}
