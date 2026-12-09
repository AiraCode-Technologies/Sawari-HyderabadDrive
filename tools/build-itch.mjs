// Builds the itch.io upload: the game alone (play.html as index.html) with every route open,
// no sign-in and no shop, zipped as sawari-itch.zip in the project folder.
//   npm run build:itch
// Upload the zip on itch.io as an HTML game ("This file will be played in the browser").
import { execFileSync } from 'node:child_process';
import { existsSync, renameSync, rmSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'dist-itch');
const zip = resolve(root, 'sawari-itch.zip');

// Empty account settings switch accounts and the shop off. Values already in the environment
// win over .env.local, so the live site's settings stay out of this build.
const env = { ...process.env, VITE_TARGET: 'itch', VITE_API_URL: '', VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' };
execFileSync(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'itch'], { cwd: root, env, stdio: 'inherit' });

renameSync(resolve(out, 'play.html'), resolve(out, 'index.html'));
// website-only files copied from public/
for (const f of ['blog', 'sitemap.xml', 'robots.txt', 'ads.txt', 'llms.txt', 'llms-full.txt', 'site.webmanifest', 'og-image.jpg', 'version.json'])
  rmSync(resolve(out, f), { recursive: true, force: true });
for (const f of readdirSync(resolve(out, 'img'))) if (f !== 'vehicles') rmSync(resolve(out, 'img', f));
for (const f of readdirSync(out)) if (/^google\w+\.html$|^[0-9a-f]{32}\.txt$/.test(f)) rmSync(resolve(out, f));

// the account settings must not be in the upload
const js = readdirSync(resolve(out, 'assets')).filter((f) => f.endsWith('.js')).map((f) => readFileSync(resolve(out, 'assets', f), 'utf8')).join('\n');
if (/supabase\.co|sawari-api/.test(js)) throw new Error('The itch build still has the account settings in it');

if (existsSync(zip)) rmSync(zip);
// Windows' tar writes zips with forward slashes, which itch.io needs
const tar = process.platform === 'win32' ? resolve(process.env.SystemRoot || 'C:/Windows', 'System32/tar.exe') : 'zip';
if (process.platform === 'win32') execFileSync(tar, ['-a', '-c', '-f', zip, ...readdirSync(out)], { cwd: out, stdio: 'inherit' });
else execFileSync('zip', ['-r', '-q', zip, '.'], { cwd: out, stdio: 'inherit' });
console.log(`\nitch.io upload: ${zip}`);
