// Sawari's loader (see loader.css): loaderHtml() for a screen or a panel that is waiting,
// loadingLine() for a line of text that is waiting. Both are plain HTML strings.
import './loader.css';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Drawn for Sawari: a hatchback, the road and a Charminar outline (two minarets, the arch).
// Every moving part is its own HTML layer holding a piece of one 150 x 64 drawing, and only
// the layers move (transform and opacity). The browser runs those animations on its
// graphics thread, so they keep going while a route is being built and the page's script
// is busy for seconds at a time; animations inside an SVG would freeze until it finished.
const svg = (body, extra = '') => `<svg viewBox="0 0 150 64" preserveAspectRatio="none" aria-hidden="true" focusable="false"${extra}>${body}</svg>`;
const WHEEL = (x) => `<div class="sw-l sw-wheel" style="transform-origin:${((x / 150) * 100).toFixed(3)}% 70.3125%">${svg(`<circle class="sw-tyre" cx="${x}" cy="45" r="6.5"/><circle class="sw-rim" cx="${x}" cy="45" r="3.4"/><path class="sw-rim" d="M${x} 41.6V48.4M${x - 3.4} 45H${x + 3.4}"/>`)}</div>`;
export const LOADER_SVG = `<div class="sw-art" aria-hidden="true">
  <div class="sw-l sw-town">${svg(`<rect x="0" y="14" width="5" height="34"/><rect x="31" y="14" width="5" height="34"/>
    <path d="M-1 14h7l-3.5-6zM30 14h7l-3.5-6z"/><circle cx="2.5" cy="7" r="1.4"/><circle cx="33.5" cy="7" r="1.4"/>
    <path d="M5 26h26v22h-7v-10a5 5 0 0 0-12 0v10H5z"/><rect x="5" y="22" width="26" height="3"/>`)}</div>
  ${svg('<line class="sw-road" x1="0" y1="50" x2="150" y2="50"/>', ' class="sw-l"')}
  <div class="sw-l sw-clip"><div class="sw-l sw-dash">${svg('<line x1="0" y1="58" x2="171" y2="58"/>', ' viewBox="0 0 150 64"')}</div></div>
  <div class="sw-l sw-wind">${svg('<line x1="26" y1="30" x2="36" y2="30"/>')}</div>
  <div class="sw-l sw-wind sw-w2">${svg('<line x1="20" y1="36" x2="34" y2="36"/>')}</div>
  <div class="sw-l sw-wind sw-w3">${svg('<line x1="28" y1="42" x2="38" y2="42"/>')}</div>
  <div class="sw-l sw-car">
    ${svg(`<defs><linearGradient id="sw-beam" x1="0" x2="1"><stop offset="0" stop-color="#fff3c4" stop-opacity="0.55"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></linearGradient></defs>
    <path class="sw-beam" d="M104 38.5 L134 32 L134 46 Z"/>
    <g transform="matrix(-1 0 0 1 146 0)">
      <path class="sw-body" d="M42 44 V37 Q42 33 47 32 L58 31 L67 23 Q69 21.5 72 21.5 H86 Q89 21.5 91 24 L97 31 Q103 32 104 36 V44 Q104 45 103 45 H43 Q42 45 42 44Z"/>
      <path class="sw-glass" d="M62 31 L69 24.5 H77 V31Z M80 24.5 H86 Q88 24.5 89.5 26.5 L93 31 H80Z"/>
    </g>
    <rect class="sw-lamp" x="100.5" y="37" width="3.5" height="3" rx="1"/>
    <rect class="sw-tail" x="42" y="34" width="2.5" height="4" rx="1"/>`)}
    ${WHEEL(54)}${WHEEL(91)}
  </div>
</div>`;

/** The full loader, with what is happening and (optionally) a smaller second line. */
export function loaderHtml(text = '', sub = '') {
  return `<div class="sw-loader" role="status" aria-live="polite">${LOADER_SVG}${text ? `<div class="sw-text">${esc(text)}</div>` : ''}${sub ? `<div class="sw-sub">${esc(sub)}</div>` : ''}</div>`;
}

/** A line of text with the small signal loader in front of it. */
export function loadingLine(text) {
  return `<span class="sw-inline" role="status"><span class="sw-dots" aria-hidden="true"><i></i><i></i><i></i></span>${esc(text)}</span>`;
}
