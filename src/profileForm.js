// The profile form, as a popup: the first time a player signs in ("Welcome: choose your
// username"), and later from their account to edit it. Username (unique, checked as they type),
// name, avatar, country, city, date of birth and driving status.
import './profile-form.css';
import { loadingLine } from './loader.js';
import { ICONS, ICON_NAMES, COLOURS, avatarHTML } from './avatars.js';
import { checkUsername, saveProfile, getProfile } from './premium.js';

// every country, named in English by the browser
const CODES = 'AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG KP MK NO OM PK PW PS PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA KR SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW'.split(' ');
let names = null;
export function countryName(code) {
  try {
    names ||= new Intl.DisplayNames(['en'], { type: 'region' });
    return names.of(code) || code;
  } catch {
    return code;
  }
}
const countries = () => CODES.map((c) => [c, countryName(c)]).sort((a, b) => a[1].localeCompare(b[1]));

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const CITIES = ['Hyderabad', 'Secunderabad', 'Warangal', 'Karimnagar', 'Nizamabad', 'Khammam', 'Vijayawada', 'Visakhapatnam', 'Guntur', 'Tirupati', 'Bengaluru', 'Chennai', 'Mumbai', 'Pune', 'Delhi', 'New Delhi', 'Gurugram', 'Noida', 'Kolkata', 'Ahmedabad', 'Jaipur', 'Lucknow', 'Kochi', 'Coimbatore', 'Mysuru', 'Nagpur', 'Indore', 'Bhopal', 'Chandigarh', 'Dubai', 'Abu Dhabi', 'Riyadh', 'Jeddah', 'Doha', 'Muscat', 'Kuwait City', 'London', 'New York', 'Dallas', 'San Francisco', 'Toronto', 'Sydney', 'Melbourne', 'Singapore'];
const DRIVER = [['', 'Prefer not to say'], ['learner', 'Learning to drive'], ['licensed', 'I have a licence'], ['instructor', 'Driving instructor']];

/**
 * Opens the form. `data` is the backend's profile answer ({ profile, google, suggestedCountry }).
 * Resolves with the saved profile, or null if the player closed it.
 */
