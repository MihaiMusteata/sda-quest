#!/usr/bin/env node
// Extracts the mascot images (WebP data URIs in the MASCOT constant) from
// docs/reference/prototype.html into web/public/mascot/<pose>.webp.
// Usage: node scripts/extract-mascot.mjs [--check]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'docs/reference/prototype.html');
const outDir = join(root, 'web/public/mascot');
const check = process.argv.includes('--check');

const html = readFileSync(src, 'utf8');
const m = html.match(/const MASCOT=(\{.*?\});/s);
if (!m) {
  console.error('MASCOT constant not found in prototype.html');
  process.exit(1);
}
const mascot = JSON.parse(m[1]);
const expected = ['idle', 'laptop', 'ok', 'bad', 'hint', 'point', 'icon'];
mkdirSync(outDir, { recursive: true });

let missing = 0;
for (const pose of expected) {
  const uri = mascot[pose];
  if (!uri) {
    console.error(`missing pose: ${pose}`);
    missing++;
    continue;
  }
  const mm = uri.match(/^data:image\/(\w+);base64,(.+)$/);
  if (!mm) throw new Error(`pose ${pose} is not a base64 data URI`);
  const [, ext, b64] = mm;
  const file = join(outDir, `${pose}.${ext}`);
  if (check) {
    if (!existsSync(file)) {
      console.error(`not extracted: ${file}`);
      missing++;
    }
    continue;
  }
  const buf = Buffer.from(b64, 'base64');
  writeFileSync(file, buf);
  console.log(`${pose}.${ext}  ${buf.length} bytes`);
}
process.exit(missing ? 1 : 0);
