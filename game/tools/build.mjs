// Builds the game into single HTML files (everything inlined: styles, scripts, the font, the arcade games):
//   dist/index.html   the game
//   dist/test.html    the same plus window.__game for the Playwright tests
// Audio files are not inlined: assets/audio/ is copied to dist/audio/ (the audio engine fetches them over http),
// and every WAV is also converted to Opus (.ogg) and AAC (.m4a), about 10x smaller: tools/audio-convert.mjs.
// dist/_headers and dist/.htaccess tell the web server how long browsers may cache what (tools/cache-headers.mjs).
//
//   --no-audio-convert   (or AUDIO_CONVERT=0) ship the WAVs only
//   --no-minify          keep dist/index.html readable (npm run dev never minifies: easier debugging)
//
//   node tools/build.mjs            build once
//   node tools/build.mjs --watch    rebuild on every change
//   node tools/build.mjs --watch --serve [--port=8080]   and serve dist/ over http (npm run dev)
import * as esbuild from 'esbuild';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { convertAudio } from './audio-convert.mjs';
import { writeHeaderFiles } from './cache-headers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const watch = process.argv.includes('--watch');
const port = Number((process.argv.find(a => a.startsWith('--port=')) || '').slice(7)) || 8080;
const audioConvert = !process.argv.includes('--no-audio-convert') && process.env.AUDIO_CONVERT !== '0';
// the game's script and styles minified (about half the size, faster to parse on phones); not while developing
const minify = !watch && !process.argv.includes('--no-minify');

const common = {
  bundle: true, write: false, charset: 'utf8', logLevel: 'warning',
  loader: { '.html': 'text', '.woff2': 'dataurl' },
  // the wage audio engine lives in src/engine/wage; game code imports it as '@wage'
  alias: { '@wage': path.join(ROOT, 'src/engine/wage/src/index.js') },
};
const jsOpts = (entry, min = minify) => ({ ...common, minify: min, entryPoints: [path.join(ROOT, entry)], format: 'iife', banner: { js: "'use strict';" } });
const cssOpts = { ...common, minify, entryPoints: [path.join(ROOT, 'css/main.css')] };

// a script inside <script>: nothing in it may end the element or open an HTML comment
const safeScript = s => s.replace(/<\/script/gi, '<\\/script').replace(/<script/gi, '\\x3Cscript').replace(/<!--/g, '\\x3C!--');

function page(css, js) {
  const tpl = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  return tpl.replace('<!-- build:css -->', () => `<style>\n${css}</style>`).replace('<!-- build:js -->', () => `<script>\n${safeScript(js)}</script>`);
}

function copyDir(from, to) {
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) { copyDir(a, b); continue; }
    const sa = fs.statSync(a), sb = fs.existsSync(b) && fs.statSync(b);
    if (sb && sb.size === sa.size && sb.mtimeMs >= sa.mtimeMs) continue;   // unchanged since the last build
    fs.copyFileSync(a, b);
  }
}

async function buildAll() {
  const t0 = Date.now();
  const [css, game, test] = await Promise.all([esbuild.build(cssOpts), esbuild.build(jsOpts('src/main.js')), esbuild.build(jsOpts('src/debug/test-entry.js', false))]);
  const cssText = css.outputFiles[0].text;
  fs.mkdirSync(DIST, { recursive: true });
  fs.writeFileSync(path.join(DIST, 'index.html'), page(cssText, game.outputFiles[0].text));
  fs.writeFileSync(path.join(DIST, 'test.html'), page(cssText, test.outputFiles[0].text));
  copyDir(path.join(ROOT, 'assets/audio'), path.join(DIST, 'audio'));
  if (audioConvert) {
    try { await convertAudio({ root: ROOT, src: path.join(ROOT, 'assets/audio'), out: path.join(DIST, 'audio') }); }
    catch (e) { console.warn('audio: conversion failed, shipping the WAVs only:', e.message); }
  }
  writeHeaderFiles(DIST);
  console.log(`built dist/index.html (${Math.round(fs.statSync(path.join(DIST, 'index.html')).size / 1024)} kB${minify ? ', minified' : ''}) and dist/test.html in ${Date.now() - t0} ms`);
}

try { await buildAll(); } catch (e) { if (!watch) process.exit(1); }
if (watch) {
  let timer = null;
  for (const dir of ['src', 'css', 'assets', 'index.html']) {
    const p = path.join(ROOT, dir); if (!fs.existsSync(p)) continue;
    fs.watch(p, { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(() => buildAll().catch(() => {}), 80); });
  }
  console.log('watching src/, css/, assets/ and index.html …');
}
if (process.argv.includes('--serve')) (await import('./serve.mjs')).serve(port);
