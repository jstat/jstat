'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const DOC_DIR = path.join(ROOT_DIR, 'doc');
const DOC_MD_DIR = path.join(DOC_DIR, 'md');
const DOC_ASSETS_DIR = path.join(DOC_DIR, 'assets');
const TEMPLATE_PATH = path.join(DOC_ASSETS_DIR, 'template.html');
const DOCTOOL_PATH = path.join(__dirname, 'doctool.js');

function resolveOutDir(argv) {
  const outIdx = argv.indexOf('--out');
  if (outIdx !== -1 && argv[outIdx + 1]) {
    return path.resolve(argv[outIdx + 1]);
  }
  return path.join(ROOT_DIR, 'dist', 'docs');
}

function buildDocs(outDir) {
  const assetsOutDir = path.join(outDir, 'assets');
  fs.mkdirSync(assetsOutDir, { recursive: true });

  for (const entry of fs.readdirSync(DOC_ASSETS_DIR)) {
    if (entry.endsWith('.css') || entry.endsWith('.js')) {
      fs.copyFileSync(path.join(DOC_ASSETS_DIR, entry), path.join(assetsOutDir, entry));
    }
  }

  const mdFiles = fs
    .readdirSync(DOC_MD_DIR)
    .filter((entry) => entry.endsWith('.md'))
    .sort();

  for (const fileName of mdFiles) {
    const inputPath = path.join(DOC_MD_DIR, fileName);
    const outputPath = path.join(outDir, `${path.basename(fileName, '.md')}.html`);
    execFileSync(process.execPath, [DOCTOOL_PATH, TEMPLATE_PATH, inputPath, outputPath], {
      cwd: ROOT_DIR,
      stdio: 'inherit',
    });
  }
}

buildDocs(resolveOutDir(process.argv.slice(2)));
