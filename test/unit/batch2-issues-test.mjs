import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { binomial } from '../../src/core/distributions/index.ts';
import { multiply } from '../../src/core/linalg/arithmetic.ts';
import { ols } from '../../src/core/models.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const require = createRequire(import.meta.url);
const jStat = require('../../dist/jstat.js');
const { assertApproxEqual } = require('../helpers.js');

describe('Issue #96 — consistent 0 return for PDFs outside support', () => {
  test('all bounded continuous PDFs plus poisson, hypgeom, and binomial return 0 outside support', () => {
    const cases = [
      ['arcsine low', () => jStat.arcsine.pdf(-1, 0, 1)],
      ['arcsine high', () => jStat.arcsine.pdf(2, 0, 1)],
      ['beta low', () => jStat.beta.pdf(-1, 2, 3)],
      ['beta high', () => jStat.beta.pdf(2, 2, 3)],
      ['centralF', () => jStat.centralF.pdf(-1, 2, 5)],
      ['chisquare', () => jStat.chisquare.pdf(-1, 5)],
      ['exponential', () => jStat.exponential.pdf(-1, 1)],
      ['gamma', () => jStat.gamma.pdf(-1, 2, 3)],
      ['invgamma', () => jStat.invgamma.pdf(-1, 2, 3)],
      ['kumaraswamy low', () => jStat.kumaraswamy.pdf(-1, 2, 3)],
      ['kumaraswamy high', () => jStat.kumaraswamy.pdf(2, 2, 3)],
      ['lognormal', () => jStat.lognormal.pdf(-1, 0, 1)],
      ['pareto', () => jStat.pareto.pdf(0.5, 1, 2)],
      ['triangular low', () => jStat.triangular.pdf(-1, 1, 5, 3)],
      ['triangular high', () => jStat.triangular.pdf(6, 1, 5, 3)],
      ['uniform low', () => jStat.uniform.pdf(-1, 0, 1)],
      ['uniform high', () => jStat.uniform.pdf(2, 0, 1)],
      ['weibull', () => jStat.weibull.pdf(-1, 1, 2)],
      ['poisson', () => jStat.poisson.pdf(-1, 3)],
      ['hypgeom low', () => jStat.hypgeom.pdf(-1, 20, 8, 5)],
      ['hypgeom high', () => jStat.hypgeom.pdf(9, 20, 8, 5)],
      ['binomial low', () => jStat.binomial.pdf(-1, 5, 0.5)],
      ['binomial high', () => jStat.binomial.pdf(6, 5, 0.5)],
    ];
    for (const [label, call] of cases) {
      assert.strictEqual(call(), 0, `${label} must return 0 outside support`);
    }

    // Invalid parameters for binomial.pdf still return NaN
    assert.strictEqual(Number.isNaN(binomial.pdf(2, 5, -0.1)), true);
    assert.strictEqual(Number.isNaN(binomial.pdf(2, 5, 1.5)), true);
    assert.strictEqual(Number.isNaN(binomial.pdf(2, -1, 0.5)), true);
    assert.strictEqual(Number.isNaN(binomial.pdf(NaN, 5, 0.5)), true);
  });
});

describe('Issue #105 — version banner embedded in built dist/ bundles', () => {
  test('all 4 JS dist bundles begin with the package version banner', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));
    const expectedBanner = `/*! jStat v${pkg.version} | MIT License */`;
    for (const fileName of ['jstat.js', 'jstat.min.js', 'jstat.cjs.js', 'jstat.esm.mjs']) {
      const content = fs.readFileSync(path.join(ROOT_DIR, 'dist', fileName), 'utf8');
      assert.strictEqual(
        content.startsWith(expectedBanner),
        true,
        `dist/${fileName} must start with '${expectedBanner}'`
      );
    }
  });
});

describe('Issue #121 & #286 — special-functions and models documentation accuracy', () => {
  test('doc/md/special-functions.md documents P(a, x), complete gamma, and lowRegGamma(a, x)', () => {
    const doc = fs.readFileSync(path.join(ROOT_DIR, 'doc', 'md', 'special-functions.md'), 'utf8');
    assert.match(doc, /`P\(a, x\)`/);
    assert.match(doc, /complete gamma function/);
    assert.match(doc, /`lowRegGamma\(a, x\)`/);
    assert.doesNotMatch(doc, /\blowerRegularizedGamma\b/);
    assert.doesNotMatch(doc, /\bteh\b/);
  });

  test('doc/md/models.md explicitly documents SSE (explained) and SSR (residual) conventions', () => {
    const doc = fs.readFileSync(path.join(ROOT_DIR, 'doc', 'md', 'models.md'), 'utf8');
    assert.match(doc, /`SSE` is the \*\*Explained\*\*/);
    assert.match(doc, /`SSR` is the \*\*Residual\*\*/);
    assert.match(doc, /`SST = SSE \+ SSR`/);
    assert.doesNotMatch(doc, /\bvrey\b/);
  });
});