export function openProfileForm(data, { welcome = false } = {}) {
  return new Promise((resolve) => {
    const p = data.profile || {};
    const google = data.google || {};
    let avatar = p.avatar || (google.avatar ? 'google' : 'p:car:amber');
    let icon = /^p:([a-z]+):/.exec(avatar)?.[1] || 'car';
    let colour = /^p:[a-z]+:([a-z]+)$/.exec(avatar)?.[1] || 'amber';
    // a suggestion from their Google name, only if it would be allowed
    let suggest = (google.name || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 16).replace(/_+$/, '');
    if (!/^[a-z0-9_]{3,20}$/.test(suggest) || /^\d+$/.test(suggest) || /^(sawari|admin|support|airacode)/.test(suggest)) suggest = '';
    const o = document.createElement('div');
    o.className = 'pf-overlay';
    o.innerHTML = `<form class="pf-dialog" novalidate role="dialog" aria-modal="true" aria-labelledby="pf-title">
      <button type="button" class="pf-x" aria-label="Close" title="Close" data-close>×</button>
      <h2 id="pf-title">${welcome ? 'Welcome to Sawari' : 'Edit your profile'}</h2>
      <p class="pf-sub">${welcome ? 'Choose a username to finish signing up. It shows on the leaderboards with your best scores; your email and date of birth never do.' : 'Your username and avatar show on the leaderboards. Your email, name and date of birth stay private.'}</p>
      <div class="pf-avatar-row">
        <div class="pf-preview" data-preview></div>
        <div class="pf-pick">
          <div class="pf-label">Avatar</div>
          <div class="pf-icons" role="radiogroup" aria-label="Avatar">
            ${google.avatar ? `<button type="button" class="pf-ic" data-google aria-label="Your Google photo" title="Your Google photo"><img src="${esc(google.avatar)}" alt="" referrerpolicy="no-referrer" /></button>` : ''}
            ${Object.keys(ICONS).map((k) => `<button type="button" class="pf-ic" data-icon="${k}" aria-label="${esc(ICON_NAMES[k])}" title="${esc(ICON_NAMES[k])}">${avatarHTML(`p:${k}:${colour}`)}</button>`).join('')}
          </div>
          <div class="pf-colours" role="radiogroup" aria-label="Colour">${Object.entries(COLOURS).map(([k, c]) => `<button type="button" class="pf-col" data-colour="${k}" style="background:${c}" aria-label="${k}" title="${k}"></button>`).join('')}</div>
        </div>
      </div>
      <label class="pf-f">Username <small>${'3 to 20 characters: lowercase letters, digits and _'}</small>
        <span class="pf-at"><span>@</span><input name="username" autocomplete="username" maxlength="20" spellcheck="false" value="${esc(p.username || '')}" placeholder="${esc(suggest || 'your_name')}" required /></span>
        <span class="pf-check" data-check aria-live="polite"></span></label>
      <div class="pf-grid">
        <label class="pf-f">Your name <small>not shown on leaderboards</small><input name="display_name" maxlength="40" autocomplete="name" value="${esc(p.display_name ?? google.name ?? '')}" /></label>
        <label class="pf-f">Country <small>for your country's leaderboard</small><select name="country">${countries().map(([c, n]) => `<option value="${c}" ${(p.country || data.suggestedCountry || 'IN') === c ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
        <label class="pf-f">City <small>for your city's leaderboard</small><input name="city" maxlength="60" list="pf-cities" autocomplete="address-level2" value="${esc(p.city || '')}" placeholder="Hyderabad" /><datalist id="pf-cities">${CITIES.map((c) => `<option value="${c}">`).join('')}</datalist></label>
        <label class="pf-f">Date of birth <small>optional, private</small><input name="birth_date" type="date" max="${new Date().toISOString().slice(0, 10)}" value="${esc(p.birth_date || '')}" /></label>
        <label class="pf-f">Driving <small>optional</small><select name="driver">${DRIVER.map(([v, l]) => `<option value="${v}" ${(p.driver || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </div>
      <p class="pf-msg" role="alert" data-msg></p>
      <div class="pf-actions"><button type="submit" class="pf-primary">${welcome ? 'Save and start driving' : 'Save profile'}</button><button type="button" class="pf-secondary" data-close>${welcome ? 'Later' : 'Cancel'}</button></div>
    </form>`;
    const f = o.querySelector('form');
    const paint = () => {
      o.querySelector('[data-preview]').innerHTML = avatarHTML(avatar, { photo: google.avatar, name: f.display_name.value || f.username.value });
      o.querySelectorAll('[data-icon]').forEach((b) => { b.innerHTML = avatarHTML(`p:${b.dataset.icon}:${colour}`); b.classList.toggle('on', avatar === `p:${b.dataset.icon}:${colour}`); });
      o.querySelector('[data-google]')?.classList.toggle('on', avatar === 'google');
      o.querySelectorAll('[data-colour]').forEach((b) => b.classList.toggle('on', b.dataset.colour === colour && avatar !== 'google'));
    };
    const done = (v) => { o.remove(); resolve(v); };
    o.addEventListener('click', (e) => {
      if (e.target === o || e.target.closest('[data-close]')) return done(null);
      const ic = e.target.closest('[data-icon]');
      if (ic) { icon = ic.dataset.icon; avatar = `p:${icon}:${colour}`; paint(); }
      const col = e.target.closest('[data-colour]');
      if (col) { colour = col.dataset.colour; avatar = `p:${icon}:${colour}`; paint(); }
      if (e.target.closest('[data-google]')) { avatar = 'google'; paint(); }
    });
    o.addEventListener('keydown', (e) => { if (e.key === 'Escape') done(null); e.stopPropagation(); });
    o.addEventListener('keyup', (e) => e.stopPropagation());
    // is the username free? (asked a moment after they stop typing)
    const check = o.querySelector('[data-check]');
    let timer = 0, lastOk = null;
    f.username.addEventListener('input', () => {
      f.username.value = f.username.value.toLowerCase().replace(/[^a-z0-9_]/g, '');
      clearTimeout(timer);
      lastOk = null;
      check.className = 'pf-check';
      check.textContent = '';
      if (!f.username.value) return;
      timer = setTimeout(async () => {
        const name = f.username.value;
        if (name === (p.username || '')) { check.textContent = 'This is your username.'; lastOk = true; return; }
        check.innerHTML = loadingLine('Checking…');
        const r = await checkUsername(name).catch(() => null);
        if (f.username.value !== name) return;
        lastOk = !!r?.ok;
        check.className = 'pf-check ' + (r?.ok ? 'ok' : 'bad');
        check.textContent = r?.ok ? `@${name} is free.` : r?.reason || 'Couldn’t check right now.';
      }, 350);
    });
    f.display_name.addEventListener('input', paint);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = o.querySelector('[data-msg]');
      msg.textContent = '';
      if (!f.username.value) { msg.textContent = 'Choose a username.'; return f.username.focus(); }
      if (lastOk === false) { msg.textContent = check.textContent; return f.username.focus(); }
      const btn = f.querySelector('[type=submit]');
      btn.disabled = true;
      try {
        const saved = await saveProfile({ username: f.username.value, display_name: f.display_name.value, avatar, country: f.country.value, city: f.city.value, birth_date: f.birth_date.value || null, driver: f.driver.value || null });
        done(saved);
      } catch (err) {
        msg.textContent = err.message;
        if (/username/i.test(err.message)) f.username.focus();
      } finally {
        btn.disabled = false;
      }
    });
    document.body.appendChild(o);
    paint();
    if (!p.username && suggest.length >= 3) { f.username.value = suggest; f.username.dispatchEvent(new Event('input')); }
    setTimeout(() => f.username.focus(), 50);
  });
}

/** For a signed-in player without a username yet: the welcome form. Resolves with the profile
 *  (or null if they chose "Later"). */
export async function welcomeIfNeeded() {
  const d = await getProfile().catch(() => null);
  if (!d) return null;
  if (d.profile) return d.profile;
  return openProfileForm(d, { welcome: true });
}
