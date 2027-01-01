import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import { attachDistributions } from '../../../src/facade/distributions.ts';
import { createBaseJStat } from '../../../src/facade/jstat.ts';

const require = createRequire(import.meta.url);
const {
  EXPECTED_DISTRIBUTION_NAMES,
  EXPECTED_DISTRIBUTION_PROTO_METHODS,
  EXPECTED_DISTRIBUTION_STATIC_METHODS,
} = require('../../compat/api-surface-data.js');
const { assertExactSurface, compareLex } = require('../../compat/surface-assert.js');
const helpers = require('../../helpers.js');
const { assertApproxDeepEqual, assertApproxEqual, assertRelativeEqual, createSeededRandom } =
  helpers;
const { evaluateV2Spec } = require('../../helpers-gate.js');
const distributionExpectations = require('../../v2-fixes/expectations/distributions.js');

const ORIGINAL_MATH_RANDOM = Math.random;

after(() => {
  assert.strictEqual(Math.random, ORIGINAL_MATH_RANDOM, 'Math.random must remain restored');
});

function createDistJStat() {
  const jStat = createBaseJStat();
  attachDistributions(jStat);
  return jStat;
}

function withPoisonedMathRandom(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must not be invoked when RNG is injected');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

function mat2(a, b, c, d) {
  return [
    [a, b],
    [c, d],
  ];
}

function distSpec(name, params, x, xVec, xMat, p = 0.5, pVec = null, pMat = null) {
  return { name, params, x, xVec, xMat, p, pVec, pMat };
}

const DEFAULT_P_VEC = [0.2, 0.5, 0.8];
const DEFAULT_P_MAT = mat2(0.1, 0.4, 0.6, 0.9);

const DISTRIBUTION_SPECS = [
  distSpec('arcsine', [0, 4], 2, [0.5, 2, 3.5], mat2(0.5, 1.5, 2.5, 3.5)),
  distSpec('beta', [2, 3], 0.4, [0.2, 0.4, 0.7], mat2(0.1, 0.3, 0.6, 0.8)),
  distSpec('binomial', [10, 0.4], 4, [1, 4, 7], mat2(0, 3, 5, 8)),
  distSpec('cauchy', [1, 2], 2, [-1, 1, 3], mat2(-2, 0, 2, 4)),
  distSpec('centralF', [5, 10], 1.5, [0.5, 1.5, 3], mat2(0.5, 1, 2, 4)),
  distSpec('chisquare', [4], 3, [1, 3, 6], mat2(0.5, 2, 4, 8)),
  distSpec('exponential', [2], 0.5, [0.2, 0.5, 1.5], mat2(0.1, 0.4, 0.8, 1.6)),
  distSpec('gamma', [2, 3], 4, [1, 4, 8], mat2(1, 3, 5, 9)),
  distSpec('hypgeom', [20, 7, 5], 2, [0, 2, 4], mat2(0, 1, 2, 3)),
  distSpec('invgamma', [3, 2], 1, [0.5, 1, 2], mat2(0.4, 0.8, 1.5, 3)),
  distSpec('kumaraswamy', [2, 3], 0.5, [0.2, 0.5, 0.8], mat2(0.1, 0.4, 0.6, 0.9)),
  distSpec('laplace', [1, 2], 2, [-1, 1, 3], mat2(-2, 0, 2, 4)),
  distSpec('lognormal', [0.5, 0.75], 1.5, [0.5, 1.5, 3], mat2(0.4, 1, 2, 4)),
  distSpec('negbin', [5, 0.4], 3, [0, 3, 6], mat2(1, 2, 4, 7)),
  distSpec('noncentralF', [5, 10, 4], 2, [0.5, 2, 5], mat2(0.5, 1, 2, 5)),
  distSpec('noncentralt', [6, 2], 1.5, [-1, 0, 2], mat2(-1, 0.5, 1.5, 3)),
  distSpec('normal', [1, 2], 1.5, [-1, 1, 3], mat2(-2, 0, 2, 4)),
  distSpec('pareto', [2, 3], 4, [2.5, 4, 8], mat2(2.5, 3.5, 5, 10)),
  distSpec('poisson', [4], 3, [0, 3, 6], mat2(1, 2, 4, 7)),
  distSpec('skewnormal', [2, 3, -2.5], 1, [-1, 0, 1], mat2(-2, 0, 1, 3)),
  distSpec('studentt', [6], 1, [-1.5, 0, 1.5], mat2(-2, -0.5, 0.5, 2)),
  distSpec('triangular', [1, 11, 5], 5, [2, 5, 8], mat2(2, 4, 6, 9)),
  distSpec(
    'tukey',
    [4, 20],
    3,
    [1, 3, 5],
    mat2(1, 2, 3, 4),
    0.95,
    [0.5, 0.9, 0.95],
    mat2(0.5, 0.8, 0.9, 0.95)
  ),
  distSpec('uniform', [2, 6], 3, [2.5, 4, 5.5], mat2(2.5, 3.5, 4.5, 5.5)),
  distSpec('weibull', [2, 1.5], 1.5, [0.5, 1.5, 3], mat2(0.5, 1, 2, 4)),
];

const SAMPLER_SPECS = [
  { dist: 'arcsine', method: 'sample', params: [0, 4], arity: 2 },
  { dist: 'beta', method: 'sample', params: [2, 3], arity: 2 },
  { dist: 'cauchy', method: 'sample', params: [1, 2], arity: 2 },
  { dist: 'centralF', method: 'sample', params: [5, 10], arity: 2 },
  { dist: 'chisquare', method: 'sample', params: [4], arity: 1 },
  { dist: 'exponential', method: 'sample', params: [2], arity: 1 },
  { dist: 'gamma', method: 'sample', params: [2, 3], arity: 2 },
  { dist: 'invgamma', method: 'sample', params: [3, 2], arity: 2 },
  { dist: 'laplace', method: 'sample', params: [1, 2], arity: 2 },
  { dist: 'lognormal', method: 'sample', params: [0.5, 0.75], arity: 2 },
  { dist: 'noncentralF', method: 'sample', params: [5, 10, 4], arity: 3 },
  { dist: 'normal', method: 'sample', params: [1, 2], arity: 2 },
  { dist: 'poisson', method: 'sample', params: [4], arity: 1 },
  { dist: 'poisson', method: 'sample', params: [25], arity: 1 },
  { dist: 'poisson', method: 'sampleLarge', params: [25], arity: 1 },
  { dist: 'poisson', method: 'sampleSmall', params: [4], arity: 1 },
  { dist: 'skewnormal', method: 'sample', params: [2, 3, -2.5], arity: 3 },
  { dist: 'studentt', method: 'sample', params: [6], arity: 1 },
  { dist: 'triangular', method: 'sample', params: [1, 11, 5], arity: 3 },
  { dist: 'uniform', method: 'sample', params: [2, 6], arity: 2 },
  { dist: 'weibull', method: 'sample', params: [2, 1.5], arity: 2 },
];

describe('exact 25-distribution API surface, arities, and factory isolation', () => {
  test('attaches 25 static constructors, 211 static methods, and 10 prototype methods each', () => {
    const jStat = createDistJStat();

    const staticKeys = Object.keys(jStat).sort(compareLex);
    const protoKeys = Object.keys(jStat.prototype).sort(compareLex);
    assert.strictEqual(staticKeys.length, 32);
    assert.strictEqual(protoKeys.length, 34);

    let totalStaticMethods = 0;
    for (const name of EXPECTED_DISTRIBUTION_NAMES) {
      assert.strictEqual(typeof jStat[name], 'function', `jStat.${name} must be a function`);
      assert.strictEqual(
        typeof jStat.prototype[name],
        'function',
        `jStat.prototype.${name} must be a function`
      );
      assertExactSurface(jStat[name], EXPECTED_DISTRIBUTION_STATIC_METHODS[name], `jStat.${name}`);
      assertExactSurface(
        jStat[name].prototype,
        EXPECTED_DISTRIBUTION_PROTO_METHODS,
        `jStat.${name}.prototype`
      );
      assert.strictEqual(jStat[name].prototype.constructor, jStat[name]);
      const ctorDesc = Object.getOwnPropertyDescriptor(jStat[name].prototype, 'constructor');
      assert.strictEqual(ctorDesc?.enumerable, false);
      totalStaticMethods += EXPECTED_DISTRIBUTION_STATIC_METHODS[name].length;
    }
    assert.strictEqual(totalStaticMethods, 211);

    const distinctSamplers = new Set();
    for (const { dist, method, arity } of SAMPLER_SPECS) {
      distinctSamplers.add(`${dist}.${method}`);
      assert.strictEqual(jStat[dist][method].length, arity, `${dist}.${method}.length`);
    }
    assert.strictEqual(distinctSamplers.size, 20);
  });

  test('isolates constructors, prototypes, instanceof checks, and RNG across factories', () => {
    const jStatA = createDistJStat();
    const jStatB = createDistJStat();

    for (const name of EXPECTED_DISTRIBUTION_NAMES) {
      assert.notStrictEqual(jStatA[name], jStatB[name]);
      assert.notStrictEqual(jStatA[name].prototype, jStatB[name].prototype);
    }

    const instA = jStatA.normal(0, 1);
    const instB = jStatB.normal(0, 1);
    assert.strictEqual(instA instanceof jStatA.normal, true);
    assert.strictEqual(instA instanceof jStatB.normal, false);
    assert.strictEqual(instB instanceof jStatB.normal, true);
    assert.strictEqual(instB instanceof jStatA.normal, false);

    const boundA = jStatA([0, 1]).normal(0, 1);
    const mappedA = boundA.cdf();
    assert.strictEqual(mappedA instanceof jStatA, true);
    assert.strictEqual(mappedA instanceof jStatB, false);
  });
});

describe('constructors, instance binding, chaining, moments, errors, and extend', () => {
  test('supports callable, new, data-bound mapping, and moments for all 25 distributions', () => {
    const jStat = createDistJStat();
    const specNames = DISTRIBUTION_SPECS.map((s) => s.name);
    assert.deepStrictEqual(specNames, [...EXPECTED_DISTRIBUTION_NAMES]);

    for (const spec of DISTRIBUTION_SPECS) {
      const { name, params, x, xVec, xMat, p } = spec;
      const pVec = spec.pVec ?? DEFAULT_P_VEC;
      const pMat = spec.pMat ?? DEFAULT_P_MAT;
      const methods = new Set(EXPECTED_DISTRIBUTION_STATIC_METHODS[name]);

      const dCall = jStat[name](...params);
      const dNew = new jStat[name](...params);
      assert.ok(dCall instanceof jStat[name], `${name} callable instanceof`);
      assert.ok(dNew instanceof jStat[name], `${name} new instanceof`);
      const otherName = name === 'normal' ? 'beta' : 'normal';
      assert.strictEqual(dCall instanceof jStat[otherName], false);

      assert.strictEqual(dCall._a, params[0]);
      assert.strictEqual(dCall._b, params[1]);
      assert.strictEqual(dCall._c, params[2]);
      assert.strictEqual(dCall.data, undefined);

      const vecHost = jStat(xVec);
      const matHost = jStat(xMat);
      const boundVec = vecHost[name](...params);
      const boundMat = matHost[name](...params);
      assert.ok(boundVec instanceof jStat[name]);
      assert.strictEqual(boundVec.data, vecHost);
      assert.strictEqual(boundMat.data, matHost);

      for (const pointMethod of ['pdf', 'logpdf', 'cdf', 'sf']) {
        if (!methods.has(pointMethod)) {
          continue;
        }
        const expectedScalar = jStat[name][pointMethod](x, ...params);
        const expectedVec = xVec.map((v) => jStat[name][pointMethod](v, ...params));
        const expectedMat = xMat.map((row) =>
          row.map((v) => jStat[name][pointMethod](v, ...params))
        );

        assert.strictEqual(Object.is(dCall[pointMethod](x), expectedScalar), true);
        assert.strictEqual(Object.is(dNew[pointMethod](x), expectedScalar), true);

        const mappedArr = dCall[pointMethod](xVec);
        const mappedMat = dNew[pointMethod](xMat);
        const mappedInstArg = dCall[pointMethod](jStat(xVec));
        const mappedBoundVec = boundVec[pointMethod]();
        const mappedBoundNull = boundVec[pointMethod](null);
        const mappedBoundMat = boundMat[pointMethod]();

        for (const res of [mappedArr, mappedInstArg, mappedBoundVec, mappedBoundNull]) {
          assert.ok(res instanceof jStat);
          assertApproxDeepEqual(res.toArray(), expectedVec, 1e-12);
        }
        for (const res of [mappedMat, mappedBoundMat]) {
          assert.ok(res instanceof jStat);
          assertApproxDeepEqual(res.toArray(), expectedMat, 1e-12);
        }

        // Explicit 0 and -0 must evaluate as scalar 0/-0 rather than falling back to this.data.
        const zeroExpected = jStat[name][pointMethod](0, ...params);
        const negZeroExpected = jStat[name][pointMethod](-0, ...params);
        assert.strictEqual(
          Object.is(boundVec[pointMethod](0), zeroExpected),
          true,
          `${name}.${pointMethod}(0)`
        );
        assert.strictEqual(
          Object.is(boundVec[pointMethod](-0), negZeroExpected),
          true,
          `${name}.${pointMethod}(-0)`
        );

        // For M08 methods (sf, logpdf), explicit numeric NaN evaluates as scalar NaN
        // on both unbound and data-bound instances without falling back to this.data.
        if (pointMethod === 'logpdf' || pointMethod === 'sf') {
          const nanExpected = jStat[name][pointMethod](NaN, ...params);
          assert.strictEqual(
            Object.is(dCall[pointMethod](NaN), nanExpected),
            true,
            `${name}.${pointMethod}(NaN) unbound`
          );
          assert.strictEqual(
            Object.is(boundVec[pointMethod](NaN), nanExpected),
            true,
            `${name}.${pointMethod}(NaN) bound`
          );
        }
      }

      if (methods.has('inv')) {
        const expectedInv = jStat[name].inv(p, ...params);
        const expectedInvVec = pVec.map((q) => jStat[name].inv(q, ...params));
        const expectedInvMat = pMat.map((row) => row.map((q) => jStat[name].inv(q, ...params)));

        assert.strictEqual(Object.is(dCall.inv(p), expectedInv), true);
        const invArr = dCall.inv(pVec);
        const invMat = dNew.inv(pMat);
        const boundPVec = jStat(pVec)[name](...params);
        const boundPMat = jStat(pMat)[name](...params);
        const invBoundVec = boundPVec.inv();
        const invBoundMat = boundPMat.inv();

        assert.ok(invArr instanceof jStat);
        assert.ok(invMat instanceof jStat);
        assert.ok(invBoundVec instanceof jStat);
        assert.ok(invBoundMat instanceof jStat);
        assertApproxDeepEqual(invArr.toArray(), expectedInvVec, 1e-12);
        assertApproxDeepEqual(invBoundVec.toArray(), expectedInvVec, 1e-12);
        assertApproxDeepEqual(invMat.toArray(), expectedInvMat, 1e-12);
        assertApproxDeepEqual(invBoundMat.toArray(), expectedInvMat, 1e-12);
      }

      for (const moment of ['mean', 'median', 'mode', 'variance']) {
        if (!methods.has(moment)) {
          continue;
        }
        assert.strictEqual(
          Object.is(dCall[moment](), jStat[name][moment](...params)),
          true,
          `${name}.${moment}()`
        );
      }
    }
  });

  test('supports chaining, false PDF preservation, ADR moments, and error paths', () => {
    const jStat = createDistJStat();

    // Multi-step chaining across data-bound distributions.
    const chained = jStat([0, 1]).normal(0, 1).cdf().normal(0, 1).pdf();
    assert.ok(chained instanceof jStat);
    assertApproxDeepEqual(
      chained.toArray(),
      [
        jStat.normal.pdf(jStat.normal.cdf(0, 0, 1), 0, 1),
        jStat.normal.pdf(jStat.normal.cdf(1, 0, 1), 0, 1),
      ],
      1e-12
    );

    // hypgeom.pdf and negbin.pdf preserve boolean false entries through mapped jStat instances.
    const negbinMapped = jStat.negbin(5, 0.4).pdf([-1, 0, 1.5]);
    assert.ok(negbinMapped instanceof jStat);
    const negbinArr = negbinMapped.toArray();
    assert.strictEqual(negbinArr[0], false);
    assertApproxEqual(negbinArr[1], jStat.negbin.pdf(0, 5, 0.4), 1e-12);
    assert.strictEqual(negbinArr[2], false);

    const hypgeomMapped = jStat.hypgeom(20, 7, 5).pdf([NaN, 2]);
    assert.ok(hypgeomMapped instanceof jStat);
    const hypgeomArr = hypgeomMapped.toArray();
    assert.strictEqual(hypgeomArr[0], false);
    assertApproxEqual(hypgeomArr[1], jStat.hypgeom.pdf(2, 20, 7, 5), 1e-12);

    // Explicit ADR / v2 moment contracts on instances.
    assert.strictEqual(jStat.arcsine(0, 1).mode(), undefined);
    assertApproxEqual(jStat.kumaraswamy(1, 1).variance(), 1 / 12, 1e-12);
    assert.strictEqual(jStat.uniform(2, 6).mode(), 4);
    assert.strictEqual(jStat.uniform(2, 6).median(), 4);
    assertApproxEqual(jStat.pareto(2, 3).mean(), 3, 1e-12);
    assertApproxEqual(jStat.pareto(2, 1).median(), 4, 1e-12);
    assert.strictEqual(jStat.centralF(4, 2).mean(), undefined);

    // Unbound pdf/logpdf/cdf/sf/inv throws TypeError when no data is bound.
    assert.throws(() => jStat.normal(0, 1).pdf(), TypeError);
    assert.throws(() => jStat.normal(0, 1).logpdf(), TypeError);
    assert.throws(() => jStat.normal(0, 1).sf(), TypeError);

    // Explicit scalar NaN on sf and logpdf evaluates to scalar NaN on bound and unbound instances,
    // while retaining omitted/null data binding and legacy method behavior.
    const unboundNormal = jStat.normal(0, 1);
    const boundNormal = jStat([0, 1]).normal(0, 1);
    for (const val of [
      unboundNormal.sf(NaN),
      unboundNormal.logpdf(NaN),
      boundNormal.sf(NaN),
      boundNormal.logpdf(NaN),
    ]) {
      assert.strictEqual(typeof val, 'number');
      assert.strictEqual(Number.isNaN(val), true);
    }
    assert.ok(boundNormal.sf() instanceof jStat);
    assert.ok(boundNormal.sf(null) instanceof jStat);
    assert.ok(boundNormal.logpdf() instanceof jStat);
    assert.ok(boundNormal.logpdf(null) instanceof jStat);
    // Legacy cdf preserves 1.x falsy-fallback behavior on bound NaN.
    assert.ok(boundNormal.cdf(NaN) instanceof jStat);

    // Unimplemented prototype methods requiring evaluation throw guard TypeError with exact message.
    const expectMissingStatic = (method) => (err) => {
      assert.ok(err instanceof TypeError);
      assert.strictEqual(err.message, `Distribution static method '${method}' is not a function`);
      return true;
    };
    assert.throws(() => jStat.negbin(5, 0.4).inv(0.5), expectMissingStatic('inv'));
    assert.throws(() => jStat.negbin(5, 0.4).inv([0.5]), expectMissingStatic('inv'));
    assert.throws(() => jStat.binomial(10, 0.5).mean(), expectMissingStatic('mean'));
    assert.throws(() => jStat.binomial(10, 0.5).sample(), expectMissingStatic('sample'));
    assert.throws(() => jStat.binomial(10, 0.5).sample([0, 0]), expectMissingStatic('sample'));
    assert.throws(() => jStat.tukey(2, 100).pdf(1), expectMissingStatic('pdf'));
    assert.throws(() => jStat.tukey(2, 100).logpdf(1), expectMissingStatic('logpdf'));
    assert.throws(() => jStat.tukey(2, 100).logpdf(NaN), expectMissingStatic('logpdf'));
    assert.throws(() => jStat.tukey(2, 100).logpdf([1]), expectMissingStatic('logpdf'));
    assert.throws(() => jStat.tukey(2, 100).logpdf([]), expectMissingStatic('logpdf'));
    assert.throws(() => jStat.tukey(2, 100).logpdf([[]]), expectMissingStatic('logpdf'));
    assert.throws(() => jStat.tukey(2, 100).logpdf([[], []]), expectMissingStatic('logpdf'));
    assert.throws(() => jStat([]).tukey(2, 100).logpdf(), expectMissingStatic('logpdf'));
    assert.throws(() => jStat([[]]).tukey(2, 100).logpdf(), expectMissingStatic('logpdf'));
    assert.strictEqual(jStat.laplace(0, 1).inv(0.5), 0);
    // CR1 regression: large finite scale/location avoids premature b * z overflow while preserving genuine overflow
    assertRelativeEqual(jStat.laplace.inv(0.05, 1e308, 1e308), 1e308 * (1 + Math.log(0.1)), 1e-12);
    assertRelativeEqual(
      jStat.laplace.inv(0.95, -1e308, 1e308),
      1e308 * (-1 - Math.log(0.1)),
      1e-12
    );
    assertRelativeEqual(jStat.laplace(1e308, 1e308).inv(0.05), 1e308 * (1 + Math.log(0.1)), 1e-12);
    assertRelativeEqual(
      jStat.laplace(-1e308, 1e308).inv(0.95),
      1e308 * (-1 - Math.log(0.1)),
      1e-12
    );
    assert.strictEqual(jStat.laplace.inv(0.95, 1e308, 1e308), Infinity);
    assert.strictEqual(jStat.laplace.inv(0.05, -1e308, 1e308), -Infinity);
    assert.strictEqual(jStat.laplace.inv(0.01, 1e308, 1e308), -Infinity);
    assert.strictEqual(jStat.laplace.inv(0.99, -1e308, 1e308), Infinity);
    assert.throws(() => jStat.kumaraswamy(2, 3).sample(), expectMissingStatic('sample'));
    assert.throws(() => jStat.noncentralF(5, 10, 4).median(), expectMissingStatic('median'));
    assert.throws(() => jStat.noncentralF(5, 10, 4).mode(), expectMissingStatic('mode'));

    // Empty buffer requires no draws and returns the same array without throwing.
    const emptyBinom = [];
    assert.strictEqual(jStat.binomial(10, 0.5).sample(emptyBinom), emptyBinom);
    assert.deepStrictEqual(emptyBinom, []);
  });

  test('preserves distribution constructor as this receiver across jStat.extend hooks', () => {
    const jStat = createDistJStat();
    const otherJStat = createDistJStat();

    jStat.extend(jStat.binomial, {
      mean(n, p) {
        assert.strictEqual(this, jStat.binomial);
        return this.pdf(1, n, p);
      },
      inv(p, n, prob) {
        assert.strictEqual(this, jStat.binomial);
        return this.cdf(0, n, prob) + p;
      },
      sample(n, p) {
        assert.strictEqual(this, jStat.binomial);
        return this.pdf(0, n, p);
      },
    });

    const b = jStat.binomial(10, 0.5);
    assert.strictEqual(b.mean(), jStat.binomial.pdf(1, 10, 0.5));
    assert.strictEqual(b.inv(0.25), jStat.binomial.cdf(0, 10, 0.5) + 0.25);
    assert.deepStrictEqual(b.inv([0.25]).toArray(), [jStat.binomial.cdf(0, 10, 0.5) + 0.25]);
    assert.strictEqual(b.sample(), jStat.binomial.pdf(0, 10, 0.5));

    const sampleBuf = [0];
    assert.strictEqual(b.sample(sampleBuf), sampleBuf);
    assert.deepStrictEqual(sampleBuf, [jStat.binomial.pdf(0, 10, 0.5)]);

    // Extension must not leak into an isolated factory.
    assert.throws(() => otherJStat.binomial(10, 0.5).mean(), TypeError);

    jStat.extend(jStat.tukey, {
      logpdf(x, nmeans, df) {
        assert.strictEqual(this, jStat.tukey);
        return Math.log(this.sf(x, nmeans, df));
      },
    });

    const t = jStat.tukey(2, 100);
    assert.strictEqual(t.logpdf(3), Math.log(jStat.tukey.sf(3, 2, 100)));
    assert.deepStrictEqual(t.logpdf([3]).toArray(), [Math.log(jStat.tukey.sf(3, 2, 100))]);
    const emptyVecRes = t.logpdf([]);
    const emptyMatRes = t.logpdf([[]]);
    const emptyMultiRowRes = t.logpdf([[], []]);
    const emptyBoundRes = jStat([]).tukey(2, 100).logpdf();
    assert.ok(emptyVecRes instanceof jStat);
    assert.ok(emptyMatRes instanceof jStat);
    assert.ok(emptyMultiRowRes instanceof jStat);
    assert.ok(emptyBoundRes instanceof jStat);
    assert.deepStrictEqual(emptyVecRes.toArray(), []);
    assert.deepStrictEqual(emptyMatRes.toArray(), []);
    assert.deepStrictEqual(emptyMultiRowRes.toArray(), [[], []]);
    assert.deepStrictEqual(emptyBoundRes.toArray(), []);

    const expectMissingLogpdf = (err) => {
      assert.ok(err instanceof TypeError);
      assert.strictEqual(err.message, "Distribution static method 'logpdf' is not a function");
      return true;
    };
    assert.throws(() => otherJStat.tukey(2, 100).logpdf(3), expectMissingLogpdf);
    assert.throws(() => otherJStat.tukey(2, 100).logpdf([]), expectMissingLogpdf);
    assert.throws(() => otherJStat.tukey(2, 100).logpdf([[]]), expectMissingLogpdf);
    assert.throws(() => otherJStat([]).tukey(2, 100).logpdf(), expectMissingLogpdf);
  });
});

describe('in-place sample(arr?) isolated from T003', () => {
  test('fills scalar, 1D, single-row 2D, multi-row 2D, and empty buffers in place', () => {
    const jStat = createDistJStat();
    assert.strictEqual(jStat.alter, undefined, 'T005 must not depend on T003 jStat.alter');

    const cases = [
      { name: 'chisquare', params: [4] },
      { name: 'normal', params: [1, 2] },
      { name: 'triangular', params: [1, 11, 5] },
      { name: 'poisson', params: [4] },
      { name: 'poisson', params: [25] },
    ];

    withPoisonedMathRandom(() => {
      for (const { name, params } of cases) {
        const dist = jStat[name](...params);

        // Scalar parity against static sampler.
        jStat.setRandom(createSeededRandom(`scalar-${name}-${params.join('-')}`));
        const staticScalar = jStat[name].sample(...params);
        jStat.setRandom(createSeededRandom(`scalar-${name}-${params.join('-')}`));
        const instScalar = dist.sample();
        assert.strictEqual(Object.is(instScalar, staticScalar), true);

        // 1D vector in-place identity and draw order.
        jStat.setRandom(createSeededRandom(`vec-${name}-${params.join('-')}`));
        const expectedVec = [dist.sample(), dist.sample(), dist.sample()];
        jStat.setRandom(createSeededRandom(`vec-${name}-${params.join('-')}`));
        const vecBuf = [0, 0, 0];
        const vecRet = dist.sample(vecBuf);
        assert.strictEqual(vecRet, vecBuf);
        assert.deepStrictEqual(vecBuf, expectedVec);

        // Single-row 2D matrix preserves exact outer array identity (no unwrapping).
        jStat.setRandom(createSeededRandom(`single-${name}-${params.join('-')}`));
        const expectedSingle = [[dist.sample(), dist.sample()]];
        jStat.setRandom(createSeededRandom(`single-${name}-${params.join('-')}`));
        const singleRowBuf = [[0, 0]];
        const singleRowRet = dist.sample(singleRowBuf);
        assert.strictEqual(singleRowRet, singleRowBuf);
        assert.deepStrictEqual(singleRowBuf, expectedSingle);

        // Multi-row 2D matrix in-place identity and row-major draw order.
        jStat.setRandom(createSeededRandom(`mat-${name}-${params.join('-')}`));
        const expectedMat = [
          [dist.sample(), dist.sample()],
          [dist.sample(), dist.sample()],
        ];
        jStat.setRandom(createSeededRandom(`mat-${name}-${params.join('-')}`));
        const matBuf = [
          [0, 0],
          [0, 0],
        ];
        const matRet = dist.sample(matBuf);
        assert.strictEqual(matRet, matBuf);
        assert.deepStrictEqual(matBuf, expectedMat);

        // Empty array returns the same buffer safely.
        const emptyBuf = [];
        assert.strictEqual(dist.sample(emptyBuf), emptyBuf);
        assert.deepStrictEqual(emptyBuf, []);
      }
    });
  });
});

describe('dynamic setRandom and direct _random_fn override across all 20 samplers', () => {
  test('honors setRandom, direct _random_fn, re-binding, and factory isolation', () => {
    const jStat = createDistJStat();
    const otherJStat = createDistJStat();

    withPoisonedMathRandom(() => {
      for (const { dist, method, params } of SAMPLER_SPECS) {
        const tag = `${dist}.${method}(${params.join(', ')})`;

        let setRandomCalls = 0;
        const rngA = createSeededRandom(`setRandom-${tag}`);
        jStat.setRandom(() => {
          setRandomCalls += 1;
          return rngA();
        });
        const viaSetRandom = Array.from({ length: 8 }, () => jStat[dist][method](...params));
        assert.ok(setRandomCalls > 0, `${tag} must consume setRandom RNG`);

        // Direct _random_fn reassignment (without calling setRandom) must take effect immediately.
        let directCalls = 0;
        const rngDirect = createSeededRandom(`setRandom-${tag}`);
        jStat._random_fn = () => {
          directCalls += 1;
          return rngDirect();
        };
        const viaDirect = Array.from({ length: 8 }, () => jStat[dist][method](...params));
        assert.strictEqual(directCalls, setRandomCalls, `${tag} direct RNG draw count`);
        assert.deepStrictEqual(viaDirect, viaSetRandom, `${tag} direct RNG matches setRandom`);

        // Mid-session switch to a distinct seed diverges immediately.
        jStat._random_fn = createSeededRandom(`alt-seed-${tag}`);
        const viaAlt = Array.from({ length: 8 }, () => jStat[dist][method](...params));
        assert.notDeepStrictEqual(viaAlt, viaSetRandom, `${tag} diverges on distinct seed`);

        // Factory isolation: otherJStat uses its own _random_fn stream independently.
        otherJStat.setRandom(createSeededRandom(`other-seed-${tag}`));
        const fromOther = Array.from({ length: 8 }, () => otherJStat[dist][method](...params));
        assert.notDeepStrictEqual(fromOther, viaAlt);
      }
    });
  });
});

describe('v2-fixes distribution expectations (8/8 specs)', () => {
  test('passes all 8 expectations in expectations/distributions.js', async () => {
    assert.strictEqual(distributionExpectations.length, 8);
    const jStat = createDistJStat();

    for (const spec of distributionExpectations) {
      const result = await evaluateV2Spec(spec, { isV2: true, api: jStat });
      assert.strictEqual(
        result.outcome,
        'pass',
        result.error ? `${spec.id}: ${String(result.error)}` : `${spec.id} failed`
      );
    }
  });
});
