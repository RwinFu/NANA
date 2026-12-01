import { defineConfig } from 'vite';
import { resolve, dirname } from 'node:path';

// NAZANIN — a personal edition for Danial and Nazanin, published at /NANA/NAZI/.
// Same game, its own content module, door sign and media folder (nazi-public/). Neither the original
// personal photos (public/) nor the sale edition's media are copied into this build.
const root = process.cwd();
const replacements = new Map([
  [resolve(root, 'src/memories.js'), resolve(root, 'src/nazi-content.js')],
  [resolve(root, 'src/sign-outline.js'), resolve(root, 'src/nazi-sign-outline.js')],
]);
const query = (url) => (url.includes('?') ? url.slice(url.indexOf('?')) : '');
function naziEdition() {
  return {
    name: 'nazi-edition',
    enforce: 'pre',
    async resolveId(source, importer) {
      if (!importer || !source.startsWith('.')) return null;
      const id = resolve(dirname(importer.split('?')[0]), source);
      return replacements.get(id) || null;
    },
    // In development the pages answer at the same addresses as on GitHub Pages: /NAZI/ and /NAZI/guest/.
    // `/` opens the full house too, so the live preview shows it straight away.
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const url = req.url || '/';
        if (/^\/NAZI\/guest(?:\/?(?:\?|$)|\/index\.html(?:\?|$))/.test(url) || /^\/guest(?:\/?(?:\?|$))/.test(url)) {
          req.url = '/nazi-guest.html' + query(url);
        } else if (/^\/NAZI(?:\/?(?:\?|$)|\/index\.html(?:\?|$))/.test(url) || url === '/' || url.startsWith('/?')) {
          req.url = '/nazi.html' + query(url);
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [naziEdition()],
  base: './',
  publicDir: 'nazi-public',
  build: {
    outDir: 'dist-nazi',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(root, 'nazi.html'),
        guest: resolve(root, 'nazi-guest.html'),
      },
    },
  },
  server: { host: '0.0.0.0', allowedHosts: true },
  preview: { host: '0.0.0.0', allowedHosts: true },
});
