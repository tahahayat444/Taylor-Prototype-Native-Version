import { cp, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const outputDirectory = resolve(process.argv[2] ?? 'dist');
const indexPath = resolve(outputDirectory, 'index.html');
let html = await readFile(indexPath, 'utf8');

await cp(resolve('public'), outputDirectory, { recursive: true, force: true });

const headMarkup = [
  '<link rel="manifest" href="./manifest.json" />',
  '<link rel="stylesheet" href="./pwa.css" />',
].join('\n  ');
const registrationScript = `<script>
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch((error) => {
          console.error('Service worker registration failed:', error);
        });
      });
    }
  </script>`;

if (!html.includes('</head>') || !html.includes('</body>')) {
  throw new Error(`Expo export did not produce the expected HTML document at ${indexPath}`);
}

if (!html.includes('rel="manifest"')) {
  html = html.replace('</head>', `  ${headMarkup}\n</head>`);
}

if (!html.includes("navigator.serviceWorker.register('./sw.js')")) {
  html = html.replace('</body>', `  ${registrationScript}\n</body>`);
}

await writeFile(indexPath, html);
