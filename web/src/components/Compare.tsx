import type { CSSProperties, ReactNode } from 'react';
import type { Release } from '../types';
import type { Store } from '../lib/store';
import { useStore } from '../lib/store';
import { ACCESS, BY_SLUG, LAB_BY_KEY, MAKES, VER, fmtDate, inkOn, labColor, makerName } from '../lib/models';
import { Modal } from './Modal';
import { IconClose } from './Icons';

export function CompareTray({ store }: { store: Store }) {
  useStore(store);
  if (!store.compare.length) return null;
  return (
    <div className="tray" role="group" aria-label="Models to compare">
      {store.compare.map((s) => {
        const m = BY_SLUG[s];
        return (
          <button key={s} className="pick" aria-label={`Remove ${m.name} from comparison`} onClick={() => store.toggleCompare(m)}>
            <i style={{ background: labColor(LAB_BY_KEY[m.lab]) }} /><span>{m.name}</span><b aria-hidden="true">×</b>
          </button>
        );
      })}
      <button className="go" disabled={store.compare.length < 2} onClick={() => store.overlay('compare')}>
        {store.compare.length < 2 ? 'Pick one more' : 'Compare'}
      </button>
    </div>
  );
}

function Table({ store }: { store: Store }) {
  const ms = store.compare.map((s) => BY_SLUG[s]);
  // Scores line up only where the benchmark name matches exactly.
  const benches = [...new Set(ms.flatMap((m) => (m.scores || []).map(([k]) => k)))];
  const rows: [string, (m: Release) => ReactNode][] = [
    ['Lab', makerName],
    ['Released', fmtDate],
    ['Access', (m) => ACCESS[m.access].name],
    ['Licence', (m) => (m.access === 'closed' ? null : m.license)],
    ['Makes', (m) => m.makes.map((k) => MAKES.find((x) => x.k === k)?.name).join(', ').replace(/, ./g, (s) => s.toLowerCase())],
    ['Price per 1M tokens', (m) => m.price],
    ['Context', (m) => m.context],
    ...benches.map((b): [string, (m: Release) => ReactNode] => [b, (m) => m.scores?.find(([k]) => k === b)?.[1]]),
    ['What it can do', (m) => (m.capabilities?.length ? <ul>{m.capabilities.map((c) => <li key={c}>{c}</li>)}</ul> : null)],
    ['Checked at', (m) => VER[m.checked].short],
  ];
  return (
    <div className="cmp-scroll">
      <table className="cmp">
        <thead>
          <tr>
            <td />
            {ms.map((m) => {
              const col = labColor(LAB_BY_KEY[m.lab]);
              return (
                <th key={m.slug} scope="col">
                  <button style={{ '--lab': col, '--on-lab': inkOn(col) } as CSSProperties} onClick={() => store.visit(m)}>{m.name}</button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, get]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {ms.map((m) => <td key={m.slug}>{get(m) || <span aria-label="Not reported">–</span>}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CompareSheet({ store }: { store: Store }) {
  useStore(store);
  return (
    <Modal open={store.ui.compareOpen} onClose={() => store.overlay(null)} label="Compare models">
      <div className="cmp-head">
        <h2>Side by side</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="act" style={{ padding: '0 12px' }} onClick={() => store.clearCompare()}>Clear</button>
          <button className="x" aria-label="Close comparison" onClick={() => store.overlay(null)}><IconClose /></button>
        </div>
      </div>
      <Table store={store} />
    </Modal>
  );
}
