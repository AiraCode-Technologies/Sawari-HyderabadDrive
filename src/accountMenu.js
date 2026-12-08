// The account corner, the same on the website's header and the game's start page: a "Sign in"
// button when signed out; when signed in, the player's picture, which opens a menu with their
// name and email, "Your drives and best scores" and "Sign out" (and a close ×).
//
// It paints straight away from what this browser remembers about the sign-in (no sign-in
// library needed for that), and loads the library only to sign in or out.
import './account-menu.css';
import { avatarHTML } from './avatars.js';

const TEXT = {
  en: { signIn: 'Sign in', account: 'Your account', profile: 'Your profile', drives: 'Your drives and best scores', board: 'Leaderboard', pick: 'Choose your username', signOut: 'Sign out', close: 'Close menu', signedIn: 'Signed in' },
  hi: { signIn: 'साइन इन', account: 'आपका खाता', profile: 'आपकी प्रोफ़ाइल', drives: 'आपकी ड्राइव और बेस्ट स्कोर', board: 'लीडरबोर्ड', pick: 'अपना यूज़रनेम चुनें', signOut: 'साइन आउट', close: 'मेन्यू बंद करें', signedIn: 'साइन इन है' },
  ur: { signIn: 'سائن ان', account: 'آپ کا اکاؤنٹ', profile: 'آپ کی پروفائل', drives: 'آپ کی ڈرائیوز اور بہترین اسکور', board: 'لیڈر بورڈ', pick: 'اپنا یوزر نیم چنیں', signOut: 'سائن آؤٹ', close: 'مینو بند کریں', signedIn: 'سائن ان ہے' },
  te: { signIn: 'సైన్ ఇన్', account: 'మీ ఖాతా', profile: 'మీ ప్రొఫైల్', drives: 'మీ డ్రైవ్‌లు, బెస్ట్ స్కోర్లు', board: 'లీడర్‌బోర్డ్', pick: 'మీ యూజర్‌నేమ్ ఎంచుకోండి', signOut: 'సైన్ అవుట్', close: 'మెనూ మూసివేయండి', signedIn: 'సైన్ ఇన్ అయ్యారు' },
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const PERSON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';

/** Who this browser last knew was signed in ({ email, name, avatar }), or null. */
export function rememberedAccount() {
  try {
    const a = JSON.parse(localStorage.getItem('sawari-account') || 'null');
    return a && a.email ? a : null;
  } catch {
    return null;
  }
}

/**
 * Fills `slot` with the account corner and keeps it working. Returns { paint(user) } to repaint
 * once the real sign-in state is known.
 *  onSignIn: what "Sign in" does (default: Google sign-in, back to the account page)
 */
export function accountCorner(slot, { onSignIn } = {}) {
  const t = TEXT[(document.documentElement.lang || 'en').slice(0, 2)] || TEXT.en;
  const html = (user) => {
    if (!user) return `<button type="button" class="acct-signin" data-acct-signin aria-label="${esc(t.signIn)}">${PERSON}<span>${esc(t.signIn)}</span></button>`;
    const face = avatarHTML(user.avatar, { photo: user.photo || (/^https:/.test(user.avatar || '') ? user.avatar : ''), name: user.name || user.email });
    return `<button type="button" class="acct-btn" data-acct-btn aria-haspopup="menu" aria-expanded="false" aria-label="${esc(t.account)}" title="${esc(t.account)}">${face}</button>
      <div class="acct-menu" role="menu" hidden>
        <button type="button" class="acct-x" aria-label="${esc(t.close)}" title="${esc(t.close)}" data-acct-close>×</button>
        <div class="acct-who"><b>${esc(user.name || t.signedIn)}</b>${user.username ? `<span class="acct-user">@${esc(user.username)}</span>` : ''}<span>${esc(user.email)}</span></div>
        ${user.username ? `<a href="/account.html#profile" role="menuitem">${esc(t.profile)}</a>` : `<a href="/account.html#profile" role="menuitem" class="acct-todo">${esc(t.pick)}</a>`}
        <a href="/account.html" role="menuitem">${esc(t.drives)}</a>
        <a href="/leaderboard.html" role="menuitem">${esc(t.board)}</a>
        <button type="button" role="menuitem" data-acct-signout>${esc(t.signOut)}</button>
      </div>`;
  };
  const paint = (user) => {
    slot.classList.add('acct');
    slot.innerHTML = html(user);
  };
  const close = () => {
    const m = slot.querySelector('.acct-menu');
    if (m) m.hidden = true;
    slot.querySelector('[data-acct-btn]')?.setAttribute('aria-expanded', 'false');
  };
  slot.addEventListener('click', async (e) => {
    if (e.target.closest('[data-acct-signin]')) {
      if (onSignIn) return onSignIn();
      e.target.closest('[data-acct-signin]').disabled = true;
      const { signIn } = await import('./premium.js');
      return signIn('/account.html');
    }
    if (e.target.closest('[data-acct-btn]')) {
      const m = slot.querySelector('.acct-menu');
      m.hidden = !m.hidden;
      e.target.closest('[data-acct-btn]').setAttribute('aria-expanded', String(!m.hidden));
    }
    if (e.target.closest('[data-acct-close]')) close();
    if (e.target.closest('[data-acct-signout]')) {
      const { signOut } = await import('./premium.js');
      await signOut();
      location.reload();
    }
  });
  document.addEventListener('click', (e) => { if (!slot.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  paint(rememberedAccount());
  // signed in or out, or the profile changed, anywhere on this page (or in another tab)
  window.addEventListener('sawari-account', () => paint(rememberedAccount()));
  window.addEventListener('storage', (e) => { if (e.key === 'sawari-account') paint(rememberedAccount()); });
  return { paint };
}
