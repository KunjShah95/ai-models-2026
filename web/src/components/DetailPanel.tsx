import { useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Release } from '../types';
import { COMPARE_MAX, type Store } from '../lib/store';
import { useStore } from '../lib/store';
import { ACCESS, ACCESS_HINT, LAB_BY_KEY, MAKES, VER, fmtDate, inkOn, labColor, makerName } from '../lib/models';
import { LineRide } from './LineRide';
import { IconArrowLeft, IconArrowRight, IconCheck, IconClose, IconCompare, IconDownload, IconLock, IconMap, IconShare, IconStar } from './Icons';

/** The lab's line and one stop, cropped large and printed faintly on the plate. */
const PlateLines = () => (
  <svg className="plines" viewBox="0 0 400 150" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
    <path d="M204 -20 L322 98 H430" />
    <circle cx="336" cy="98" r="27" />
  </svg>
);

function scorePercent(v: string): number | null {
  const m = /^([\d.]+)%/.exec(v);
  if (m) return Math.min(100, parseFloat(m[1]));
  return null;
}

function Score({ k, v }: { k: string; v: string }) {
  const pct = scorePercent(v);
  return (
    <>
      <span className="k">{k}</span>
      <span className="v">{v}</span>
      {/* Only percentages get a fill: an index or a multiple has no common scale, so it keeps a bare track for rhythm. */}
      <div className={'bar' + (pct === null ? ' bare' : '')} aria-hidden="true">
        {pct !== null && <i style={{ '--w': pct + '%' } as CSSProperties} />}
      </div>
    </>
  );
}

export function DetailPanel({ store }: { store: Store }) {
  useStore(store);
  const m = store.ui.sel;
  const last = useRef<Release | null>(null);
  if (m) last.current = m;
  const shown = m ?? last.current;
  const open = store.ui.panelOpen && !!m;
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef(0);

  const share = async () => {
    const url = location.href;
    try {
      if (navigator.share && matchMedia('(pointer:coarse)').matches) {
        await navigator.share({ title: shown ? shown.name : document.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
    } catch {
      return;
    }
    setCopied(true);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 1600);
  };

  const lab = shown ? LAB_BY_KEY[shown.lab] : null;
  const col = lab ? labColor(lab) : 'var(--accent)';
  const prev = shown ? store.nextRelease(shown, -1) : null;
  const next = shown ? store.nextRelease(shown, 1) : null;

  return (
    <section id="panel" className={open ? '' : 'closed'} aria-label="Model details" aria-live="polite" aria-hidden={!open} inert={!open}
      style={{ '--lab': col, '--on-lab': lab ? inkOn(col) : '#fff' } as CSSProperties}>
      {shown && lab && (
        <>
        <div className="plate">
          <PlateLines />
          <div className="prow">
            <span className="plab">{makerName(shown)}</span>
            <button className="follow" aria-pressed={store.follows.has(shown.lab)} onClick={() => store.toggleFollow(shown.lab)} title={`Collect ${lab.name} releases under What’s new`}>
              {store.follows.has(shown.lab) ? 'Following' : 'Follow'}
            </button>
            <button className="x" id="panelClose" aria-label="Close details" onClick={() => store.closePanel()}><IconClose /></button>
          </div>
          <h2 id="pname">{shown.name}</h2>
          <p className="pdate">{fmtDate(shown)}{shown.tier === 1 && ', flagship'}</p>
        </div>
        <div className="pin" key={shown.id} tabIndex={-1}>
          <p id="phead">{shown.summary}</p>
          <p className="makes">Makes {shown.makes.map((k) => MAKES.find((x) => x.k === k)?.name.toLowerCase()).join(', ')}</p>

          {/* The three things people choose a model on, before anything else. */}
          <dl className="keyfacts">
            <div className={'wide ' + shown.access}>
              {shown.access === 'closed' ? <IconLock /> : <IconDownload />}
              <dt>{ACCESS[shown.access].name}</dt>
              <dd>{ACCESS_HINT[shown.access]}</dd>
            </div>
            {shown.price && <div className={shown.context ? '' : 'wide'}><dt>Price per 1M tokens, in / out</dt><dd>{shown.price}</dd></div>}
            {shown.context && <div className={shown.price ? '' : 'wide'}><dt>Context window</dt><dd>{shown.context}</dd></div>}
          </dl>

          <div className="pacts">
            <button className="act" id="saveBtn" aria-pressed={store.saved.has(shown.slug)} onClick={() => store.toggleSaved(shown)}>
              <IconStar filled={store.saved.has(shown.slug)} />{store.saved.has(shown.slug) ? 'Saved' : 'Save'}
            </button>
            <button className="act" id="cmpBtn" aria-pressed={store.compare.includes(shown.slug)} title={!store.compare.includes(shown.slug) && store.compare.length >= COMPARE_MAX ? `You can compare ${COMPARE_MAX} at a time` : undefined}
              disabled={!store.compare.includes(shown.slug) && store.compare.length >= COMPARE_MAX} onClick={() => store.toggleCompare(shown)}>
              <IconCompare />{store.compare.includes(shown.slug) ? 'Comparing' : 'Compare'}
            </button>
            <button className="act" id="shareBtn" aria-label={copied ? 'Link copied' : 'Copy link to this model'} onClick={share}>
              {copied ? <IconCheck /> : <IconShare />}{copied ? 'Copied' : 'Copy link'}
            </button>
            {store.ui.listOpen && !store.ui.no3d && (
              <button className="act wide" onClick={() => store.visit(shown)}><IconMap />Show on the map</button>
            )}
          </div>

          {!!shown.capabilities?.length && (
            <div className="psec">
              <h3>What it can do</h3>
              <ul className="caps">
                {shown.capabilities.map((c) => <li key={c}>{c}</li>)}
              </ul>
            </div>
          )}

          {!!shown.scores?.length && (
            <div className="psec">
              <h3>Reported scores</h3>
              <div className="bench">
                {shown.scores.map(([k, v], i) => <Score key={k + i} k={k} v={v} />)}
              </div>
            </div>
          )}

          <LineRide store={store} m={shown} />

          <div className="psec">
            <h3>Where this comes from</h3>
            <dl className="facts">
              {shown.access !== 'closed' && shown.license && <><dt>Licence</dt><dd>{shown.license}</dd></>}
              {shown.source && <><dt>Source</dt><dd>{shown.source}</dd></>}
            </dl>
            <p className="check"><i style={{ background: VER[shown.checked].color }} />{VER[shown.checked].name}.</p>
          </div>
        </div>
        <div className="pnav">
          <button id="prev" disabled={!prev} onClick={() => prev && store.select(prev, true)}><IconArrowLeft /><span>{prev ? prev.name : 'First release'}</span></button>
          <button id="next" disabled={!next} onClick={() => next && store.select(next, true)}><span>{next ? next.name : 'Latest release'}</span><IconArrowRight /></button>
        </div>
        </>
      )}
    </section>
  );
}
