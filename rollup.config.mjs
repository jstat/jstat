import fs from 'node:fs';
import typescript from '@rollup/plugin-typescript';
import terser from '@rollup/plugin-terser';
import { dts } from 'rollup-plugin-dts';

const CORE_DIR = 'src/core';
const STAGING_DIR = '.build-staging';

function compareLex(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function discoverCoreEntrypoints() {
  const names = fs
    .readdirSync(CORE_DIR, { withFileTypes: true })
    .filter(
      (entry) => entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')
    )
    .map((entry) => entry.name)
    .sort(compareLex);

  if (names.length === 0) {
    throw new Error(`No TypeScript entrypoints found under ${CORE_DIR}`);
  }

  return names.map((fileName) => {
    const name = fileName.slice(0, -3);
    const umdName = `jStatCore_${name.replace(/[^A-Za-z0-9_$]/g, '_')}`;
    return {
      name,
      input: `${CORE_DIR}/${fileName}`,
      umdName,
    };
  });
}

function createJsBundleConfig(entry) {
  return {
    input: entry.input,
    plugins: [
      typescript({
        tsconfig: './tsconfig.build.json',
        declaration: false,
        declarationMap: false,
        outDir: STAGING_DIR,
        outputToFilesystem: false,
      }),
    ],
    output: [
      {
        file: `${STAGING_DIR}/${entry.name}.js`,
        format: 'umd',
        name: entry.umdName,
        generatedCode: 'es2015',
        sourcemap: true,
      },
      {
        file: `${STAGING_DIR}/${entry.name}.min.js`,
        format: 'umd',
        name: entry.umdName,
        generatedCode: 'es2015',
        sourcemap: true,
        plugins: [terser({ ecma: 2020 })],
      },
      {
        file: `${STAGING_DIR}/${entry.name}.cjs.js`,
        format: 'cjs',
        generatedCode: 'es2015',
        sourcemap: true,
      },
      {
        file: `${STAGING_DIR}/${entry.name}.esm.mjs`,
        format: 'es',
        generatedCode: 'es2015',
        sourcemap: true,
      },
    ],
    onwarn(warning, warn) {
      if (warning.code === 'EMPTY_BUNDLE') {
        return;
      }
      warn(warning);
    },
  };
}

function createDtsBundleConfig(entry) {
  return {
    input: entry.input,
    plugins: [dts({ tsconfig: './tsconfig.build.json' })],
    output: [
      {
        file: `${STAGING_DIR}/${entry.name}.d.ts`,
        format: 'es',
      },
      {
        file: `${STAGING_DIR}/${entry.name}.d.mts`,
        format: 'es',
      },
      {
        file: `${STAGING_DIR}/${entry.name}.d.cts`,
        format: 'es',
      },
    ],
  };
}

export default discoverCoreEntrypoints().flatMap((entry) => [
  createJsBundleConfig(entry),
  createDtsBundleConfig(entry),
]);
