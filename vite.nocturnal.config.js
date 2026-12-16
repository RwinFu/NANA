import { defineConfig } from 'vite';
import { resolve, dirname } from 'node:path';
const root = process.cwd();
const replacements = new Map([
  [resolve(root, 'src/memories.js'), resolve(root, 'src/nocturnal-content.js')],
  [resolve(root, 'src/guest.js'), resolve(root, 'src/nocturnal-guest.js')],
  [resolve(root, 'src/sign-outline.js'), resolve(root, 'src/nocturnal-sign-outline.js')],
]);
function nocturnalEdition() {
  return {
    name: 'nocturnal-think-edition', enforce: 'pre',
    resolveId(source, importer) {
      if (!importer || !source.startsWith('.')) return null;
      return replacements.get(resolve(dirname(importer.split('?')[0]), source)) || null;
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url || '/';
        // Keep the nocturnal URL in the browser so the viewer builds the guest edition's character look.
        if (/^\/nocturnal-think\/tools\/characters\/?(?:\?.*)?$/.test(url)) {
          req.url = '/tools/nocturnal-media/characters.html' + (url.includes('?') ? url.slice(url.indexOf('?')) : '');
          next();
          return;
        }
        if (/^\/(?:\?.*)?$/.test(url)) { res.statusCode = 302; res.setHeader('Location', '/nocturnal-think/'); res.end(); return; }
        if (/^\/nocturnal-think(?:\/|\?|$)/.test(url)) req.url = '/nocturnal-guest.html' + (url.includes('?') ? url.slice(url.indexOf('?')) : '');
        next();
      });
    },
  };
}
export default defineConfig({
  plugins: [nocturnalEdition()], base: './', publicDir: 'nocturnal-public',
  build: { outDir: 'dist-nocturnal', emptyOutDir: true, rollupOptions: { input: { guest: resolve(root, 'nocturnal-guest.html') } } },
  server: { host: '0.0.0.0', allowedHosts: true }, preview: { host: '0.0.0.0', allowedHosts: true },
});
