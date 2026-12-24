import type { SVGProps } from 'react';

const base = (p: SVGProps<SVGSVGElement>) => ({
  width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true, ...p,
});

export const IconList = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
);
export const IconFilter = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M2 4h12M4.5 8h7M7 12h2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
);
export const IconBoard = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><rect x="1.5" y="2.5" width="13" height="11" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M1.5 8h13M6 2.5v11" stroke="currentColor" strokeWidth="1.3" /></svg>
);
export const IconStar = ({ filled, ...p }: SVGProps<SVGSVGElement> & { filled?: boolean }) => (
  <svg {...base(p)}><path d="M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /></svg>
);
export const IconCompare = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M5 2.5v11M11 2.5v11M2 5.5l3-3 3 3M8 10.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export const IconFilm = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><rect x="1.5" y="3" width="13" height="10" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M6.5 6v4l3.5-2z" fill="currentColor" /></svg>
);
export const IconSun = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><circle cx="8" cy="8" r="3" fill="currentColor" /><path d="M8 1v1.6M8 13.4V15M1 8h1.6M13.4 8H15M3 3l1.1 1.1M11.9 11.9L13 13M3 13l1.1-1.1M11.9 4.1L13 3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
);
export const IconMoon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M13.5 9.6A5.6 5.6 0 016.4 2.5a5.6 5.6 0 107.1 7.1z" fill="currentColor" /></svg>
);
export const IconClose = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base({ viewBox: '0 0 14 14', ...p })}><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
);
export const IconShare = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base({ viewBox: '0 0 14 14', ...p })}><path d="M5.8 8.2l2.4-2.4M6.3 3.7l1-1a2.5 2.5 0 013.5 3.5l-1 1M7.7 10.3l-1 1a2.5 2.5 0 01-3.5-3.5l1-1" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
);
export const IconCheck = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base({ viewBox: '0 0 14 14', ...p })}><path d="M2.5 7.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export const IconSearch = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><circle cx="7" cy="7" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M10.4 10.4L14 14" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
);
export const IconPlay = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base({ viewBox: '0 0 22 22', ...p })}><path d="M6 3.5v15l12-7.5z" fill="currentColor" /></svg>
);
export const IconPause = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base({ viewBox: '0 0 22 22', ...p })}><rect x="5" y="4" width="4" height="14" rx="1" fill="currentColor" /><rect x="13" y="4" width="4" height="14" rx="1" fill="currentColor" /></svg>
);
export const IconArrowLeft = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M10 3L5 8l5 5M5 8h7" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export const IconArrowRight = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M6 3l5 5-5 5M11 8H4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

export const IconRotateLeft = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M3.2 6.2A5.2 5.2 0 118 13.2" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /><path d="M3 2.6v3.9h3.9" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export const IconRotateRight = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M12.8 6.2A5.2 5.2 0 108 13.2" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /><path d="M13 2.6v3.9H9.1" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export const IconReset = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><circle cx="8" cy="8" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M8 1.2v2.2M8 12.6v2.2M1.2 8h2.2M12.6 8h2.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /><circle cx="8" cy="8" r="1.2" fill="currentColor" /></svg>
);

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
export const IconMap = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M1.5 4h13M1.5 8h13M1.5 12h13" {...line} /><circle cx="5" cy="4" r="1.8" fill="currentColor" /><circle cx="11" cy="8" r="1.8" fill="currentColor" /><circle cx="7" cy="12" r="1.8" fill="currentColor" /></svg>
);
export const IconRide = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M2 14L6.5 2M14 14L9.5 2M4 10.5h8M5.2 6.5h5.6" {...line} /></svg>
);
export const IconRing = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M8 1.8a6.2 6.2 0 11-4.4 1.8" {...line} /><circle cx="8" cy="8" r="2.6" {...line} /></svg>
);
export const IconPlus = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M8 3v10M3 8h10" {...line} /></svg>
);
export const IconMinus = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M3 8h10" {...line} /></svg>
);
export const IconFit = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M2 5.5V2h3.5M10.5 2H14v3.5M14 10.5V14h-3.5M5.5 14H2v-3.5" {...line} /></svg>
);
export const IconKey = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><circle cx="8" cy="8" r="6.2" {...line} /><path d="M6.2 6.3a1.9 1.9 0 113 1.6c-.7.5-1.2.8-1.2 1.5" {...line} /><circle cx="8" cy="11.6" r=".9" fill="currentColor" /></svg>
);
export const IconDownload = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M8 2v8M4.8 7L8 10.2 11.2 7M2.5 13.5h11" {...line} /></svg>
);
export const IconLock = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><rect x="3" y="7" width="10" height="7" rx="1.5" {...line} /><path d="M5.2 7V5a2.8 2.8 0 015.6 0v2" {...line} /></svg>
);

export const SHAPE_SVG: Record<string, string> = {
  text: '<circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/>',
  code: '<rect x="2" y="2" width="10" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="2"/>',
  image: '<path d="M7 1.5L12.5 7 7 12.5 1.5 7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  video: '<path d="M7 2l5.5 9.5h-11z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  audio: '<path d="M7 1.5l4.8 2.75v5.5L7 12.5 2.2 9.75v-5.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
};

/** The same marks the map uses: a ring around the stop means you can download the model. */
export const ACC_SVG: Record<string, string> = {
  closed: '<circle cx="7" cy="7" r="3.2" fill="currentColor"/>',
  'open-weights': '<circle cx="7" cy="7" r="3.2" fill="currentColor"/><circle cx="7" cy="7" r="5.8" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".5"/>',
  'open-source': '<circle cx="7" cy="7" r="3.2" fill="currentColor"/><circle cx="7" cy="7" r="5.8" fill="none" stroke="currentColor" stroke-width="1.8"/>',
};

export function Mark({ className = 'mark' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 30 30" aria-hidden="true">
      <path d="M3 22 L11 14 H19 L27 6" fill="none" stroke="#ff5a3c" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 8 H12 L20 16 H27" fill="none" stroke="#3b72f4" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="15" cy="14" r="4" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2.2" />
    </svg>
  );
}