describe('Issue #178 — matrix multiplication guards mismatched inner dimensions', () => {
  test('4x1 * 4x4 returns NaN entries instead of fabricating bogus numbers', () => {
    const colVec = jStat([[1, 2, 3, 4]]).transpose();
    const res = colVec.multiply(jStat.identity(4)).toArray();
    assert.strictEqual(res.length, 4);
    for (let r = 0; r < 4; r += 1) {
      assert.strictEqual(res[r].length, 4);
      for (let c = 0; c < 4; c += 1) {
        assert.strictEqual(Number.isNaN(res[r][c]), true, `cell [${r}][${c}] must be NaN`);
      }
    }

    const coreRes = multiply(
      [[1], [2], [3], [4]],
      [
        [1, 0, 0, 0],
        [0, 1, 0, 0],
        [0, 0, 1, 0],
        [0, 0, 0, 1],
      ]
    );
    assert.strictEqual(Array.isArray(coreRes), true);
    assert.strictEqual(Number.isNaN(coreRes[0][0]), true);
    assert.strictEqual(
      jStat.matrixmult(
        [[1], [2], [3], [4]],
        [
          [1, 0, 0, 0],
          [0, 1, 0, 0],
          [0, 0, 1, 0],
          [0, 0, 0, 1],
        ]
      ),
      undefined
    );
  });
});

describe('Issue #195 — cross-platform Node doc build script', () => {
  test('build/build-docs.js generates all 11 HTML pages and assets in an isolated output directory', () => {
    const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-build-docs-'));
    try {
      const run = spawnSync(
        process.execPath,
        [path.join(ROOT_DIR, 'build', 'build-docs.js'), '--out', tmpOut],
        {
          cwd: ROOT_DIR,
          encoding: 'utf8',
          timeout: 30_000,
        }
      );
      assert.strictEqual(run.error, undefined);
      assert.strictEqual(run.status, 0, `${run.stdout ?? ''}\n${run.stderr ?? ''}`);

      const htmlFiles = fs
        .readdirSync(tmpOut)
        .filter((f) => f.endsWith('.html'))
        .sort();
      assert.strictEqual(htmlFiles.length, 11);
      assert.strictEqual(fs.existsSync(path.join(tmpOut, 'assets', 'style.css')), true);
      assert.strictEqual(fs.existsSync(path.join(tmpOut, 'special-functions.html')), true);
      assert.strictEqual(fs.existsSync(path.join(tmpOut, 'models.html')), true);
    } finally {
      fs.rmSync(tmpOut, { recursive: true, force: true });
    }
  });
});

describe('Issue #245 — collinear design matrices in models.ols', () => {
  test('handles exact multicollinearity without throwing and produces exact least-squares projections', () => {
    // Exact repro from issue #245 (col 2 === 2 * col 1)
    const A = [
      [1, 1, 2],
      [1, 2, 4],
      [1, 3, 6],
    ];
    const b = [4.5, 6.8, 6.5];
    const model = jStat.models.ols(b, A);
    const coreModel = ols(b, A);

    assert.strictEqual(model.nobs, 3);
    assert.deepStrictEqual(model.coef, coreModel.coef);
    // Least-squares fit on span([1, x]) for y = [4.5, 6.8, 6.5], x = [1, 2, 3]: y_hat = 3.9333... + 1 * x
    assertApproxEqual(model.predict[0], 4.933333333333334, 1e-12);
    assertApproxEqual(model.predict[1], 5.933333333333334, 1e-12);
    assertApproxEqual(model.predict[2], 6.933333333333334, 1e-12);
    assertApproxEqual(model.R2, 2 / 3.1266666666666665, 1e-12);

    // 5x3 collinear case with positive residual DoF
    const A5 = [
      [1, 1, 2],
      [1, 2, 4],
      [1, 3, 6],
      [1, 4, 8],
      [1, 5, 10],
    ];
    const b5 = [4.5, 6.8, 6.5, 8.2, 10.1];
    const m5 = jStat.models.ols(b5, A5);
    assertApproxEqual(m5.predict[0], 4.7, 1e-12);
    assertApproxEqual(m5.predict[4], 9.74, 1e-12);
    assertApproxEqual(m5.SSR, 1.472, 1e-12);
    assertApproxEqual(m5.SSE + m5.SSR, m5.SST, 1e-12);
  });
});
