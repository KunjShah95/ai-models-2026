import { useEffect, useRef } from 'react';
import type { Store } from '../lib/store';
import { useStore } from '../lib/store';
import { BY_DATE, MONTHS, MONTHS_LONG, MONTH_COUNTS, START, TODAY, YEAR_DAYS, labColor, LAB_BY_KEY, monthOf, shortDate } from '../lib/models';
import { IconPause, IconPlay } from './Icons';

export function TimelineStrip({ store }: { store: Store }) {
  useStore(store);
  const track = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const headLbl = useRef<HTMLElement>(null);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);

  useEffect(() => {
    const update = (t: number) => {
      if (head.current) head.current.style.left = (t / YEAR_DAYS) * 100 + '%';
      if (headLbl.current) {
        headLbl.current.textContent = shortDate(t);
        const nearEnd = t > 300;
        headLbl.current.style.left = nearEnd ? 'auto' : '6px';
        headLbl.current.style.right = nearEnd ? '6px' : 'auto';
      }
      const el = track.current;
      if (el) {
        el.setAttribute('aria-valuenow', String(Math.round(t) + 1));
        const dt = new Date(START + Math.round(t) * 86400000);
        el.setAttribute('aria-valuetext', `${MONTHS_LONG[dt.getUTCMonth()]} ${dt.getUTCDate()}`);
      }
    };
    update(store.T);
    return store.onTime(update);
  }, [store]);

  const dayFromClientX = (x: number) => {
    const r = track.current!.getBoundingClientRect();
    // same day-to-x scale as the playhead, then clamped to the last day with data
    return Math.max(0, Math.min(TODAY, ((x - r.left) / r.width) * YEAR_DAYS));
  };

  return (
    <footer id="strip">
      <button className="play" id="play" aria-label={store.ui.playing ? 'Pause' : 'Play the year'} title={store.ui.playing ? 'Pause' : 'Ride through the year'} onClick={() => store.togglePlay()}>
        {store.ui.playing ? <IconPause /> : <IconPlay />}
        <span>{store.ui.playing ? 'Pause' : 'Play the year'}</span>
      </button>
      <div
        className="track"
        id="track"
        ref={track}
        role="slider"
        tabIndex={0}
        aria-label="Date in 2026"
        aria-valuemin={1}
        aria-valuemax={TODAY + 1}
        aria-valuenow={Math.round(store.T) + 1}
        aria-valuetext={shortDate(store.T)}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, moved: false };
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.focus();
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          if (Math.abs(e.clientX - d.x) > 4) d.moved = true;
          if (d.moved) {
            store.stopPlay();
            store.setT(dayFromClientX(e.clientX));
          }
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (!d || d.moved) return;
          const r = track.current!.getBoundingClientRect();
          let best = null as null | (typeof BY_DATE)[number];
          let bd = 14;
          BY_DATE.forEach((m) => {
            if (!store.visible(m)) return;
            const px = Math.abs(r.left + (m.day / YEAR_DAYS) * r.width - e.clientX);
            if (px < bd) { bd = px; best = m; }
          });
          store.stopPlay();
          if (best) store.select(best, true);
          else store.setT(dayFromClientX(e.clientX));
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            e.stopPropagation();
            store.setT(store.T + (e.key === 'ArrowRight' ? 7 : -7));
          }
        }}
      >
        <div className="ticks" id="ticks">
          {BY_DATE.map((m) => (
            <i
              key={m.id}
              className={(store.visible(m) ? '' : 'off ') + (m === store.ui.sel ? 'sel' : '')}
              style={{ left: (m.day / YEAR_DAYS) * 100 + '%', height: m.tier === 1 ? '100%' : m.tier === 2 ? '68%' : '42%', background: labColor(LAB_BY_KEY[m.lab]) }}
            />
          ))}
        </div>
        <div className="months" id="months">
          {MONTHS.map((name, i) => (
            <span key={name} style={{ left: ((Date.UTC(2026, i, 1) - START) / 86400000 / YEAR_DAYS) * 100 + '%' }}>{name}<em>{MONTH_COUNTS[i]}</em></span>
          ))}
        </div>
        <div className="head" id="head" ref={head}>
          <b id="headLbl" ref={headLbl}>{shortDate(store.T)}</b>
        </div>
      </div>
    </footer>
  );
}
