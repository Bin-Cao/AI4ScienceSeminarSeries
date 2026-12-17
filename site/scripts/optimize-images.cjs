#!/usr/bin/env node
'use strict';
// Rebuild browser assets from originals; never recompress an optimized file.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
let sharp;
try { sharp = require('sharp'); } catch {
  const runtime = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json');
  sharp = createRequire(runtime)('sharp');
}
const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? path.resolve(args[args.indexOf(name) + 1]) : fallback;
const root = option('--site-root', path.resolve(__dirname, '..'));
const outRoot = option('--output-root', root);
const assets = path.join(root, 'dist/assets');
const posterDisplay = { width: 900, quality: 88 };
const posterThumbnail = { width: 560, quality: 88 };
const knotDisplay = { width: 1480, quality: 88 };
const knotSmall = { width: 820, quality: 88 };
const portrait = { width: 576, height: 540, quality: 90 };
const recap = { width: 1600, quality: 90 };
const institution = { width: 612, height: 210 };
const squareLogos = new Set(['institutions/tsinghua.svg', 'institutions/ustc.svg']);
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (entry.name === 'optimized') return [];
    const p = path.join(dir, entry.name);
    return entry.isDirectory() ? files(p) : [p];
  });
}
function compactSvg(text) {
  let result = text.replace(/<\?xml[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<!DOCTYPE[^>]*>/g, '');
  // Remove only unreferenced pattern definitions; all geometry stays exact.
  result = result.replace(/<pattern\b[^>]*\bid="([^"]+)"[^>]*>[\s\S]*?<\/pattern>/g, (whole, id) => {
    const outside = result.replace(whole, '');
    return outside.includes('#' + id) ? whole : '';
  });
  if (!/<(?:text|tspan)\b/.test(result)) result = result.replace(/>\s+</g, '><');
  result = result.replace(/\b(d|points)="([^"]*)"/g, (_, name, data) => `${name}="${data.replace(/\s+/g, ' ').trim()}"`);
  return result.trim() + '\n';
}
async function decoded(buffer, vector = false) {
  return sharp(buffer, vector ? { density: 288 } : {}).ensureAlpha().raw().toBuffer();
}
async function webp(original, relative, { width, height, quality, vector = false } = {}) {
  const image = sharp(original, vector ? { density: 288 } : {}).rotate();
  if (width || height) image.resize({ width, height, fit: 'inside', withoutEnlargement: true });
  if (quality) {
    const { data, info } = await image.webp({ quality, effort: 6, smartSubsample: true }).toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height, mode: `WebP quality ${quality}` };
  }

  const { data: pixels, info } = await image.toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const data = await sharp(pixels, { raw: { width: info.width, height: info.height, channels: info.channels } })
    .webp({ lossless: true, effort: 6 }).toBuffer();
  const after = await decoded(data);
  if (pixels.length !== after.length) throw new Error(`Lossless dimensions changed: ${relative}`);
  for (let alpha = 3; alpha < pixels.length; alpha += 4) {
    // Fully transparent pixels can have arbitrary RGB values.
    if (pixels[alpha] === 0 && after[alpha] === 0) {
      pixels.fill(0, alpha - 3, alpha);
      after.fill(0, alpha - 3, alpha);
    }
  }
  if (!pixels.equals(after)) throw new Error(`Lossless pixel comparison failed: ${relative}`);
  return { data, width: info.width, height: info.height, mode: 'lossless WebP' };
}
async function optimize(original, relative, { width, height }) {
  const logo = relative.startsWith('institutions/');
  if (/\.svg$/i.test(relative)) {
    const data = Buffer.from(compactSvg(original.toString('utf8')));
    const [before, after] = await Promise.all([decoded(original, true), decoded(data, true)]);
    if (!before.equals(after)) throw new Error(`SVG raster comparison failed: ${relative}`);
    // Large vector logos benefit from a lossless rendition at 3× their display size.
    if (logo && Math.min(original.length, data.length) > 50 * 1024) {
      const dimensions = squareLogos.has(relative) ? { width: 210, height: 210 } : institution;
      const raster = await webp(original, relative, { ...dimensions, vector: true });
      if (raster.data.length < data.length * 0.98) return raster;
    }
    return { data, width, height, mode: 'pixel-verified SVG minification' };
  }
  if (logo) return webp(original, relative, institution);
  if (relative === 'scimindbin.jpg') return webp(original, relative);
  if (relative === 'trefoil.png') return webp(original, relative, knotDisplay);
  if (relative.startsWith('posters/')) return webp(original, relative, posterDisplay);
  if (relative.startsWith('recaps/')) return webp(original, relative, recap);
  if (/^(committee|speakers)\//.test(relative)) return webp(original, relative, portrait);
  return webp(original, relative, { quality: 94 });
}
function writeAsset(target, data) {
  const dst = path.join(outRoot, 'dist', target);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, data);
}
async function main() {
  const entries = [];
  for (const source of files(assets).filter(p => /\.(png|jpe?g|svg)$/i.test(p)).sort()) {
    const relative = path.relative(assets, source).split(path.sep).join('/');
    const original = fs.readFileSync(source);
    const meta = await sharp(original).metadata();
    const candidate = await optimize(original, relative, meta);
    const useful = candidate.data.length < original.length * 0.98;
    const optimized = useful ? candidate : { data: original, width: meta.width, height: meta.height, mode: 'original already compact' };
    const stem = relative.slice(0, -path.extname(relative).length);
    const extension = candidate.mode === 'pixel-verified SVG minification' ? '.svg' : '.webp';
    const target = useful ? 'assets/optimized/' + stem + extension : 'assets/' + relative;
    if (useful) writeAsset(target, optimized.data);
    const entry = {
      source: 'assets/' + relative,
      target,
      width: meta.width,
      height: meta.height,
      outputWidth: optimized.width,
      outputHeight: optimized.height,
      originalBytes: original.length,
      optimizedBytes: optimized.data.length,
      mode: optimized.mode,
      sourceSha256: hash(original),
      optimizedSha256: hash(optimized.data)
    };
    const small = relative === 'trefoil.png' ? knotSmall : relative.startsWith('posters/') ? posterThumbnail : null;
    if (small && optimized.width > small.width) {
      const thumb = await webp(original, relative, small);
      if (thumb.data.length < optimized.data.length * 0.98) {
        const thumbTarget = 'assets/optimized/' + stem + '-thumb.webp';
        writeAsset(thumbTarget, thumb.data);
        entry.thumbnail = {
          target: thumbTarget,
          width: thumb.width,
          height: thumb.height,
          optimizedBytes: thumb.data.length,
          mode: thumb.mode,
          optimizedSha256: hash(thumb.data)
        };
      }
    }
    entries.push(entry);
    const thumbnail = entry.thumbnail ? ` (thumbnail: ${entry.thumbnail.optimizedBytes})` : '';
    console.log(`${relative}: ${original.length} -> ${entry.optimizedBytes}${thumbnail}`);
  }
  const report = {
    policy: 'Preserve originals and aspect ratios. Generate display-sized WebP for photos, posters, the trefoil and recaps, with smaller versions of posters and the trefoil. Use lossless encoding for logos and QR. Keep originals when encoding saves less than 2%.',
    entries
  };
  fs.mkdirSync(outRoot, { recursive: true });
  fs.writeFileSync(path.join(outRoot, 'image-optimization.json'), JSON.stringify(report, null, 2) + '\n');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
