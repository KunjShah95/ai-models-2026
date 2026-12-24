import type { ReactNode } from 'react';
import { pick, type Filters, type Store } from '../lib/store';
import { useStore } from '../lib/store';
import { ACCESS, ACCESS_HINT, ACCESS_KEYS, LABS, MAKES, MONTHS, MONTH_COUNTS, RELEASES, VER, VER_KEYS, labColor } from '../lib/models';
import { ACC_SVG, IconClose, SHAPE_SVG } from './Icons';

const LAB_KEYS = LABS.map((l) => l.key);
const MAKE_KEYS = MAKES.map((m) => m.k);
const MONTH_KEYS = MONTHS.map((_, i) => i);
const count = (test: (m: (typeof RELEASES)[number]) => boolean) => RELEASES.filter(test).length;
const Glyph = ({ html }: { html: string }) => <svg viewBox="0 0 14 14" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;

function Group({ title, on, onAll, children }: { title: string; on: boolean; onAll: () => void; children: ReactNode }) {
  return (
    <section className={'fgroup' + (on ? ' on' : '')}>
      <h3>{title}{on && <button onClick={onAll}>Show all</button>}</h3>
      {children}
    </section>
  );
}

export function FiltersPanel({ store }: { store: Store }) {
  useStore(store);
  const f = store.filters;
  const open = store.ui.filtersOpen;
  const put = (patch: Partial<Filters>) => store.setFilters({ ...f, ...patch });
  const maxMonth = Math.max(...MONTH_COUNTS);
  // In the resting state nothing is marked as picked, so a mark always means "you chose this".
  const some = { labs: f.labs.size < LAB_KEYS.length, mods: f.mods.size < MAKE_KEYS.length, access: f.access.size < 3, months: f.months.size < 12, ver: f.ver.size < 3 };

  return (
    <aside id="filters" className={open ? '' : 'closed'} aria-label="Filters" aria-hidden={!open} inert={!open}>
      <div className="fhead">
        <h2>Filters</h2>
        <button className="x" id="filtersClose" aria-label="Close filters" onClick={() => store.setFiltersOpen(false)}><IconClose /></button>
      </div>

      <Group title="Can I download it?" on={some.access} onAll={() => put({ access: new Set(ACCESS_KEYS) })}>
        <div className="rows" id="accChips">
          {[...ACCESS_KEYS].reverse().map((k) => (
            <button key={k} className="frow two" data-acc={k} aria-pressed={some.access && f.access.has(k)} onClick={() => put({ access: pick(f.access, k, ACCESS_KEYS) })}>
              <Glyph html={ACC_SVG[k]} />
              <span>{ACCESS[k].name}<small>{ACCESS_HINT[k]}</small></span>
              <em>{count((m) => m.access === k)}</em>
            </button>
          ))}
        </div>
      </Group>

      <Group title="Labs" on={some.labs} onAll={() => put({ labs: new Set(LAB_KEYS) })}>
        <div className="rows" id="labChips" onPointerLeave={() => store.focusLab(null)}>
          {LABS.map((l) => (
            <button key={l.key} className="frow" data-lab={l.key} aria-pressed={some.labs && f.labs.has(l.key)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && store.focusLab(l.key)}
              onFocus={(e) => e.target.matches(':focus-visible') && store.focusLab(l.key)}
              onBlur={() => store.focusLab(null)}
              onClick={() => put({ labs: pick(f.labs, l.key, LAB_KEYS) })}>
              <i className={'sw' + (l.dashed ? ' dash' : '')} style={{ color: labColor(l) }} />
              <span>{l.name}</span>
              <em>{count((m) => m.lab === l.key)}</em>
            </button>
          ))}
        </div>
      </Group>

      <Group title="What it makes" on={some.mods} onAll={() => put({ mods: new Set(MAKE_KEYS) })}>
        <div className="rows" id="modChips">
          {MAKES.map((m) => (
            <button key={m.k} className="frow" aria-pressed={some.mods && f.mods.has(m.k)} onClick={() => put({ mods: pick(f.mods, m.k, MAKE_KEYS) })}>
              <Glyph html={SHAPE_SVG[m.k]} />
              <span>{m.name}</span>
              <em>{count((r) => r.makes.includes(m.k))}</em>
            </button>
          ))}
        </div>
      </Group>

      <Group title="Month" on={some.months} onAll={() => put({ months: new Set(MONTH_KEYS) })}>
        <div className="months-grid" id="monthChips">
          {MONTHS.map((name, i) => (
            <button key={name} className="mchip" aria-pressed={some.months && f.months.has(i)} aria-label={`${name}: ${MONTH_COUNTS[i]} releases`} onClick={() => put({ months: pick(f.months, i, MONTH_KEYS) })}>
              <span>{name}</span><em>{MONTH_COUNTS[i]}</em>
              <i style={{ width: `${(MONTH_COUNTS[i] / maxMonth) * 100}%` }} aria-hidden="true" />
            </button>
          ))}
        </div>
      </Group>

      <Group title="How it was checked" on={some.ver} onAll={() => put({ ver: new Set(VER_KEYS) })}>
        <div className="rows" id="vChips">
          {VER_KEYS.map((k) => (
            <button key={k} className="frow" aria-pressed={some.ver && f.ver.has(k)} onClick={() => put({ ver: pick(f.ver, k, VER_KEYS) })}>
              <i className="dot" style={{ background: VER[k].color }} />
              <span>{VER[k].short}</span>
              <em>{count((m) => m.checked === k)}</em>
            </button>
          ))}
        </div>
      </Group>

      <p className="flinks">
        <a href="/models/">All releases as pages</a>
        <a href="/data/models.csv">Download the data</a>
        <a href="/film/">About the film</a>
      </p>
      {store.activeFilterCount() > 0 && (
        <div className="fdone">
          <button className="reset" id="reset" onClick={() => store.resetFilters()}>Clear all</button>
          <button className="primary" onClick={() => store.setFiltersOpen(false)}>Show {store.visibleCount()}</button>
        </div>
      )}
    </aside>
  );
}
