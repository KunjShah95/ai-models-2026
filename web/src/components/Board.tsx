import { useEffect, useState } from 'react';
import type { Release } from '../types';
import type { Store } from '../lib/store';
import { useStore } from '../lib/store';
import { ACCESS, BY_DATE, LAB_BY_KEY, LAST_LABEL, labColor, makerName, shortDate } from '../lib/models';
import { Modal } from './Modal';
import { IconClose, IconStar } from './Icons';

const GLYPHS = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789';
const NEWEST = [...BY_DATE].reverse();
type Tab = 'latest' | 'new' | 'saved' | 'following';

/** Split-flap lettering: cells riffle through glyphs and land left to right.
    Timed by the clock, not by frame count, so a busy 3D scene cannot leave the board unreadable. */
function Flaps({ text, delay, animate }: { text: string; delay: number; animate: boolean }) {
  const length = text.replace(/ /g, '').length;
  const total = delay + 380;
  const [ms, setMs] = useState(() => (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches ? total : 0));
  useEffect(() => {
    if (ms >= total) return;
    const start = performance.now() - ms;
    const id = window.setTimeout(() => setMs(performance.now() - start), 45);
    return () => window.clearTimeout(id);
  }, [ms, total]);
  let i = 0;
  return (
    <span className="flaps" aria-hidden="true">
      {text.split(' ').map((word, w) => (
        <span className="fw" key={w}>
          {[...word].map((ch, c) => {
            const n = i++;
            const landed = ms >= delay + (380 * (n + 1)) / length;
            return <i key={c}>{landed ? ch : GLYPHS[(n * 7 + Math.floor(ms / 45)) % GLYPHS.length]}</i>;
          })}
        </span>
      ))}
    </span>
  );
}

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return <time className="clock">{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</time>;
}

const EMPTY: Record<Tab, string> = {
  latest: 'No releases yet.',
  new: 'You are up to date. Releases added after this visit will wait here.',
  saved: 'Nothing saved yet. Press the star on any arrival, or press S on an open station, and it stays on this device.',
  following: 'You are not following a line yet. Open any station and press “Follow line” to get that lab’s releases here.',
};

function Board_({ store }: { store: Store }) {
  const [tab, setTab] = useState<Tab>(() => (store.fresh.size ? 'new' : 'latest'));
  // Leaving the board is what counts as having read the new arrivals.
  useEffect(() => () => { if (store.fresh.size) store.markSeen(); }, [store]);
  const lists: Record<Tab, Release[]> = {
    latest: NEWEST.slice(0, 14),
    new: NEWEST.filter((m) => store.fresh.has(m.slug)).slice(0, 40),
    saved: NEWEST.filter((m) => store.saved.has(m.slug)),
    following: NEWEST.filter((m) => store.follows.has(m.lab)).slice(0, 40),
  };
  const names: Record<Tab, string> = { latest: 'Latest', new: 'New to you', saved: 'Saved', following: 'Following' };
  const rows = lists[tab];
  return (
    <>
      <div className="bhead">
        <div>
          <h2>Arrivals</h2>
          <div className="sub">Data through {LAST_LABEL}</div>
        </div>
        <Clock />
        <button className="x" aria-label="Close the arrivals board" onClick={() => store.overlay(null)}><IconClose /></button>
      </div>
      <div className="tabs" role="group" aria-label="Board">
        {(Object.keys(names) as Tab[]).map((k) => (
          <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>
            {names[k]}{k !== 'latest' && lists[k].length ? ` ${lists[k].length}` : ''}
          </button>
        ))}
      </div>
      {!rows.length && <p className="empty">{EMPTY[tab]}</p>}
      <ul className="arrivals" key={tab}>
        {rows.map((m, i) => {
          const fresh = store.fresh.has(m.slug);
          const saved = store.saved.has(m.slug);
          return (
            <li key={m.id}>
              <button className="arow" onClick={() => store.visit(m)} aria-label={`${m.name}, ${makerName(m)}, ${shortDate(m.day)}${fresh ? ', new' : ''}`}>
                <span className="d">{shortDate(m.day)}</span>
                <Flaps text={m.name} delay={Math.min(i, 12) * 55} animate={i < 14} />
                <span className="ln"><i style={{ background: labColor(LAB_BY_KEY[m.lab]) }} /><span>{makerName(m)}</span></span>
                <span className={'st' + (fresh ? ' new' : '')}>{fresh ? 'New' : ACCESS[m.access].name}</span>
              </button>
              <button className="star" aria-pressed={saved} aria-label={`${saved ? 'Unsave' : 'Save'} ${m.name}`} onClick={() => store.toggleSaved(m)}>
                <IconStar filled={saved} />
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function Board({ store }: { store: Store }) {
  useStore(store);
  return (
    <Modal open={store.ui.boardOpen} onClose={() => store.overlay(null)} className="board" label="Arrivals board">
      <Board_ store={store} />
    </Modal>
  );
}
