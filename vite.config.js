import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Yalnız geliştirme sunucusunda: tarayıcıda üretilen PNG'yi diske yazar (görsel kalite kontrolü için).
// Hedef klasör: SNAPSHOT_DIR ortam değişkeni ya da sistem geçici klasörü.
function snapshotSink() {
  return {
    name: 'dev-snapshot-sink',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__snapshot', (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; res.end(); return; }
        const url = new URL(req.url, 'http://x');
        const name = (url.searchParams.get('name') || 'buket').replace(/[^a-z0-9_-]/gi, '_');
        const dir = process.env.SNAPSHOT_DIR || path.join(os.tmpdir(), 'my-darling-snapshots');
        fs.mkdirSync(dir, { recursive: true });
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => {
          const file = path.join(dir, `${name}.png`);
          fs.writeFileSync(file, Buffer.concat(chunks));
          res.end(file);
        });
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [snapshotSink(), viteSingleFile({ removeViteModuleLoader: true })],
  build: {
    target: 'es2020',
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 4000,
  },
});
