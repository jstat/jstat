'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { assertApproxEqual, assertRelativeEqual, v1Test, v2Test } = require('../helpers.js');
const {
  EXPECTED_STATIC_KEYS,
  EXPECTED_PROTOTYPE_KEYS_V1,
  EXPECTED_PROTOTYPE_KEYS_V2,
  EXPECTED_STATIC_TYPE_OVERRIDES,
  EXPECTED_PROTOTYPE_TYPE_OVERRIDES,
} = require('../compat/api-surface-data.js');
const {
  compareLex,
  assertExactKeys,
  assertExactSurface,
  resolveTargetBundlePath,
  cloneVmArray,
} = require('../compat/surface-assert.js');

const mainBundlePath = resolveTargetBundlePath();
const minBundlePath = path.resolve(__dirname, '..', '..', 'dist', 'jstat.min.js');
const bundleSource = fs.readFileSync(mainBundlePath, 'utf8');

function assertM08BundleSmoke(bundle, label) {
  assertRelativeEqual(
    bundle.uppRegGamma(2, 161.1336015828745 / 2),
    8.352114133839945e-34,
    1e-13,
    `${label}: uppRegGamma`
  );
  assertRelativeEqual(
    bundle.chisquare.sf(161.1336015828745, 4),
    8.352114133839941e-34,
    1e-13,
    `${label}: chisquare.sf`
  );
  assertRelativeEqual(
    bundle.chisquare(4).sf(161.1336015828745),
    8.352114133839941e-34,
    1e-13,
    `${label}: chisquare().sf`
  );
  assertApproxEqual(
    bundle.normal.logpdf(100, 0, 1),
    -5000.918938533205,
    1e-10,
    `${label}: normal.logpdf`
  );
  assertApproxEqual(
    bundle.normal(0, 1).logpdf(100),
    -5000.918938533205,
    1e-10,
    `${label}: normal().logpdf`
  );
  assert.equal(bundle.binomial.inv(0.016462853, 200, 0.3), 46, `${label}: binomial.inv`);
  assert.equal(bundle.binomial(200, 0.3).inv(0.016462853), 46, `${label}: binomial().inv`);
  assertRelativeEqual(
    bundle.noncentralt.inv(0.5, 10, 2),
    2.05369115111849,
    1e-10,
    `${label}: noncentralt.inv`
  );
  assertRelativeEqual(
    bundle.noncentralt(10, 2).inv(0.5),
    2.05369115111849,
    1e-10,
    `${label}: noncentralt().inv`
  );
  assert.throws(
    () => bundle.tukey(3, 10).logpdf(2),
    (err) => err && err.name === 'TypeError',
    `${label}: tukey().logpdf throws TypeError`
  );
}

