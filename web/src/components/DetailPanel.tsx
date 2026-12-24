import { useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Release } from '../types';
import { COMPARE_MAX, type Store } from '../lib/store';
import { useStore } from '../lib/store';
import { ACCESS, LAB_BY_KEY, MAKES, VER, fmtDate, inkOn, labColor, makerName } from '../lib/models';
import { LineRide } from './LineRide';
import { IconArrowLeft, IconArrowRight, IconCheck, IconClose, IconCompare, IconShare, IconStar } from './Icons';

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
    <section id="panel" className={open ? '' : 'closed'} aria-label="Model details" aria-live="polite" aria-hidden={!open}
      style={{ '--lab': col, '--on-lab': lab ? inkOn(col) : '#fff' } as CSSProperties}>
      {shown && lab && (
        <div className="pin" key={shown.id}>
          {/* The station sign: the whole plate takes the line's colour. */}
          <div className="plate">
            <div className="prow">
              <div className="plab"><span>{makerName(shown)}</span>
                <button className="follow" aria-pressed={store.follows.has(shown.lab)} onClick={() => store.toggleFollow(shown.lab)} title={`Follow the ${lab.name} line on your board`}>
                  {store.follows.has(shown.lab) ? 'Following' : 'Follow line'}
                </button>
              </div>
              <button className="x" id="panelClose" aria-label="Close details" onClick={() => store.closePanel()}>
                <IconClose />
              </button>
            </div>
            <h2 id="pname">{shown.name}</h2>
            <div className="pdate">{fmtDate(shown)}</div>
          </div>
          <div className="pacts">
            <button className="act" id="saveBtn" aria-pressed={store.saved.has(shown.slug)} onClick={() => store.toggleSaved(shown)}>
              <IconStar filled={store.saved.has(shown.slug)} />{store.saved.has(shown.slug) ? 'Saved' : 'Save'}
            </button>
            <button className="act" id="cmpBtn" aria-pressed={store.compare.includes(shown.slug)}
              disabled={!store.compare.includes(shown.slug) && store.compare.length >= COMPARE_MAX} onClick={() => store.toggleCompare(shown)}>
              <IconCompare />{store.compare.includes(shown.slug) ? 'Comparing' : 'Compare'}
            </button>
            <button className="act" id="shareBtn" aria-label={copied ? 'Link copied' : 'Copy link to this model'} onClick={share}>
              {copied ? <IconCheck /> : <IconShare />}{copied ? 'Copied' : 'Link'}
            </button>
          </div>
          <div className="ptags">
            {shown.tier === 1 && <span className="tag flag">Flagship</span>}
            <span className={'tag acc-' + shown.access}>{ACCESS[shown.access].name}</span>
            {shown.makes.map((k) => <span className="tag" key={k}>{MAKES.find((x) => x.k === k)?.name}</span>)}
          </div>
          <p id="phead">{shown.summary}</p>

          {!!shown.capabilities?.length && (
            <div className="psec rise" style={{ '--i': 0 } as CSSProperties}>
              <h3>What it can do</h3>
              <ul className="caps">
                {shown.capabilities.map((c) => <li key={c}>{c}</li>)}
              </ul>
            </div>
          )}

          {!!shown.scores?.length && (
            <div className="psec rise" style={{ '--i': 1 } as CSSProperties}>
              <h3>Reported scores</h3>
              <div className="bench">
                {shown.scores.map(([k, v], i) => <Score key={k + i} k={k} v={v} />)}
              </div>
            </div>
          )}

          <div className="psec rise" style={{ '--i': 2 } as CSSProperties}>
            <h3>Details</h3>
            <dl className="facts">
              {shown.price && <><dt>Price per 1M tokens (in / out)</dt><dd>{shown.price}</dd></>}
              {shown.context && <><dt>Context window</dt><dd>{shown.context}</dd></>}
              {shown.access !== 'closed' && shown.license && <><dt>Licence</dt><dd>{shown.license}</dd></>}
              {shown.source && <><dt>Source</dt><dd>{shown.source}</dd></>}
            </dl>
          </div>

          <LineRide store={store} m={shown} />

          <div className={'check rise ' + shown.checked} style={{ '--i': 3 } as CSSProperties}>
            <span className="dot" style={{ background: VER[shown.checked].color }} />
            <span>{VER[shown.checked].name}.</span>
          </div>

          <div className="pnav rise" style={{ '--i': 4 } as CSSProperties}>
            <button id="prev" disabled={!prev} onClick={() => prev && store.select(prev, true)}><IconArrowLeft /> Earlier</button>
            <button id="next" disabled={!next} onClick={() => next && store.select(next, true)}>Later <IconArrowRight /></button>
          </div>
        </div>
      )}
    </section>
  );
}
