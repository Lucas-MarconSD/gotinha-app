import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const wwwDir = path.join(rootDir, 'www');

fs.rmSync(wwwDir, { recursive: true, force: true });
fs.mkdirSync(wwwDir, { recursive: true });

const filesToCopy = [
  'index.html',
  'styles.css',
  'app.js',
  'manifest.webmanifest',
  'sw.js'
];

for (const file of filesToCopy) {
  fs.copyFileSync(path.join(rootDir, file), path.join(wwwDir, file));
}

fs.cpSync(path.join(rootDir, 'assets'), path.join(wwwDir, 'assets'), { recursive: true });

// Empacota a fonte Nunito localmente para funcionar 100% offline no APK
const nunitoPkgDir = path.join(rootDir, 'node_modules', '@fontsource', 'nunito');
if (fs.existsSync(nunitoPkgDir)) {
  const vendorNunitoDir = path.join(wwwDir, 'vendor', 'nunito');
  const vendorFilesDir = path.join(vendorNunitoDir, 'files');
  fs.mkdirSync(vendorFilesDir, { recursive: true });

  const weights = ['400', '600', '700', '800', '900'];
  const cssParts = [];

  for (const weight of weights) {
    const weightCssPath = path.join(nunitoPkgDir, `${weight}.css`);
    if (fs.existsSync(weightCssPath)) {
      cssParts.push(fs.readFileSync(weightCssPath, 'utf8'));
    }
  }

  const combinedCss = cssParts.join('\n');
  const pkgFilesDir = path.join(nunitoPkgDir, 'files');
  if (fs.existsSync(pkgFilesDir)) {
    for (const fileName of fs.readdirSync(pkgFilesDir)) {
      if (fileName.endsWith('.woff2') || fileName.endsWith('.woff')) {
        fs.copyFileSync(
          path.join(pkgFilesDir, fileName),
          path.join(vendorFilesDir, fileName)
        );
      }
    }
  }

  fs.writeFileSync(path.join(vendorNunitoDir, 'nunito.css'), combinedCss, 'utf8');

  const wwwIndexPath = path.join(wwwDir, 'index.html');
  let html = fs.readFileSync(wwwIndexPath, 'utf8');
  html = html.replace(
    /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">[\s\S]*?href="https:\/\/fonts\.googleapis\.com\/css2\?family=Nunito[^>]*>/i,
    '<link rel="stylesheet" href="./vendor/nunito/nunito.css">'
  );
  fs.writeFileSync(wwwIndexPath, html, 'utf8');
}

console.log('Arquivos preparados em www/ com sucesso!');
