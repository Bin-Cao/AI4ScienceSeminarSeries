#!/usr/bin/env node
'use strict';
// Assemble a fresh Pages artifact from the site's entry points, never the source tree.
const fs = require('node:fs');
const path = require('node:path');

function publishedFiles(dist) {
  const files = new Set([
    'index.html', 'CNAME',
    'assets/type/Newsreader-OFL.txt', 'assets/type/NotoSerifSC-OFL.txt'
  ]);
  // The archive builds its session links at runtime from the IDs in content.js.
  const content = fs.readFileSync(path.join(dist, 'content.js'), 'utf8');
  for (const [, id] of content.matchAll(/\bid\b["']?\s*:\s*["'](\d{3,})["']/g)) files.add(`seminars/${id}/index.html`);

  // Walk newly discovered styles and scripts too. Include srcset candidates,
  // original-size links and images rendered by JS (dialogs, profiles and logos).
  for (const name of files) {
    if (!/\.(html|css|js)$/.test(name)) continue;
    const text = fs.readFileSync(path.join(dist, name), 'utf8');
    for (const [, file] of text.matchAll(/(?:src|href)\s*=\s*["'](?:\.\.?\/)*([\w-]+\.(?:css|js))\b/g)) files.add(file);
    for (const [asset] of text.matchAll(/\bassets\/[\w/-]+\.(?:avif|webp|png|jpe?g|svg|woff2|mp4)\b/g)) files.add(asset);
  }
  return files;
}

if (require.main === module) {
  const dist = path.resolve(__dirname, '../dist');
  const output = process.argv[2];
  if (!output) throw new Error('Usage: node site/scripts/prepare-pages.cjs <empty output directory>');
  fs.mkdirSync(output, { recursive: true });
  if (fs.readdirSync(output).length) throw new Error('Use an empty directory to avoid publishing stale files.');
  const files = publishedFiles(dist);
  let bytes = 0;
  for (const name of files) {
    const source = path.join(dist, name);
    const target = path.join(output, name);
    if (fs.realpathSync(source) !== source) throw new Error(`Unexpected symlink: ${name}`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
    bytes += fs.statSync(target).size;
  }
  console.log(`GitHub Pages: ${files.size} files, ${bytes} bytes`);
}

module.exports = { publishedFiles };
