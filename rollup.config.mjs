import fs from 'node:fs';
import typescript from '@rollup/plugin-typescript';
import terser from '@rollup/plugin-terser';
import { dts } from 'rollup-plugin-dts';

const PKG_VERSION = JSON.parse(
  fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8')
).version;
const BUNDLE_BANNER = `/*! jStat v${PKG_VERSION} | MIT License */`;
const DIST_DIR = 'dist';
const DEFAULT_ENTRY = 'src/default-entry.ts';
const ESM_ENTRY = 'src/index.ts';
const BUILD_TSCONFIG = './tsconfig.build.json';

const TRAILING_DEFAULT_EXPORT_RE =
  /(?:^|\r?\n)export\s+(?:\{\s*([A-Za-z_$][\w$]*)\s+as\s+default\s*,?\s*\}|default\s+([A-Za-z_$][\w$]*))\s*;?\s*$/;

function createTypescriptPlugin() {
  return typescript({
    tsconfig: BUILD_TSCONFIG,
    declaration: false,
    declarationMap: false,
    outDir: DIST_DIR,
    outputToFilesystem: false,
  });
}

function stripDtsComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
}

function rewriteDefaultExportToExportEquals(code) {
  const match = TRAILING_DEFAULT_EXPORT_RE.exec(code);
  if (!match) {
    throw new Error(
      'Expected dist/jstat.d.cts to end with a single default export (`export { jStat as default };` or `export default jStat;`)'
    );
  }

  const exportedName = match[1] ?? match[2];
  const prefix = code.slice(0, match.index);
  const leadingNewline = match[0].startsWith('\r\n')
    ? '\r\n'
    : match[0].startsWith('\n')
      ? '\n'
      : '';
  const rewritten = `${prefix}${leadingNewline}export = ${exportedName};\n`;

  const stripped = stripDtsComments(rewritten);
  if (/^\s*export\b(?!\s*=)/m.test(stripped)) {
    throw new Error(
      'dist/jstat.d.cts must not contain ES export declarations alongside `export =`'
    );
  }

  const exportEqualsMatches = stripped.match(/^\s*export\s*=\s*[A-Za-z_$][\w$]*\s*;/gm) ?? [];
  if (exportEqualsMatches.length !== 1) {
    throw new Error(
      `Expected exactly 1 \`export =\` statement in dist/jstat.d.cts, found ${exportEqualsMatches.length}`
    );
  }

  return rewritten;
}

function createCjsExportEqualsPlugin() {
  return {
    name: 'jstat-cjs-export-equals',
    renderChunk(code) {
      return {
        code: rewriteDefaultExportToExportEquals(code),
        map: null,
      };
    },
  };
}

export default [
  {
    input: DEFAULT_ENTRY,
    plugins: [createTypescriptPlugin()],
    output: [
      {
        file: `${DIST_DIR}/jstat.js`,
        format: 'umd',
        name: 'jStat',
        exports: 'default',
        banner: BUNDLE_BANNER,
        generatedCode: 'es2015',
        sourcemap: true,
      },
      {
        file: `${DIST_DIR}/jstat.min.js`,
        format: 'umd',
        name: 'jStat',
        exports: 'default',
        banner: BUNDLE_BANNER,
        generatedCode: 'es2015',
        sourcemap: true,
        plugins: [terser({ ecma: 2020, format: { comments: /^!/ } })],
      },
      {
        file: `${DIST_DIR}/jstat.cjs.js`,
        format: 'cjs',
        exports: 'default',
        banner: BUNDLE_BANNER,
        generatedCode: 'es2015',
        sourcemap: true,
      },
    ],
  },
  {
    input: ESM_ENTRY,
    plugins: [createTypescriptPlugin()],
    output: [
      {
        file: `${DIST_DIR}/jstat.esm.mjs`,
        format: 'es',
        banner: BUNDLE_BANNER,
        generatedCode: 'es2015',
        sourcemap: true,
      },
    ],
  },
  {
    input: DEFAULT_ENTRY,
    plugins: [dts({ tsconfig: BUILD_TSCONFIG })],
    output: [
      {
        file: `${DIST_DIR}/jstat.d.cts`,
        format: 'es',
        plugins: [createCjsExportEqualsPlugin()],
      },
    ],
  },
  {
    input: ESM_ENTRY,
    plugins: [dts({ tsconfig: BUILD_TSCONFIG })],
    output: [
      {
        file: `${DIST_DIR}/jstat.d.mts`,
        format: 'es',
      },
      {
        file: `${DIST_DIR}/jstat.d.ts`,
        format: 'es',
      },
    ],
  },
];