function assertM09BundleSmoke(bundle, label) {
  const welchA = [0, 5, 29, 3, 4];
  const welchB = [9, 4, 5, 6, 4, 2, 3, 1, 2, 4];
  assertApproxEqual(
    bundle.welchDof(welchA, welchB),
    4.154605213705262,
    1e-12,
    `${label}: welchDof(arrays)`
  );
  assertApproxEqual(
    bundle.welchDof(
      bundle.stdev(welchA, true),
      welchA.length,
      bundle.stdev(welchB, true),
      welchB.length
    ),
    4.154605213705262,
    1e-12,
    `${label}: welchDof(summary)`
  );
  assertApproxEqual(
    bundle.welchttest(welchA, welchB),
    0.47224236678397613,
    1e-12,
    `${label}: welchttest`
  );
  assertApproxEqual(
    bundle.welchttest(welchA, welchB, 1),
    0.23612118339198807,
    1e-12,
    `${label}: welchttest one-sided`
  );
  assertApproxEqual(
    bundle.ttest2(welchA, welchB),
    0.47224236678397613,
    1e-12,
    `${label}: ttest2 default`
  );
  assertApproxEqual(
    bundle.ttest2(welchA, welchB, 2, true),
    0.28048607510982404,
    1e-12,
    `${label}: ttest2 pooled`
  );
  assertRelativeEqual(
    bundle.skewnormal.cdf(1, 0, 1, 4),
    0.68269031010612,
    1e-12,
    `${label}: skewnormal.cdf`
  );
  assertRelativeEqual(
    bundle.skewnormal.cdf(0, 0, 1, 1e16),
    3.183098861837907e-17,
    1e-12,
    `${label}: skewnormal.cdf FA-45fc234ae6a9`
  );
  assertRelativeEqual(
    bundle.skewnormal.sf(0, 0, 1, -1e16),
    3.183098861837907e-17,
    1e-12,
    `${label}: skewnormal.sf FA-45fc234ae6a9`
  );
  assertRelativeEqual(
    bundle.skewnormal(2, 3, -2.5).inv(0.75),
    1.21605301670095,
    1e-12,
    `${label}: skewnormal().inv`
  );
  assertRelativeEqual(
    bundle([1]).skewnormal(0, 1, 4).pdf().toArray()[0],
    0.483926122011621,
    1e-12,
    `${label}: bound skewnormal().pdf`
  );
  assertRelativeEqual(
    bundle.noncentralF.cdf(2, 5, 10, 4),
    0.576412027886179,
    1e-11,
    `${label}: noncentralF.cdf`
  );
  assertRelativeEqual(
    bundle.noncentralF.sf(1e308, 4, 2, 4),
    2e-308,
    1e-11,
    `${label}: noncentralF.sf FA-f000ddb10f3e`
  );
  assertRelativeEqual(
    bundle.noncentralF(3, 20, 12).inv(0.95),
    12.1132375364087,
    1e-11,
    `${label}: noncentralF().inv`
  );
  assertRelativeEqual(
    bundle([2]).noncentralF(5, 10, 4).pdf().toArray()[0],
    0.263462910821591,
    1e-11,
    `${label}: bound noncentralF().pdf`
  );
  assert.throws(
    () => bundle.noncentralF(5, 10, 4).median(),
    (err) => err && err.name === 'TypeError',
    `${label}: noncentralF().median throws TypeError`
  );
  assert.throws(
    () => bundle.noncentralF(5, 10, 4).mode(),
    (err) => err && err.name === 'TypeError',
    `${label}: noncentralF().mode throws TypeError`
  );
  const optMin = bundle.optimize((x) => (x - 1 / 3) ** 2, 0, 1);
  assert.equal(optMin.converged, true, `${label}: optimize min converged`);
  assertApproxEqual(optMin.minimum, 1 / 3, 1e-8, `${label}: optimize min`);
  const optMax = bundle.optimize((x) => bundle.normal.pdf(x, 2.5, 1.2), -5, 10, {
    maximum: true,
  });
  assert.equal(optMax.converged, true, `${label}: optimize max converged`);
  assertApproxEqual(optMax.maximum, 2.5, 1e-7, `${label}: optimize max`);
  assert.throws(
    () => bundle.optimize((x) => x * x, 5, 2),
    (err) => err && err.name === 'RangeError',
    `${label}: optimize invalid bounds throws RangeError`
  );
}

describe('jStat UMD AMD loading', () => {
  test('registers factory via define with amd set and returns working jStat', () => {
    const calls = [];
    function define(...args) {
      calls.push(args);
    }
    define.amd = true;

    const amdContext = vm.createContext({ define });
    vm.runInContext(bundleSource, amdContext, { filename: mainBundlePath });

    assert.equal(calls.length, 1);
    const factory = calls[0][calls[0].length - 1];
    assert.equal(typeof factory, 'function');
    assert.equal(amdContext.jStat, undefined);

    const amdJStat = factory();
    assert.equal(typeof amdJStat, 'function');
    assert.equal(amdJStat.jStat, amdJStat);
    assert.equal(amdJStat.fn, amdJStat.prototype);
    assert.equal(amdJStat.mean([2, 4, 6]), 4);
    assert.equal(amdJStat.normal.cdf(0, 0, 1), 0.5);
    assert.deepEqual(cloneVmArray(amdJStat.arange(4)), [0, 1, 2, 3]);
    assert.deepEqual(cloneVmArray(amdJStat.zeros(2, 2)), [
      [0, 0],
      [0, 0],
    ]);
    assert.deepEqual(
      cloneVmArray(
        amdJStat([
          [1, 2],
          [3, 4],
        ])
          .transpose()
          .toArray()
      ),
      [
        [1, 3],
        [2, 4],
      ]
    );
    assert.equal(new amdJStat([1, 2, 3]).sum(), 6);
    assertM08BundleSmoke(amdJStat, 'AMD');
    assertM09BundleSmoke(amdJStat, 'AMD');
    assert.equal(global.jStat, undefined);
  });
});

