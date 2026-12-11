import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const [modelPath] = process.argv.slice(2);
if (!modelPath) {
  console.error('Usage: npm run pack:board -- <path-to-model.tflite>');
  process.exit(1);
}

const entryPath = 'dist/index.html';
const html = readFileSync(entryPath, 'utf8');
const bundlePath = html.match(/<script\b[^>]*\bsrc="\.\/(_expo\/[^"]+\.js)"/)?.[1];
if (!bundlePath || !readFileSync(`dist/${bundlePath}`, 'utf8').includes('window.BoardSDK')) {
  throw new Error('Build the web app with relative paths and the Board Web SDK before packaging.');
}

// web-pack skips large JavaScript files when scanning for the SDK reference.
const sdkMarker = '<!-- The Expo bundle uses window.BoardSDK. -->';
if (!html.includes(sdkMarker)) {
  writeFileSync(entryPath, html.replace('</head>', `${sdkMarker}\n</head>`));
}

copyFileSync(modelPath, 'dist/model.tflite');
const result = spawnSync(process.execPath, [
  'node_modules/@board.fun/web-pack/pack.mjs',
  'dist',
  '--name', 'Taylor the Turtle',
  '--icon', 'favicon.ico',
], { stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
