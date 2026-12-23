#!/usr/bin/env node
/**
 * Optional script to download unmodified Pyodide core + NumPy wheels locally
 * into client/public/vendor/pyodide/ so LAN clients run Python offline without CDN calls.
 *
 * Pyodide is licensed under MPL-2.0 and kept strictly unmodified in its own folder
 * (gitignored), separate from the MIT-licensed Neural Forge source files.
 */
import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import crypto from 'node:crypto';

const VERSION = process.env.PYODIDE_VERSION || '0.27.5';
const BASE_URL = `https://cdn.jsdelivr.net/pyodide/v${VERSION}/full`;
const OUT_DIR = path.resolve(process.cwd(), 'client/public/vendor/pyodide');

const FILES = [
  'pyodide.mjs',
  'pyodide.js',
  'pyodide.asm.js',
  'pyodide.asm.wasm',
  'python_stdlib.zip',
  'pyodide-lock.json',
];

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https
      .get(url, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          file.close();
          fs.unlinkSync(dest);
          download(res.headers.location, dest).then(resolve, reject);
          return;
        }
        if (res.statusCode !== 200) {
          file.close();
          fs.unlinkSync(dest);
          reject(new Error(`HTTP ${res.statusCode} fetching ${url}`));
          return;
        }
        const hash = crypto.createHash('sha256');
        res.on('data', (chunk) => hash.update(chunk));
        res.pipe(file);
        file.on('finish', () => {
          file.close();
          resolve(hash.digest('hex'));
        });
      })
      .on('error', (err) => {
        file.close();
        if (fs.existsSync(dest)) fs.unlinkSync(dest);
        reject(err);
      });
  });
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const manifest = { version: VERSION, license: 'MPL-2.0', files: {} };
  console.log(`Fetching unmodified Pyodide v${VERSION} into ${OUT_DIR}...`);
  for (const name of FILES) {
    const dest = path.join(OUT_DIR, name);
    const sha256 = await download(`${BASE_URL}/${name}`, dest);
    manifest.files[name] = { sha256, bytes: fs.statSync(dest).size };
    console.log(`  ok  ${name} (${manifest.files[name].bytes} bytes)`);
  }
  fs.writeFileSync(path.join(OUT_DIR, 'VENDOR_MANIFEST.json'), JSON.stringify(manifest, null, 2));
  console.log('Done. Note: Neural Forge automatically uses Lite Verifier Mode if Pyodide is absent.');
}

main().catch((err) => {
  console.error('Pyodide download skipped/failed:', err.message);
  console.error('Neural Forge still runs 100% offline using Lite TS Verifier Mode.');
  process.exit(1);
});
