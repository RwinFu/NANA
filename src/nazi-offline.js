// Offline for the NAZI edition: registers the service worker that scripts/build-nazi.mjs writes next to the
// pages (dist-nazi/sw.js, served from /NANA/NAZI/sw.js -- see scripts/nazi-sw.js). After the first visit the
// house opens with no internet at all, and on a weak connection it opens from the phone instead of the network.
//
// Only the NAZI pages load this module (nazi.html and nazi-guest.html), and only a built site has a worker:
// in development there is no sw.js, and a worker there would only serve stale files to the editor.
import { assetUrl } from './guest.js';

export function registerOffline({ env = import.meta.env, nav = typeof navigator === 'undefined' ? null : navigator, win = typeof window === 'undefined' ? null : window } = {}) {
  if (!env?.PROD || !nav?.serviceWorker || !win) return false;
  // after the house has loaded: installing fetches the whole site, and that must not compete with the
  // photos the page is waiting for (most of them then come straight from the browser's HTTP cache).
  const start = () => nav.serviceWorker.register(assetUrl('sw.js')).catch(() => {});
  if (win.document?.readyState === 'complete') win.setTimeout(start, 3000);
  else win.addEventListener('load', () => win.setTimeout(start, 3000), { once: true });
  return true;
}

registerOffline();
