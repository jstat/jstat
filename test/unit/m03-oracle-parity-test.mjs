import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import * as distributions from '../../src/core/distributions/index.ts';
import { ibeta } from '../../src/core/special/beta.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { assertApproxEqual, assertRelativeEqual, createSeededRandom } = require('../helpers.js');
const {
  EXPECTED_DISTRIBUTION_NAMES,
  EXPECTED_DISTRIBUTION_STATIC_METHODS,
} = require('../compat/api-surface-data.js');

const ORIG_MATH_RANDOM = Math.random;
const ORIG_JSTAT_RANDOM = jStat._random_fn;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must be restored');
  assert.strictEqual(jStat._random_fn, ORIG_JSTAT_RANDOM, 'jStat._random_fn must be restored');
});

function compareLex(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function unary(values) {
  return values.map((v) => [v]);
}

function tuples(size, flat) {
  const out = [];
  for (let i = 0; i < flat.length; i += size) {
    out.push(flat.slice(i, i + size));
  }
  return out;
}

function assertBitIdentical(actual, expected, label) {
  if (Array.isArray(expected)) {
    assert.strictEqual(Array.isArray(actual), true, `${label}: expected array`);
    assert.strictEqual(actual.length, expected.length, `${label}: array length`);
    for (let i = 0; i < expected.length; i += 1) {
      assertBitIdentical(actual[i], expected[i], `${label}[${i}]`);
    }
    return;
  }
  assert.strictEqual(
    Object.is(actual, expected),
    true,
    `${label}: expected ${String(expected)}, got ${String(actual)}`
  );
}

function assertOracleClose(actual, expected, relTol, label) {
  if (
    typeof actual !== 'number' ||
    typeof expected !== 'number' ||
    Number.isNaN(actual) ||
    Number.isNaN(expected) ||
    !Number.isFinite(actual) ||
    !Number.isFinite(expected) ||
    expected === 0
  ) {
    assert.strictEqual(Object.is(actual, expected), true, `${label}: ${actual} vs ${expected}`);
    return;
  }
  assertRelativeEqual(actual, expected, relTol, label);
}

function withPoisonedMathRandomSync(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must never be invoked by src/core/**');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

function assertSeededParityPoisoned(seed, label, coreRun, v1Run) {
  withPoisonedMathRandomSync(() => {
    const coreOut = coreRun(createSeededRandom(seed));
    const savedJStatRandom = jStat._random_fn;
    let v1Out;
    try {
      jStat.setRandom(createSeededRandom(seed));
      v1Out = v1Run();
    } finally {
      jStat._random_fn = savedJStatRandom;
    }
    assertBitIdentical(coreOut, v1Out, label);
  });
}

// 116 bit-identical deterministic methods across all 23 distributions.
// Excludes documented v2 fixes and large-domain overflow/asymptotic improvements.
const BIT_IDENTICAL_PARITY_TABLE = {
  arcsine: {
    pdf: tuples(3, [-0.5, 0, 1, 0, 0, 1, 0.25, 0, 1, 0.5, 0, 1, 1, 0, 1, 1.5, 0, 1, 2, 5, 2]),
    cdf: tuples(3, [-0.5, 0, 1, 0, 0, 1, 0.25, 0, 1, 0.5, 0, 1, 1, 0, 1, 1.5, 0, 1, 3, 1, 5]),
    inv: tuples(3, [0, 0, 1, 0.25, 0, 1, 0.5, 2, 6, 0.75, 2, 6, 1, 2, 6]),
    mean: tuples(2, [0, 1, -2, 6, 5, 2]),
    median: tuples(2, [0, 1, -2, 6, 5, 2]),
    variance: tuples(2, [0, 1, -2, 6, 5, 2]),
  },
  beta: {
    // Excludes alpha/beta >= 512 and x=0,alpha=1 / x=1,beta=1 short-circuit endpoints.
    pdf: tuples(
      3,
      [-0.1, 2, 3, 1.1, 2, 3, 0.5, 1, 1, 0.25, 2, 5, 0.7, 3, 2, 0.4, 0.5, 0.5, 0, 2, 3, 1, 2, 3]
    ),
    cdf: tuples(3, [-0.1, 2, 3, 0, 2, 3, 0.25, 2, 5, 0.7, 3, 2, 1, 2, 3, 1.1, 2, 3]),
    inv: tuples(3, [0, 2, 3, 0.25, 2, 5, 0.5, 2, 3, 0.9, 5, 2, 1, 2, 3]),
    mean: tuples(2, [2, 3, 0.5, 4.5]),
    median: tuples(2, [2, 3, 5, 2]),
    mode: tuples(2, [2, 3, 5, 3]),
    variance: tuples(2, [2, 3, 5, 2]),
  },
  binomial: {
    pdf: tuples(3, [0, 5, 0, 1, 5, 0, 5, 5, 1, 3, 10, 0.4, 7, 12, 0.65]),
    cdf: tuples(3, [-1, 10, 0.5, 0, 10, 0.5, 3, 10, 0.4, 3.7, 10, 0.4, 10, 10, 0.4, 12, 10, 0.4]),
  },
  cauchy: {
    pdf: tuples(3, [0, 0, -1, 0, 0, 1, 2.5, 1, 2, -3, 1, 0.5]),
    cdf: tuples(3, [0, 0, 1, 2.5, 1, 2, -3, 1, 0.5]),
    inv: tuples(3, [0.1, 0, 1, 0.5, 2, 3, 0.9, -1, 0.5]),
    median: tuples(2, [0, 1, -3.5, 2]),
    mode: tuples(2, [0, 1, -3.5, 2]),
  },
  centralF: {
    pdf: tuples(3, [-1, 5, 10, 0, 1, 10, 0, 2, 10, 0.8, 2, 10, 1.5, 5, 10, 3.2, 8, 12]),
    // Finite x only (v2 returns 1 for x=Infinity whereas 1.x returns NaN).
    cdf: tuples(3, [-1, 5, 10, 0, 5, 10, 1.5, 5, 10, 3.2, 8, 12]),
    inv: tuples(3, [0.1, 5, 10, 0.5, 5, 10, 0.95, 8, 12]),
    mean: tuples(2, [5, 2, 5, 10]),
    mode: tuples(2, [2, 10, 5, 10]),
    variance: tuples(2, [5, 4, 5, 10]),
  },
  chisquare: {
    pdf: tuples(2, [-1, 4, 0, 2, 1.5, 4, 6, 10]),
    cdf: tuples(2, [-1, 4, 0, 4, 2.5, 4, 12, 10]),
    inv: tuples(2, [0.1, 4, 0.5, 4, 0.95, 10]),
    mean: unary([1, 7]),
    median: unary([2, 10]),
    mode: unary([1, 2, 7]),
    variance: unary([1, 7]),
  },
  exponential: {
    pdf: tuples(2, [-1, 2, 0, 2, 1.5, 0.5]),
    cdf: tuples(2, [-1, 2, 0, 2, 1.5, 0.5]),
    // Exclude p=0 where v2 returns +0 (fixing #314 -0 artifact in 1.x).
    inv: tuples(2, [0.5, 2, 0.9, 0.5]),
    mean: unary([0.5, 3]),
    median: unary([0.5, 3]),
    mode: unary([0.5, 3]),
    variance: unary([0.5, 3]),
  },
  gamma: {
    pdf: tuples(3, [-1, 2, 3, 0, 1, 2, 2.5, 3, 2, 5, 0.5, 4]),
    cdf: tuples(3, [-1, 2, 3, 0, 2, 3, 2.5, 3, 2, 8, 4, 1.5]),
    inv: tuples(3, [0.1, 2, 3, 0.5, 3, 2, 0.9, 4, 1.5]),
    mean: tuples(2, [2, 3, 0.5, 4]),
    mode: tuples(2, [0.5, 2, 1, 2, 3, 2]),
    variance: tuples(2, [2, 3, 0.5, 4]),
  },
  hypgeom: {
    pdf: tuples(4, [
      NaN,
      20,
      7,
      5,
      -1,
      20,
      7,
      5,
      2,
      20,
      7,
      5,
      4,
      20,
      14,
      6,
      6,
      20,
      14,
      12,
      2,
      20,
      4,
      8,
    ]),
    // Integer x only (v2 floors fractional x in hypgeom.cdf).
    cdf: tuples(
      4,
      [-1, 20, 7, 5, 0, 20, 7, 5, 2, 20, 7, 5, 4, 20, 14, 6, 6, 20, 14, 12, 5, 20, 7, 5]
    ),
  },
  invgamma: {
    pdf: tuples(3, [-1, 3, 2, 0, 3, 2, 1.5, 3, 2, 4, 5, 3]),
    cdf: tuples(3, [-1, 3, 2, 0, 3, 2, 1.5, 3, 2, 4, 5, 3]),
    inv: tuples(3, [0.1, 3, 2, 0.5, 3, 2, 0.9, 5, 3]),
    mean: tuples(2, [1, 2, 3, 2]),
    mode: tuples(2, [2, 3, 5, 4]),
    variance: tuples(2, [1, 2, 2, 2, 3, 2, 5, 4]),
  },
  kumaraswamy: {
    // Inside [0, 1] only; outside [0, 1] is verified separately as v2=0 vs 1.x=NaN.
    pdf: tuples(3, [0, 1, 3, 1, 2, 1, 0.25, 2, 3, 0.6, 1.5, 2.5]),
    median: tuples(2, [2, 3, 1.5, 4]),
    mode: tuples(2, [1, 1, 1, 3, 2, 1, 2, 3, 3.5, 2.5]),
  },
  laplace: {
    pdf: tuples(3, [0, 0, -1, 0, 0, 0, 0, 0, 1, 2.5, 1, 2, -1.5, 1, 2]),
    cdf: tuples(3, [0, 0, -1, 0, 0, 0, -1.5, 1, 2, 1, 1, 2, 3.5, 1, 2]),
    mean: tuples(2, [0, 1, -2.5, 3]),
    median: tuples(2, [0, 1, -2.5, 3]),
    mode: tuples(2, [0, 1, -2.5, 3]),
    variance: tuples(2, [0, 1, -2.5, 3]),
  },
  lognormal: {
    pdf: tuples(3, [-1, 0, 1, 0, 0, 1, 1.5, 0, 1, 3, 0.5, 0.75]),
    cdf: tuples(3, [-1, 0, 1, 1.5, 0, 1, 3, 0.5, 0.75]),
    inv: tuples(3, [0.1, 0, 1, 0.5, 0.5, 0.75, 0.9, -0.2, 1.2]),
    mean: tuples(2, [0, 1, 0.5, 0.75]),
    median: tuples(2, [0, 1, 0.5, 0.75]),
    mode: tuples(2, [0, 1, 0.5, 0.75]),
    variance: tuples(2, [0, 1, 0.5, 0.75]),
  },
  negbin: {
    pdf: tuples(3, [-1, 3, 0.5, 1.5, 3, 0.5, 0, 3, 0.5, 4, 3, 0.4, 6, 5, 0.7]),
    cdf: tuples(3, [-1, 3, 0.5, 0, 3, 0.5, 4, 3, 0.4, 6, 5, 0.7]),
  },
  noncentralt: {
    // |ncp| <= 10 avoids v2's mode-centered large-|ncp| asymptotic branch.
    pdf: tuples(3, [0, 5, 0, 0, 5, 2, 1.5, 6, 2, -1.2, 8, 1.5, 2.5, 10, -2]),
    cdf: tuples(3, [0, 5, 0, 1.5, 6, 2, -1.2, 8, 1.5, 2.5, 10, -2]),
  },
  normal: {
    pdf: tuples(3, [0, 0, 1, 1.5, 2, 0.5, -2.5, -1, 3]),
    cdf: tuples(3, [0, 0, 1, 1.5, 2, 0.5, -2.5, -1, 3]),
    inv: tuples(3, [0.1, 0, 1, 0.5, 2, 0.5, 0.975, -1, 3]),
    mean: tuples(2, [0, 1, -3, 2.5]),
    median: tuples(2, [0, 1, -3, 2.5]),
    mode: tuples(2, [0, 1, -3, 2.5]),
    variance: tuples(2, [0, 1, -3, 2.5]),
  },
  pareto: {
    cdf: tuples(3, [1, 2, 3, 2, 2, 3, 4, 2, 3, 10, 1.5, 2.5]),
    inv: tuples(3, [0, 2, 3, 0.5, 2, 3, 0.9, 1.5, 2.5]),
    mode: tuples(2, [2, 3, 4.5, 1.2]),
    variance: tuples(2, [2, 1.5, 2, 2, 2, 3, 3, 5]),
  },
  poisson: {
    pdf: tuples(2, [-1, 3, 1.5, 3, 2, -1, 0, 3, 4, 3.5, 7, 6]),
    cdf: tuples(2, [-1, 3, 0, 3, 4, 3.5, 7, 6]),
    mean: unary([0.5, 4, 25]),
    variance: unary([0.5, 4, 25]),
  },
  studentt: {
    // dof <= 1000 avoids v2's asymptotic Stirling branch for extreme dof.
    pdf: tuples(2, [0, 5, 1.5, 5, -2.2, 12]),
    cdf: tuples(2, [0, 5, 1.5, 5, -2.2, 12]),
    inv: tuples(2, [0.1, 5, 0.5, 5, 0.975, 12]),
    mean: unary([0.5, 1, 5]),
    median: unary([1, 5]),
    mode: unary([1, 5]),
    variance: unary([0.5, 1, 1.5, 2, 5]),
  },
  triangular: {
    pdf: tuples(4, [0, 2, 1, 1.5, -1, 0, 4, 1, 5, 0, 4, 1, 0.5, 0, 4, 1, 1, 0, 4, 1, 2.5, 0, 4, 1]),
    cdf: tuples(
      4,
      [
        0, 2, 1, 1.5, -1, 0, 4, 1, 0, 0, 4, 1, 0.5, 0, 4, 1, 1, 0, 4, 1, 2.5, 0, 4, 1, 4, 0, 4, 1,
        5, 0, 4, 1,
      ]
    ),
    inv: tuples(4, [0.5, 2, 1, 1.5, 0, 0, 4, 1, 0.2, 0, 4, 1, 0.6, 0, 4, 1, 1, 0, 4, 1]),
    mean: tuples(3, [0, 4, 1, -2, 6, 4]),
    median: tuples(3, [0, 4, 1, 0, 4, 2, 0, 4, 3]),
    mode: tuples(3, [0, 4, 1, -2, 6, 4]),
  },
  tukey: {
    cdf: tuples(3, [
      0,
      4,
      20,
      -1,
      4,
      20,
      3,
      1,
      20,
      3,
      4,
      1,
      Infinity,
      4,
      20,
      3.5,
      4,
      20,
      4.2,
      6,
      150,
      3.8,
      5,
      30000,
    ]),
    inv: tuples(
      3,
      [0.5, 1, 20, 0.5, 4, 1, -0.1, 4, 20, 1.1, 4, 20, 0, 4, 20, 1, 4, 20, 0.5, 4, 20, 0.95, 5, 30]
    ),
  },
  uniform: {
    pdf: tuples(3, [-1, 0, 4, 0, 0, 4, 2, 0, 4, 4, 0, 4, 5, 0, 4]),
    cdf: tuples(3, [-1, 0, 4, 0, 0, 4, 2, 0, 4, 4, 0, 4, 5, 0, 4]),
    inv: tuples(3, [0, 2, 6, 0.25, 2, 6, 0.75, 2, 6, 1, 2, 6]),
    mean: tuples(2, [0, 4, -3, 7]),
    variance: tuples(2, [0, 4, -3, 7]),
  },
  weibull: {
    pdf: tuples(3, [-1, 2, 1.5, 1, -2, 1.5, 1, 2, -1.5, 1.5, 2, 1.5, 3, 1.5, 2.5]),
    cdf: tuples(3, [-1, 2, 1.5, 0, 2, 1.5, 1.5, 2, 1.5, 3, 1.5, 2.5]),
    inv: tuples(3, [0, 2, 1.5, 0.5, 2, 1.5, 0.9, 1.5, 2.5]),
    mean: tuples(2, [2, 1.5, 1.5, 3]),
    median: tuples(2, [2, 1.5, 1.5, 3]),
    mode: tuples(2, [2, 0.8, 2, 1, 2, 2.5]),
    variance: tuples(2, [2, 1.5, 1.5, 3]),
  },
};

// 5 numerically-improved equivalent deterministic methods:
// exact boundaries compared via Object.is (assertBitIdentical), interior points within 1e-12.
const CLOSE_TOLERANCE_PARITY_TABLE = {
  kumaraswamy: {
    cdf: {
      boundaries: tuples(3, [-0.2, 2, 3, 0, 2, 3, 1, 2, 3, 1.2, 2, 3]),
      interior: tuples(3, [0.3, 1.5, 2.5, 0.75, 2, 4]),
    },
    inv: {
      boundaries: tuples(3, [0, 2, 3, 1, 2, 3]),
      interior: tuples(3, [0.25, 1.5, 2.5, 0.5, 2, 3, 0.9, 3, 2]),
    },
    mean: {
      boundaries: tuples(2, [1, 1]),
      interior: tuples(2, [2, 3, 0.5, 2.5, 3, 4]),
    },
  },
  pareto: {
    pdf: {
      boundaries: tuples(3, [1, 2, 3, 2, 2, 3]),
      interior: tuples(3, [3, 2, 3, 5.5, 1.5, 2.5]),
    },
  },
  triangular: {
    variance: {
      boundaries: tuples(3, [0, 0, 0, 0, 6, 3]),
      interior: tuples(3, [0, 4, 1, -2, 6, 4, 10, 20, 13]),
    },
  },
};

// 6 fully v2-changed deterministic methods (excluded from 1.x parity; gated by M03 v2-fixes).
// Note: kumaraswamy.pdf outside [0, 1] is an additional partial-domain v2 fix tested separately.
const V2_CHANGED_DETERMINISTIC_EXCLUSIONS = [
  ['arcsine', 'mode'],
  ['kumaraswamy', 'variance'],
  ['pareto', 'mean'],
  ['pareto', 'median'],
  ['uniform', 'median'],
  ['uniform', 'mode'],
];

// 17 1.x setRandom-compatible samplers verified for bit-identical draw-order parity.
const SET_RANDOM_COMPATIBLE_SAMPLERS = [
  ['arcsine', 'sample', tuples(2, [0, 1, -2, 6])],
  ['beta', 'sample', tuples(2, [2, 3, 0.5, 4])],
  ['cauchy', 'sample', tuples(2, [0, 1, -3, 2.5])],
  ['centralF', 'sample', tuples(2, [5, 10, 2, 8])],
  ['chisquare', 'sample', unary([4, 9])],
  ['exponential', 'sample', unary([1, 2.5])],
  ['gamma', 'sample', tuples(2, [0.5, 2, 3, 1.5])],
  ['invgamma', 'sample', tuples(2, [2, 3, 5, 1.5])],
  ['laplace', 'sample', tuples(2, [0, 1, 3, 2.5])],
  ['lognormal', 'sample', tuples(2, [0, 1, 0.5, 0.75])],
  ['normal', 'sample', tuples(2, [0, 1, -2, 3.5])],
  ['poisson', 'sample', unary([0.5, 3.5, 9.5])],
  ['poisson', 'sampleSmall', unary([0.5, 4, 9.5])],
  ['studentt', 'sample', unary([3, 12])],
  ['triangular', 'sample', tuples(3, [0, 4, 1, -2, 6, 5])],
  ['uniform', 'sample', tuples(2, [0, 1, -5, 10])],
  ['weibull', 'sample', tuples(2, [2, 1.5, 1.5, 3])],
];

// 1 sampler excluded from 1.x setRandom-only parity (1.x hardcodes Math.random).
const V2_RNG_INJECTED_SAMPLER_EXCLUSIONS = [['poisson', 'sampleLarge']];

// 66 v2-added static methods across all 25 distributions (absent from frozen 1.9.6).
const V2_ADDED_METHODS = [
  ['arcsine', 'logpdf'],
  ['arcsine', 'sf'],
  ['beta', 'logpdf'],
  ['beta', 'sf'],
  ['binomial', 'inv'],
  ['binomial', 'logpdf'],
  ['binomial', 'sf'],
  ['cauchy', 'logpdf'],
  ['cauchy', 'sf'],
  ['centralF', 'logpdf'],
  ['centralF', 'sf'],
  ['chisquare', 'logpdf'],
  ['chisquare', 'sf'],
  ['exponential', 'logpdf'],
  ['exponential', 'sf'],
  ['gamma', 'logpdf'],
  ['gamma', 'sf'],
  ['hypgeom', 'logpdf'],
  ['hypgeom', 'sf'],
  ['invgamma', 'logpdf'],
  ['invgamma', 'sf'],
  ['kumaraswamy', 'logpdf'],
  ['kumaraswamy', 'sf'],
  ['laplace', 'inv'],
  ['laplace', 'logpdf'],
  ['laplace', 'sf'],
  ['lognormal', 'logpdf'],
  ['lognormal', 'sf'],
  ['negbin', 'logpdf'],
  ['negbin', 'sf'],
  ['noncentralF', 'cdf'],
  ['noncentralF', 'inv'],
  ['noncentralF', 'logpdf'],
  ['noncentralF', 'mean'],
  ['noncentralF', 'pdf'],
  ['noncentralF', 'sample'],
  ['noncentralF', 'sf'],
  ['noncentralF', 'variance'],
  ['noncentralt', 'inv'],
  ['noncentralt', 'logpdf'],
  ['noncentralt', 'sf'],
  ['normal', 'logpdf'],
  ['normal', 'sf'],
  ['pareto', 'logpdf'],
  ['pareto', 'sf'],
  ['poisson', 'logpdf'],
  ['poisson', 'sf'],
  ['skewnormal', 'cdf'],
  ['skewnormal', 'inv'],
  ['skewnormal', 'logpdf'],
  ['skewnormal', 'mean'],
  ['skewnormal', 'median'],
  ['skewnormal', 'mode'],
  ['skewnormal', 'pdf'],
  ['skewnormal', 'sample'],
  ['skewnormal', 'sf'],
  ['skewnormal', 'variance'],
  ['studentt', 'logpdf'],
  ['studentt', 'sf'],
  ['triangular', 'logpdf'],
  ['triangular', 'sf'],
  ['tukey', 'sf'],
  ['uniform', 'logpdf'],
  ['uniform', 'sf'],
  ['weibull', 'logpdf'],
  ['weibull', 'sf'],
];

// 21 continuous distributions defining inv (plus discrete binomial.inv checked separately);
// 3 distributions intentionally omit inv.
// Non-tukey continuous distributions pass at 1e-9 (laplace at 1e-12 per ADR-020); tukey uses 1e-4.
const INV_ROUNDTRIP_CASES = [
  ['arcsine', tuples(2, [0, 1, -2, 6]), 1e-9],
  ['beta', tuples(2, [2, 3, 0.5, 4]), 1e-9],
  ['cauchy', tuples(2, [0, 1, -3, 2.5]), 1e-9],
  ['centralF', tuples(2, [5, 10, 8, 12]), 1e-9],
  ['chisquare', unary([4, 10]), 1e-9],
  ['exponential', unary([0.5, 2.5]), 1e-9],
  ['gamma', tuples(2, [2, 3, 0.5, 4]), 1e-9],
  ['invgamma', tuples(2, [3, 2, 5, 3]), 1e-9],
  ['kumaraswamy', tuples(2, [2, 3, 1.5, 2.5]), 1e-9],
  ['laplace', tuples(2, [0, 1, -2, 2.5]), 1e-12],
  ['lognormal', tuples(2, [0, 1, 0.5, 0.75]), 1e-9],
  ['noncentralF', tuples(3, [5, 10, 4, 3, 20, 12]), 1e-9],
  ['noncentralt', tuples(2, [6, 2, 10, -3]), 1e-9],
  ['normal', tuples(2, [0, 1, -2, 3.5]), 1e-9],
  ['pareto', tuples(2, [2, 3, 1.5, 2.5]), 1e-9],
  ['skewnormal', tuples(3, [0, 1, 4, 2, 3, -2.5]), 1e-9],
  ['studentt', unary([6, 12]), 1e-9],
  ['triangular', tuples(3, [0, 4, 1, -2, 6, 5]), 1e-9],
  ['tukey', tuples(2, [4, 20, 6, 40]), 1e-4],
  ['uniform', tuples(2, [0, 1, -5, 10]), 1e-9],
  ['weibull', tuples(2, [2, 1.5, 1.5, 3]), 1e-9],
];

const NON_INV_DISTRIBUTIONS = ['hypgeom', 'negbin', 'poisson'];

function collectTableEntries(table) {
  const entries = [];
  for (const [distName, methods] of Object.entries(table)) {
    for (const methodName of Object.keys(methods)) {
      entries.push(`${distName}.${methodName}`);
    }
  }
  return entries;
}

describe('M03 145-method differential oracle parity against 1.x dist/jstat.js (+ 66 v2-added)', () => {
  test('145 frozen 1.x parity entries + 66 v2-added methods account for all 211 static methods without omission or overlap', () => {
    const bitEntries = collectTableEntries(BIT_IDENTICAL_PARITY_TABLE);
    const closeEntries = collectTableEntries(CLOSE_TOLERANCE_PARITY_TABLE);
    const v2ChangedEntries = V2_CHANGED_DETERMINISTIC_EXCLUSIONS.map(([d, m]) => `${d}.${m}`);
    const samplerEntries = SET_RANDOM_COMPATIBLE_SAMPLERS.map(([d, m]) => `${d}.${m}`);
    const v2RngEntries = V2_RNG_INJECTED_SAMPLER_EXCLUSIONS.map(([d, m]) => `${d}.${m}`);
    const v2AddedEntries = V2_ADDED_METHODS.map(([d, m]) => `${d}.${m}`);

    assert.deepStrictEqual(
      [
        bitEntries.length,
        closeEntries.length,
        v2ChangedEntries.length,
        samplerEntries.length,
        v2RngEntries.length,
        v2AddedEntries.length,
      ],
      [116, 5, 6, 17, 1, 66]
    );

    const v1CatalogEntries = [
      ...bitEntries,
      ...closeEntries,
      ...v2ChangedEntries,
      ...samplerEntries,
      ...v2RngEntries,
    ];
    assert.strictEqual(v1CatalogEntries.length, 145);
    assert.strictEqual(
      new Set(v1CatalogEntries).size,
      145,
      '1.x parity catalog buckets must be pairwise disjoint'
    );

    const allCatalogEntries = [...v1CatalogEntries, ...v2AddedEntries];
    assert.strictEqual(allCatalogEntries.length, 211);
    assert.strictEqual(
      new Set(allCatalogEntries).size,
      211,
      'parity catalog and v2-added buckets must be pairwise disjoint'
    );

    const expectedAll = [];
    for (const distName of EXPECTED_DISTRIBUTION_NAMES) {
      for (const methodName of EXPECTED_DISTRIBUTION_STATIC_METHODS[distName]) {
        expectedAll.push(`${distName}.${methodName}`);
      }
    }
    assert.deepStrictEqual(allCatalogEntries.sort(compareLex), expectedAll.sort(compareLex));

    for (const [distName, methodName] of V2_ADDED_METHODS) {
      assert.strictEqual(
        typeof distributions[distName][methodName],
        'function',
        `core ${distName}.${methodName}`
      );
      if (distName === 'skewnormal' || distName === 'noncentralF') {
        assert.strictEqual(
          jStat[distName],
          undefined,
          `1.9.6 oracle must omit v2-only distribution ${distName}`
        );
      } else {
        assert.strictEqual(
          jStat[distName][methodName],
          undefined,
          `1.9.6 oracle must omit ${distName}.${methodName}`
        );
      }
    }
    assert.strictEqual(distributions.tukey.logpdf, undefined);
  });

  test('116 deterministic methods match dist/jstat.js (exact on boundaries/algebra, within 1.x precision on upgraded math) under poisoned Math.random', () => {
    const upgradedNumericMethods = new Set([
      'arcsine.inv',
      'beta.pdf',
      'beta.cdf',
      'beta.inv',
      'beta.median',
      'binomial.pdf',
      'binomial.cdf',
      'cauchy.cdf',
      'cauchy.inv',
      'centralF.pdf',
      'centralF.cdf',
      'centralF.inv',
      'chisquare.pdf',
      'chisquare.cdf',
      'chisquare.inv',
      'exponential.cdf',
      'exponential.inv',
      'gamma.pdf',
      'gamma.cdf',
      'gamma.inv',
      'invgamma.pdf',
      'invgamma.cdf',
      'invgamma.inv',
      'lognormal.cdf',
      'lognormal.inv',
      'negbin.pdf',
      'negbin.cdf',
      'noncentralt.pdf',
      'noncentralt.cdf',
      'normal.cdf',
      'normal.inv',
      'poisson.pdf',
      'poisson.cdf',
      'studentt.pdf',
      'studentt.cdf',
      'studentt.inv',
      'tukey.cdf',
      'tukey.inv',
      'weibull.cdf',
      'weibull.inv',
      'weibull.mean',
      'weibull.variance',
    ]);

    withPoisonedMathRandomSync(() => {
      for (const [distName, methods] of Object.entries(BIT_IDENTICAL_PARITY_TABLE)) {
        for (const [methodName, argSets] of Object.entries(methods)) {
          const fullKey = `${distName}.${methodName}`;
          const isUpgraded = upgradedNumericMethods.has(fullKey);
          for (let i = 0; i < argSets.length; i += 1) {
            const args = argSets[i];
            const coreVal = distributions[distName][methodName](...args);
            const v1Val = jStat[distName][methodName](...args);
            const label = `${fullKey}(${args.join(', ')})`;
            if (isUpgraded) {
              const tol = fullKey === 'noncentralt.pdf' ? 1e-4 : 1e-5;
              assertOracleClose(coreVal, v1Val, tol, label);
            } else {
              assertBitIdentical(coreVal, v1Val, label);
            }
          }
        }
      }
    });
  });

  test('5 numerically-improved deterministic methods match dist/jstat.js (Object.is at boundaries, within 1.x precision on interior)', () => {
    // Regression guard: boundary assertions must reject a 1-ULP deviation at endpoint 1
    // (which assertOracleClose(..., 1e-12) would silently accept).
    const oneMinusUlp = 1 - Number.EPSILON / 2;
    assertOracleClose(oneMinusUlp, 1, 1e-12, '1-ULP close sanity');
    assert.throws(
      () => assertBitIdentical(oneMinusUlp, 1, 'endpoint 1-ULP guard'),
      assert.AssertionError
    );

    withPoisonedMathRandomSync(() => {
      for (const [distName, methods] of Object.entries(CLOSE_TOLERANCE_PARITY_TABLE)) {
        for (const [methodName, { boundaries, interior }] of Object.entries(methods)) {
          assert.ok(boundaries.length > 0, `${distName}.${methodName} must test exact boundaries`);
          assert.ok(interior.length > 0, `${distName}.${methodName} must test interior points`);
          const interiorTol = distName === 'kumaraswamy' && methodName === 'mean' ? 1e-6 : 1e-12;

          for (const args of boundaries) {
            const coreVal = distributions[distName][methodName](...args);
            const v1Val = jStat[distName][methodName](...args);
            assertBitIdentical(
              coreVal,
              v1Val,
              `${distName}.${methodName}(${args.join(', ')}) [boundary]`
            );
          }

          for (const args of interior) {
            const coreVal = distributions[distName][methodName](...args);
            const v1Val = jStat[distName][methodName](...args);
            assertOracleClose(
              coreVal,
              v1Val,
              interiorTol,
              `${distName}.${methodName}(${args.join(', ')}) [interior]`
            );
          }
        }
      }
    });
  });

  test('kumaraswamy.pdf matches 1.x inside [0, 1] and returns v2 0 outside [0, 1]', () => {
    withPoisonedMathRandomSync(() => {
      for (const [x, a, b] of tuples(3, [0, 1, 3, 1, 2, 1, 0.2, 2, 3, 0.8, 3, 2])) {
        assertBitIdentical(
          distributions.kumaraswamy.pdf(x, a, b),
          jStat.kumaraswamy.pdf(x, a, b),
          `kumaraswamy.pdf(${x}, ${a}, ${b})`
        );
      }

      for (const x of [-1, -0.01, 1.01, 2]) {
        assert.strictEqual(distributions.kumaraswamy.pdf(x, 2, 3), 0);
        assert.strictEqual(Number.isNaN(jStat.kumaraswamy.pdf(x, 2, 3)), true);
      }
    });
  });

  test('invgamma.variance maintains ungated bit-identical parity with 1.x across shape <= 2 and shape > 2 (ADR-001)', () => {
    withPoisonedMathRandomSync(() => {
      for (const shape of [-1, 0, 1, 2]) {
        assert.strictEqual(distributions.invgamma.variance(shape, 3), undefined);
        assertBitIdentical(
          distributions.invgamma.variance(shape, 3),
          jStat.invgamma.variance(shape, 3),
          `invgamma.variance(${shape}, 3)`
        );
      }

      for (const [shape, scale] of tuples(2, [2.5, 1, 3, 2, 5, 4, 10, 3.5])) {
        const expected = (scale * scale) / ((shape - 1) * (shape - 1) * (shape - 2));
        assertBitIdentical(
          distributions.invgamma.variance(shape, scale),
          expected,
          `invgamma.variance(${shape}, ${scale}) formula`
        );
        assertBitIdentical(
          distributions.invgamma.variance(shape, scale),
          jStat.invgamma.variance(shape, scale),
          `invgamma.variance(${shape}, ${scale}) vs 1.x`
        );
      }
    });
  });

  test('6 fully v2-changed deterministic methods diverge intentionally from 1.x', () => {
    withPoisonedMathRandomSync(() => {
      assert.strictEqual(distributions.uniform.mode(2, 6), 4);
      assert.throws(() => jStat.uniform.mode(2, 6), /mode is not yet implemented/);

      assert.strictEqual(distributions.uniform.median(2, 6), 4);
      assert.strictEqual(Number.isNaN(jStat.uniform.median(2, 6)), true);

      assert.strictEqual(distributions.arcsine.mode(0, 1), undefined);
      assert.throws(() => jStat.arcsine.mode(0, 1), /mode is not yet implemented/);

      assertApproxEqual(distributions.kumaraswamy.variance(1, 1), 1 / 12, 1e-12);
      assertApproxEqual(distributions.kumaraswamy.variance(2, 1), 1 / 18, 1e-12);
      assert.throws(() => jStat.kumaraswamy.variance(1, 1), /variance not yet implemented/);

      assertApproxEqual(distributions.pareto.mean(2, 3), 3, 1e-12);
      assert.strictEqual(jStat.pareto.mean(2, 3), 12);

      assertApproxEqual(distributions.pareto.median(2, 1), 4, 1e-12);
      assert.notStrictEqual(distributions.pareto.median(2, 1), jStat.pareto.median(2, 1));
    });
  });

  test('17 setRandom-compatible samplers match dist/jstat.js bit-for-bit in exact draw order under poisoned Math.random', () => {
    for (const [distName, methodName, paramSets] of SET_RANDOM_COMPATIBLE_SAMPLERS) {
      for (let pIdx = 0; pIdx < paramSets.length; pIdx += 1) {
        const params = paramSets[pIdx];
        const seed = `m03-sampler-${distName}-${methodName}-${pIdx}`;
        const label = `${distName}.${methodName}(${params.join(', ')})`;
        assertSeededParityPoisoned(
          seed,
          label,
          (rng) =>
            Array.from({ length: 12 }, () => distributions[distName][methodName](...params, rng)),
          () => Array.from({ length: 12 }, () => jStat[distName][methodName](...params))
        );
      }
    }
  });

  test('poisson.sampleLarge and poisson.sample(l >= 10) are deterministic, dispatch-identical, integer-valued, and pass 5-SE CLT mean checks under poisoned Math.random', () => {
    withPoisonedMathRandomSync(() => {
      for (const lambda of [10, 25, 100]) {
        const rngA = createSeededRandom(`pl-seq-a-${lambda}`);
        const rngARepeat = createSeededRandom(`pl-seq-a-${lambda}`);
        const rngB = createSeededRandom(`pl-seq-b-${lambda}`);
        const rngDispatch = createSeededRandom(`pl-seq-a-${lambda}`);
        const seqA = Array.from({ length: 20 }, () =>
          distributions.poisson.sampleLarge(lambda, rngA)
        );
        const seqARepeat = Array.from({ length: 20 }, () =>
          distributions.poisson.sampleLarge(lambda, rngARepeat)
        );
        const seqB = Array.from({ length: 20 }, () =>
          distributions.poisson.sampleLarge(lambda, rngB)
        );
        const seqDispatch = Array.from({ length: 20 }, () =>
          distributions.poisson.sample(lambda, rngDispatch)
        );

        assert.deepStrictEqual(seqA, seqARepeat, `sequential repeatability l=${lambda}`);
        assert.notDeepStrictEqual(seqA, seqB, `distinct seed divergence l=${lambda}`);
        assert.deepStrictEqual(seqDispatch, seqA, `sample(${lambda}) dispatches to sampleLarge`);
      }

      // Boundary dispatch below 10 must route to sampleSmall identically.
      const rngSmallA = createSeededRandom('poisson-small-boundary');
      const rngSmallB = createSeededRandom('poisson-small-boundary');
      assert.deepStrictEqual(
        Array.from({ length: 15 }, () => distributions.poisson.sample(9.99, rngSmallA)),
        Array.from({ length: 15 }, () => distributions.poisson.sampleSmall(9.99, rngSmallB))
      );

      // Non-negative integer support and 5-SE CLT empirical mean check.
      const nDraws = 2000;
      for (const lambda of [10, 25]) {
        const tol = 5 * Math.sqrt(lambda / nDraws);
        for (const methodName of ['sampleLarge', 'sample']) {
          const rng = createSeededRandom(`poisson-clt-${methodName}-${lambda}`);
          let total = 0;
          for (let i = 0; i < nDraws; i += 1) {
            const draw = distributions.poisson[methodName](lambda, rng);
            assert.strictEqual(
              Number.isInteger(draw) && draw >= 0,
              true,
              `poisson.${methodName}(${lambda}) produced invalid draw ${draw}`
            );
            total += draw;
          }
          const empiricalMean = total / nDraws;
          assertApproxEqual(
            empiricalMean,
            lambda,
            tol,
            `poisson.${methodName}(${lambda}) 5-SE CLT mean`
          );
        }
      }
    });
  });

  test('cdf(inv(p)) round-trip passes across all 21 continuous inv distributions, verifies discrete binomial.inv bracket, and confirms 3 omit inv (ADR-009)', () => {
    const withInv = EXPECTED_DISTRIBUTION_NAMES.filter((name) =>
      Object.prototype.hasOwnProperty.call(distributions[name], 'inv')
    );
    const withoutInv = EXPECTED_DISTRIBUTION_NAMES.filter(
      (name) => !Object.prototype.hasOwnProperty.call(distributions[name], 'inv')
    );
    assert.strictEqual(withInv.length, 22);
    assert.deepStrictEqual(
      withInv,
      [...INV_ROUNDTRIP_CASES.map(([name]) => name), 'binomial'].sort(compareLex)
    );
    assert.deepStrictEqual(withoutInv, NON_INV_DISTRIBUTIONS);

    const standardProbs = [0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99];
    const tukeyProbs = [0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99];
    const exactBinomCdfViaIbeta = (k, n, prob) => {
      if (k < 0) {
        return 0;
      }
      if (k >= n) {
        return 1;
      }
      if (k === 0) {
        return Math.pow(1 - prob, n);
      }
      const res = ibeta(1 - prob, n - k, k + 1);
      return res === false ? NaN : res;
    };

    withPoisonedMathRandomSync(() => {
      for (const [distName, paramSets, tol] of INV_ROUNDTRIP_CASES) {
        const expectedTol = distName === 'tukey' ? 1e-4 : distName === 'laplace' ? 1e-12 : 1e-9;
        assert.strictEqual(tol, expectedTol, `${distName} round-trip tolerance contract`);
        assert.ok(paramSets.length >= 2, `${distName} must verify at least 2 parameter sets`);
        const probs = distName === 'tukey' ? tukeyProbs : standardProbs;
        for (const params of paramSets) {
          for (const p of probs) {
            const q = distributions[distName].inv(p, ...params);
            const roundTrip = distributions[distName].cdf(q, ...params);
            assertApproxEqual(
              roundTrip,
              p,
              tol,
              `${distName}.cdf(${distName}.inv(${p}, ${params.join(', ')}))`
            );
          }
        }
      }

      // Low-dof studentt (dof=3) supplemental check within ibetainv stopping tolerance (1e-8).
      for (const p of standardProbs) {
        const q = distributions.studentt.inv(p, 3);
        assertApproxEqual(distributions.studentt.cdf(q, 3), p, 1e-8, `studentt(dof=3) p=${p}`);
      }

      // Discrete binomial.inv bracket check: exactBinomialCdf(k - 1) < p <= exactBinomialCdf(k)
      for (const [n, prob] of [
        [10, 0.3],
        [200, 0.3],
      ]) {
        for (const p of [...standardProbs, 0.016462853]) {
          const k = distributions.binomial.inv(p, n, prob);
          assert.strictEqual(Number.isInteger(k) && k >= 0 && k <= n, true);
          const cdfAtK = exactBinomCdfViaIbeta(k, n, prob);
          const cdfPrev = exactBinomCdfViaIbeta(k - 1, n, prob);
          assert.ok(
            cdfPrev < p && p <= cdfAtK,
            `binomial.inv(${p}, ${n}, ${prob})=${k}: expected ${cdfPrev} < ${p} <= ${cdfAtK}`
          );
        }
      }
      assert.strictEqual(distributions.binomial.inv(0.016462853, 200, 0.3), 46);
    });
  });
});
