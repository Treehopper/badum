import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import { existsSync, readFileSync } from 'node:fs';

/** BASE_PATH=/badum/ for GitHub Pages project sites. */
const base = process.env.BASE_PATH ?? '/';

/**
 * The manifest link as an inline head script, the way the home-screen app that runs without browser controls on
 * the iPhone has it (as in Chapter 0). Rewritten in generateBundle: vite-plugin-pwa injects the link after
 * transformIndexHtml, and this runs before the service worker precaches the page.
 */
function manifestByHeadScript(): Plugin {
  return {
    name: 'manifest-by-head-script',
    enforce: 'post',
    generateBundle(_, bundle) {
      const page = bundle['index.html'];
      if (page?.type !== 'asset' || typeof page.source !== 'string') return;
      page.source = page.source.replace(/<link rel="manifest" href="([^"]+)">/, (_m, href: string) =>
        `<script>(function () { var l = document.createElement('link'); l.rel = 'manifest'; l.href = ${JSON.stringify(href)}; document.head.appendChild(l); })();</script>`);
    },
  };
}

/**
 * HTTPS on the home network when tools/local-https.sh has made a certificate: the iPhone then gets the full PWA
 * (service worker, offline use, share sheet) from this Mac. The preview server also hands out the local certificate
 * authority at /ca.crt, for the iPhone to install and trust once.
 */
const certs = '.cache/certs/';
const https = !process.env.NO_HTTPS && existsSync(certs + 'server.crt') ? { key: readFileSync(certs + 'server.key'), cert: readFileSync(certs + 'server.crt') } : undefined;
function serveLocalCa(): Plugin {
  return {
    name: 'serve-local-ca',
    configurePreviewServer(server) {
      server.middlewares.use(base + 'ca.crt', (_req, res) => {
        res.setHeader('Content-Type', 'application/x-x509-ca-cert');
        res.setHeader('Content-Disposition', 'attachment; filename="laughprint-local-ca.crt"');
        res.end(readFileSync(certs + 'ca.crt'));
      });
    },
  };
}

/**
 * The joke packs in packs/ (built by tools/build-jokes/assemble.ts, not committed: their jokes may not be shared)
 * at <base>packs/, for the dev and preview servers only. The build leaves them out, so GitHub Pages and a store
 * build never carry them; on this Mac's server, Settings › Joke packs offers them from packs/index.json.
 */
function servePacks(): Plugin {
  // a block, not an expression: a hook that returns a function gets it called as a post hook
  const serve = (server: { middlewares: { use: (path: string, fn: (req: { url?: string }, res: import('node:http').ServerResponse, next: () => void) => void) => unknown } }) => {
    server.middlewares.use(base + 'packs', (req, res, next) => {
      const name = decodeURIComponent((req.url ?? '').split('?')[0].replace(/^\//, ''));
      if (!/^[\w.-]+\.json$/.test(name) || !existsSync('packs/' + name)) return next();
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-cache');
      res.end(readFileSync('packs/' + name));
    });
  };
  return { name: 'serve-packs', configureServer: serve, configurePreviewServer: serve };
}

export default defineConfig({
  base,
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['icons/*.png', 'favicon.svg'],
      manifest: {
        name: 'Badum',
        short_name: 'Badum',
        description: 'Swipe jokes and learn what makes you laugh.',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        scope: '.',
        // the default (neon) theme's background, as in index.html
        background_color: '#09090f',
        theme_color: '#09090f',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // the joke pool is precached too: the app works fully offline after the first visit
        globPatterns: ['**/*.{js,css,html,svg,png,json,webmanifest}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
    manifestByHeadScript(),
    servePacks(),
    ...(https ? [serveLocalCa()] : []),
  ],
  build: { target: ['es2022', 'safari16'] },
  server: { host: true, https },
  preview: { host: true, https },
});
