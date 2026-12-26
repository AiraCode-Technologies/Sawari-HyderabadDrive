import { execSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// The version shown in the website footer: package.json's version (bumped with every
// push) and the commit it was built from, so every deploy shows a new number.
const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf8'));
let commit = process.env.VERCEL_GIT_COMMIT_SHA || '';
if (!commit) {
  try {
    commit = execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    commit = '';
  }
}
const VERSION = `${pkg.version}${commit ? ` · ${commit.slice(0, 7)}` : ''}`;
const version = {
  name: 'sawari-version',
  transformIndexHtml: (html) => html.replaceAll('%SAWARI_VERSION%', VERSION),
  // /version.json: what open pages compare themselves with, to offer an update (src/updates.js)
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: VERSION }) });
  },
};

// Multi-page site: the website pages in English (root) and in Hindi, Urdu, Telugu,
// Kannada and Marathi (/hi/, /ur/, /te/, /kn/, /mr/), the blog (/blog/), a 404 page, plus the game itself (play.html).
const pages = ['index', 'routes', 'features', 'about'];
const input = { play: resolve(__dirname, 'play.html'), notFound: resolve(__dirname, '404.html'), privacy: resolve(__dirname, 'privacy.html'), terms: resolve(__dirname, 'terms.html'), refunds: resolve(__dirname, 'refunds.html'), contact: resolve(__dirname, 'contact.html'), account: resolve(__dirname, 'account.html'), leaderboard: resolve(__dirname, 'leaderboard.html'), llr: resolve(__dirname, 'llr.html') };
for (const lang of ['', 'hi', 'ur', 'te', 'kn', 'mr'])
  for (const p of pages) input[`${lang || 'en'}-${p}`] = resolve(__dirname, lang, `${p}.html`);
// The blog (English only), written to blog/ by tools/build-site.py from content/blog/.
for (const f of readdirSync(resolve(__dirname, 'blog')).filter((f) => f.endsWith('.html')))
  input[`blog-${f.replace(/\.html$/, '')}`] = resolve(__dirname, 'blog', f);

// `--mode itch` (tools/build-itch.mjs): the game page alone, with relative paths, for itch.io.
export default defineConfig(({ mode }) => ({
  plugins: [version],
  define: { __SAWARI_VERSION__: JSON.stringify(VERSION) },
  base: mode === 'itch' ? './' : '/',
  build: {
    chunkSizeWarningLimit: 900,
    outDir: mode === 'itch' ? 'dist-itch' : 'dist',
    rollupOptions: { input: mode === 'itch' ? { play: input.play } : input },
  },
}));
