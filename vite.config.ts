import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Turns the build into one self-contained HTML file: JS, CSS and every
 * reaction photo inside it, nothing next to it.
 *
 * A module script fetched from a file:// page is blocked as a cross-origin
 * request, so a normal Vite build gives a blank screen when you double-click
 * index.html. Inline code has nothing to fetch. The photos go in as data URIs
 * for the same reason the code does: a file that needs a folder beside it
 * breaks the moment someone copies only the file.
 */
function singleFile(): Plugin {
  const photoDir = resolve(__dirname, 'public/reactions');

  return {
    name: 'single-file',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const html = Object.values(bundle).find(
        (f) => f.type === 'asset' && f.fileName.endsWith('.html'),
      );
      if (html?.type !== 'asset') return;
      let source = String(html.source);

      for (const [fileName, chunk] of Object.entries(bundle)) {
        if (fileName.endsWith('.js') && chunk.type === 'chunk') {
          // A literal </script> inside the code would close the tag early.
          let code = chunk.code.replace(/<\/script/gi, '<\\/script');
          // Paths in config/reactions.ts become the photos themselves. split/join
          // is a literal replace; no regex, no `$` patterns to trip over.
          for (const photo of readdirSync(photoDir).filter((f) => f.endsWith('.jpg'))) {
            const data = readFileSync(resolve(photoDir, photo)).toString('base64');
            code = code.split(`reactions/${photo}`).join(`data:image/jpeg;base64,${data}`);
          }
          // Replacer function, not a string: minified React contains `$&`,
          // which a string replacement would expand into the matched tag.
          source = source.replace(
            new RegExp(`<script[^>]*src="[^"]*${fileName}"[^>]*></script>`),
            () => `<script type="module">${code}</script>`,
          );
          delete bundle[fileName];
        }
        if (fileName.endsWith('.css') && chunk.type === 'asset') {
          source = source.replace(
            new RegExp(`<link[^>]*href="[^"]*${fileName}"[^>]*>`),
            () => `<style>${String(chunk.source)}</style>`,
          );
          delete bundle[fileName];
        }
      }

      html.source = source;
    },
  };
}

export default defineConfig({
  // Relative paths, so the dev server and the built file resolve the same
  // reaction photo strings from config/reactions.ts.
  base: './',
  plugins: [react(), singleFile()],
  build: {
    // docs/, not dist/: the built app is committed with the source, so a fresh
    // clone opens by double-clicking docs/index.html, and GitHub Pages can
    // serve the same folder as a live site with no build step.
    outDir: 'docs',
    // The photos are already inside index.html; copying them again would only
    // leave a folder nothing reads.
    copyPublicDir: false,
  },
  server: {
    // getUserMedia needs a secure context. localhost counts as secure,
    // so plain HTTP is fine here. If you open the dev server from another
    // device on your LAN, use `npm run dev -- --host` plus an HTTPS tunnel.
    port: 5173,
    open: true,
  },
  // MediaPipe ships its own wasm loader; keep it out of the dep pre-bundle
  // so the .wasm assets resolve from the CDN path we pass to FilesetResolver.
  optimizeDeps: { exclude: ['@mediapipe/tasks-vision'] },
});
