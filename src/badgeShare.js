// Sharing a badge, like the score card: a picture of the badge (made in the browser) to post
// or send, and the usual row of apps. Used on the account page and on the results screen.
import './profile-form.css';
import { loadingLine } from './loader.js';
import { shareCard, socialRow, copyText } from './share.js';

const W = 1080, H = 1350; // 4:5, the shape Instagram and WhatsApp show whole
const ACCENT = '#f2a93b', INK = '#f4f1ea', MUTED = '#a9b4bf', BG = '#0b1117';
const FONT = "'Segoe UI', system-ui, -apple-system, Roboto, sans-serif";
const SITE = 'https://sawari.airacode.online';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function wrap(g, text, maxW) {
  const words = String(text).split(' '), lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

/** The badge card, as a PNG Blob. */
export async function badgeCard({ badge, username, at }) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  // night sky with a warm glow behind the medal
  g.fillStyle = BG;
  g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W / 2, 520, 40, W / 2, 520, 620);
  glow.addColorStop(0, 'rgba(242,169,59,0.42)');
  glow.addColorStop(1, 'rgba(242,169,59,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  // rays
  g.save();
  g.translate(W / 2, 520);
  g.fillStyle = 'rgba(255,214,140,0.06)';
  for (let i = 0; i < 16; i++) {
    g.rotate((Math.PI * 2) / 16);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-40, -620);
    g.lineTo(40, -620);
    g.closePath();
    g.fill();
  }
  g.restore();
  // the brand
  g.textAlign = 'center';
  g.fillStyle = ACCENT;
  g.font = `800 44px ${FONT}`;
  g.fillText('S A W A R I', W / 2, 120);
  g.fillStyle = MUTED;
  g.font = `600 30px ${FONT}`;
  g.fillText('HYDERABAD · BENGALURU · MUMBAI', W / 2, 165);
  // the medal: a gold ring, a dark face, the badge's emblem
  const cx = W / 2, cy = 520, R = 230;
  const ring = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  ring.addColorStop(0, '#ffe39a');
  ring.addColorStop(0.5, '#f2a93b');
  ring.addColorStop(1, '#a86a0c');
  g.fillStyle = ring;
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.fill();
  const face = g.createRadialGradient(cx - 60, cy - 70, 20, cx, cy, R - 26);
  face.addColorStop(0, '#24384c');
  face.addColorStop(1, '#101a24');
  g.fillStyle = face;
  g.beginPath();
  g.arc(cx, cy, R - 26, 0, Math.PI * 2);
  g.fill();
  g.font = `220px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", ${FONT}`;
  g.textBaseline = 'middle';
  g.fillText(badge.icon, cx, cy + 12);
  g.textBaseline = 'alphabetic';
  // ribbon tails under the medal
  g.fillStyle = '#c8423a';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(cx + s * 70, cy + R - 30);
    g.lineTo(cx + s * 150, cy + R + 140);
    g.lineTo(cx + s * 95, cy + R + 110);
    g.lineTo(cx + s * 60, cy + R + 160);
    g.lineTo(cx + s * 10, cy + R - 10);
    g.closePath();
    g.fill();
  }
  // what it is
  let y = 960;
  g.fillStyle = ACCENT;
  g.font = `800 34px ${FONT}`;
  g.fillText('BADGE UNLOCKED', W / 2, y);
  y += 82;
  g.fillStyle = INK;
  g.font = `800 76px ${FONT}`;
  g.fillText(badge.name, W / 2, y, W - 120);
  y += 60;
  g.fillStyle = MUTED;
  g.font = `500 38px ${FONT}`;
  for (const line of wrap(g, badge.desc, W - 200).slice(0, 2)) { g.fillText(line, W / 2, y); y += 50; }
  // who and when
  g.fillStyle = INK;
  g.font = `700 40px ${FONT}`;
  const when = at ? new Date(at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  g.fillText([username ? `@${username}` : '', when].filter(Boolean).join('  ·  '), W / 2, y + 26);
  // call to action
  g.fillStyle = ACCENT;
  g.beginPath();
  g.roundRect(70, H - 160, W - 140, 100, 28);
  g.fill();
  g.fillStyle = '#1b1306';
  g.font = `700 36px ${FONT}`;
  g.fillText('Can you earn it? sawari.airacode.online', W / 2, H - 98, W - 180);
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

/** The share popup for a badge: the card, a Share button, and the app row. */
export async function openBadgeShare(badge, { username } = {}) {
  const text = `I earned the "${badge.name}" badge on Sawari${username ? ` as @${username}` : ''}: ${badge.desc.replace(/\.$/, '')}. Practise on real Hyderabad, Bengaluru and Mumbai roads, free in your browser.`;
  const url = `${SITE}/?ref=badge-${badge.id}`;
  const o = document.createElement('div');
  o.className = 'pf-overlay';
  o.innerHTML = `<div class="pf-dialog bs-dialog" role="dialog" aria-modal="true" aria-labelledby="bs-title">
    <button type="button" class="pf-x" aria-label="Close" title="Close" data-close>×</button>
    <h2 id="bs-title">Share your badge</h2>
    <p class="pf-sub">${badge.icon} <b>${esc(badge.name)}</b>: ${esc(badge.desc)}</p>
    <div class="bs-preview"><p class="pf-sub">${loadingLine('Making your badge card…')}</p></div>
    <div class="pf-actions"><button type="button" class="pf-primary" data-card disabled>Share badge card</button><button type="button" class="pf-secondary" data-close>Close</button></div>
    <p class="bs-msg" role="status" aria-live="polite"></p>
    <p class="pf-sub bs-or">Or send a link:</p>
    ${socialRow(text, url)}
  </div>`;
  const msg = o.querySelector('.bs-msg');
  const close = () => o.remove();
  o.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); e.stopPropagation(); });
  o.addEventListener('keyup', (e) => e.stopPropagation());
  document.body.appendChild(o);
  const blob = await badgeCard({ badge, username, at: badge.at });
  const src = URL.createObjectURL(blob);
  o.querySelector('.bs-preview').innerHTML = `<img src="${src}" alt="Your ${esc(badge.name)} badge card" />`;
  o.querySelector('[data-card]').disabled = false;
  o.addEventListener('click', async (e) => {
    if (e.target === o || e.target.closest('[data-close]')) { URL.revokeObjectURL(src); return close(); }
    if (e.target.closest('[data-card]')) {
      const how = await shareCard(blob, `${text} ${url}`);
      msg.textContent = how === 'shared' ? 'Shared.' : how === 'downloaded-copied' ? 'Badge card saved, and the message copied: paste it with the picture.' : how === 'downloaded' ? 'Badge card saved to your downloads.' : '';
    }
    const act = e.target.closest('[data-share]')?.dataset.share;
    if (act === 'copy') msg.textContent = (await copyText(url)) ? 'Link copied.' : 'Could not copy the link.';
    if (act === 'instagram') {
      await shareCard(blob, text);
      msg.textContent = (await copyText(`${text} ${url}`)) ? 'Badge card saved and caption copied: post the picture on Instagram and paste the caption.' : 'Badge card saved: post it on Instagram.';
    }
    if (act === 'more') {
      try {
        await navigator.share({ text, url, title: 'Sawari badge' });
      } catch {
        /* cancelled */
      }
    }
  });
}