describe('jStat UMD browser global loading', () => {
  test('attaches working jStat to global object when exports and define are absent', () => {
    const browserContext = vm.createContext({});
    vm.runInContext(bundleSource, browserContext, { filename: mainBundlePath });

    const browserJStat = browserContext.jStat;
    assert.equal(typeof browserJStat, 'function');
    assert.equal(browserJStat.jStat, browserJStat);
    assert.equal(browserJStat.fn, browserJStat.prototype);
    assert.equal(browserJStat.sum([1, 2, 3, 4]), 10);
    assert.equal(browserJStat.beta.pdf(0.5, 2, 2), 1.5);
    assert.deepEqual(cloneVmArray(browserJStat.arange(3)), [0, 1, 2]);
    assert.deepEqual(
      cloneVmArray(
        browserJStat([
          [1, 2],
          [3, 4],
        ])
          .transpose()
          .toArray()
      ),
      [
        [1, 3],
        [2, 4],
      ]
    );
    assert.equal(new browserJStat([3, 6, 9]).mean(), 6);
    assertM08BundleSmoke(browserJStat, 'browser');
    assertM09BundleSmoke(browserJStat, 'browser');
    assert.equal(global.jStat, undefined);
  });
});

describe('dist/jstat.min.js loading and surface parity', () => {
  const mainJStat = require(mainBundlePath);
  const minJStat = require(minBundlePath);

  test('loads via require and { jStat } destructuring with working methods', () => {
    const { jStat: minDestructured } = require(minBundlePath);

    assert.equal(typeof minJStat, 'function');
    assert.equal(minDestructured, minJStat);
    assert.equal(minJStat.jStat, minJStat);
    assert.equal(minJStat.fn, minJStat.prototype);
    assert.equal(minJStat.mean([1, 2, 3, 4]), 2.5);
    assert.equal(minJStat([1, 2, 3]).sum(), 6);
    assert.deepEqual(
      new minJStat([
        [1, 2],
        [3, 4],
      ])
        .transpose()
        .toArray(),
      [
        [1, 3],
        [2, 4],
      ]
    );
    assert.equal(minJStat.normal.cdf(0, 0, 1), 0.5);
    assertM08BundleSmoke(minJStat, 'min');
    assertM09BundleSmoke(minJStat, 'min');
  });

  test('exposes exact static surface and matches main bundle static keys', () => {
    assertExactSurface(
      minJStat,
      EXPECTED_STATIC_KEYS,
      'dist/jstat.min.js (jStat)',
      EXPECTED_STATIC_TYPE_OVERRIDES
    );
    assertExactKeys(
      minJStat,
      Object.keys(mainJStat).sort(compareLex),
      'dist/jstat.min.js vs main bundle (static)'
    );
  });

  v1Test('exposes exact 103 prototype keys and types on 1.x', () => {
    assertExactSurface(
      minJStat.prototype,
      EXPECTED_PROTOTYPE_KEYS_V1,
      'dist/jstat.min.js (jStat.prototype)',
      EXPECTED_PROTOTYPE_TYPE_OVERRIDES
    );
    assert.equal(minJStat.prototype.length, 0);
  });

  v2Test({
    id: 'UMD-MIN-PROTO-ANOVAFTEST',
    title: 'dist/jstat.min.js exposes exact 106 prototype keys (including anovaftest, noncentralF, and skewnormal) and types on v2',
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run() {
      assertExactSurface(
        minJStat.prototype,
        EXPECTED_PROTOTYPE_KEYS_V2,
        'dist/jstat.min.js (jStat.prototype)',
        EXPECTED_PROTOTYPE_TYPE_OVERRIDES
      );
      assert.equal(minJStat.prototype.length, 0);
    },
  });

  test('matches main bundle prototype keys', () => {
    assertExactKeys(
      minJStat.prototype,
      Object.keys(mainJStat.prototype).sort(compareLex),
      'dist/jstat.min.js vs main bundle (prototype)'
    );
  });
});
