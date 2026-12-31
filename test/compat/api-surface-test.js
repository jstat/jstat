'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, v1Test, v2Test } = require('../helpers.js');
const {
  EXPECTED_STATIC_COUNT,
  EXPECTED_PROTOTYPE_COUNT_V1,
  EXPECTED_PROTOTYPE_COUNT_V2,
  EXPECTED_DISTRIBUTION_COUNT,
  EXPECTED_DISTRIBUTION_PROTO_METHOD_COUNT,
  EXPECTED_STATIC_TYPE_OVERRIDES,
  EXPECTED_PROTOTYPE_TYPE_OVERRIDES,
  EXPECTED_STATIC_KEYS,
  EXPECTED_PROTOTYPE_KEYS_V1,
  EXPECTED_PROTOTYPE_KEYS_V2,
  EXPECTED_UTILS_KEYS,
  EXPECTED_MODELS_KEYS,
  EXPECTED_DISTRIBUTION_NAMES,
  EXPECTED_DISTRIBUTION_PROTO_METHODS,
  EXPECTED_DISTRIBUTION_STATIC_METHODS,
} = require('./api-surface-data.js');
const {
  compareLex,
  assertSortedUniqueLiteralList,
  assertExactKeys,
  assertExactSurface,
} = require('./surface-assert.js');

describe('literal API surface data integrity', () => {
  test('all literal expected key lists are sorted, unique, exact-length, and frozen', () => {
    assertSortedUniqueLiteralList(EXPECTED_STATIC_KEYS, EXPECTED_STATIC_COUNT, 'EXPECTED_STATIC_KEYS');
    assertSortedUniqueLiteralList(
      EXPECTED_PROTOTYPE_KEYS_V1,
      EXPECTED_PROTOTYPE_COUNT_V1,
      'EXPECTED_PROTOTYPE_KEYS_V1'
    );
    assertSortedUniqueLiteralList(
      EXPECTED_PROTOTYPE_KEYS_V2,
      EXPECTED_PROTOTYPE_COUNT_V2,
      'EXPECTED_PROTOTYPE_KEYS_V2'
    );
    assertSortedUniqueLiteralList(EXPECTED_UTILS_KEYS, 5, 'EXPECTED_UTILS_KEYS');
    assertSortedUniqueLiteralList(EXPECTED_MODELS_KEYS, 1, 'EXPECTED_MODELS_KEYS');
    assertSortedUniqueLiteralList(
      EXPECTED_DISTRIBUTION_NAMES,
      EXPECTED_DISTRIBUTION_COUNT,
      'EXPECTED_DISTRIBUTION_NAMES'
    );
    assertSortedUniqueLiteralList(
      EXPECTED_DISTRIBUTION_PROTO_METHODS,
      EXPECTED_DISTRIBUTION_PROTO_METHOD_COUNT,
      'EXPECTED_DISTRIBUTION_PROTO_METHODS'
    );

    const staticSet = new Set(EXPECTED_STATIC_KEYS);
    for (const key of Object.keys(EXPECTED_STATIC_TYPE_OVERRIDES)) {
      assert.ok(staticSet.has(key), `unexpected static type override key: ${key}`);
    }

    const protoV1Set = new Set(EXPECTED_PROTOTYPE_KEYS_V1);
    const protoV2Set = new Set(EXPECTED_PROTOTYPE_KEYS_V2);
    for (const key of Object.keys(EXPECTED_PROTOTYPE_TYPE_OVERRIDES)) {
      assert.ok(protoV1Set.has(key), `unexpected prototype type override key: ${key}`);
    }

    assert.deepEqual(
      Object.keys(EXPECTED_DISTRIBUTION_STATIC_METHODS).sort(compareLex),
      EXPECTED_DISTRIBUTION_NAMES
    );
    for (const name of EXPECTED_DISTRIBUTION_NAMES) {
      assert.ok(staticSet.has(name), `distribution missing from static list: ${name}`);
      assert.ok(protoV2Set.has(name), `distribution missing from prototype list: ${name}`);
      const methods = EXPECTED_DISTRIBUTION_STATIC_METHODS[name];
      assertSortedUniqueLiteralList(
        methods,
        methods.length,
        `EXPECTED_DISTRIBUTION_STATIC_METHODS.${name}`
      );
      assert.equal(Object.isFrozen(methods), true);
    }

    assert.equal(Object.isFrozen(EXPECTED_STATIC_KEYS), true);
    assert.equal(Object.isFrozen(EXPECTED_PROTOTYPE_KEYS_V1), true);
    assert.equal(Object.isFrozen(EXPECTED_PROTOTYPE_KEYS_V2), true);
    assert.equal(Object.isFrozen(EXPECTED_STATIC_TYPE_OVERRIDES), true);
    assert.equal(Object.isFrozen(EXPECTED_PROTOTYPE_TYPE_OVERRIDES), true);
    assert.equal(Object.isFrozen(EXPECTED_UTILS_KEYS), true);
    assert.equal(Object.isFrozen(EXPECTED_MODELS_KEYS), true);
    assert.equal(Object.isFrozen(EXPECTED_DISTRIBUTION_NAMES), true);
    assert.equal(Object.isFrozen(EXPECTED_DISTRIBUTION_PROTO_METHODS), true);
    assert.equal(Object.isFrozen(EXPECTED_DISTRIBUTION_STATIC_METHODS), true);
  });

  test('assertSortedUniqueLiteralList rejects duplicate, out-of-order, and malformed lists', () => {
    assert.throws(
      () => assertSortedUniqueLiteralList(['a', 'a'], 2, 'DUP_LIST'),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /DUP_LIST/);
        assert.match(err.message, /'a' >= 'a'/);
        return true;
      }
    );

    assert.throws(
      () => assertSortedUniqueLiteralList(['b', 'a'], 2, 'UNSORTED_LIST'),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /UNSORTED_LIST/);
        assert.match(err.message, /'b' >= 'a'/);
        return true;
      }
    );

    assert.throws(
      () => assertSortedUniqueLiteralList('not-an-array', 1, 'NON_ARRAY'),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /NON_ARRAY/);
        return true;
      }
    );

    assert.throws(
      () => assertSortedUniqueLiteralList(['a'], 2, 'WRONG_COUNT'),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /WRONG_COUNT/);
        return true;
      }
    );

    assert.throws(
      () => assertSortedUniqueLiteralList([''], 1, 'EMPTY_ENTRY'),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /EMPTY_ENTRY/);
        return true;
      }
    );

    assert.throws(
      () => assertSortedUniqueLiteralList([42], 1, 'NON_STRING_ENTRY'),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /NON_STRING_ENTRY/);
        return true;
      }
    );
  });
});

describe('jStat core identities and static/prototype surface', () => {
  test('core identities hold and global.jStat is not polluted', () => {
    assert.equal(typeof jStat, 'function');
    assert.equal(jStat.fn, jStat.prototype);
    assert.equal(jStat.jStat, jStat);
    assert.equal(global.jStat, undefined);
  });

  test('jStat exposes exact 188 enumerable own static keys and expected types', () => {
    assertExactSurface(jStat, EXPECTED_STATIC_KEYS, 'jStat', EXPECTED_STATIC_TYPE_OVERRIDES);
  });

  v1Test('jStat.prototype exposes exact 103 enumerable own keys and types on 1.x', () => {
    assertExactSurface(
      jStat.prototype,
      EXPECTED_PROTOTYPE_KEYS_V1,
      'jStat.prototype',
      EXPECTED_PROTOTYPE_TYPE_OVERRIDES
    );
    assert.equal(jStat.prototype.length, 0);
  });

  v2Test({
    id: 'COMPAT-PROTO-ANOVAFTEST',
    title: 'jStat.prototype exposes exact 106 enumerable own keys (including anovaftest, noncentralF, and skewnormal) and types on v2',
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      assertExactSurface(
        api.prototype,
        EXPECTED_PROTOTYPE_KEYS_V2,
        'jStat.prototype',
        EXPECTED_PROTOTYPE_TYPE_OVERRIDES
      );
      assert.equal(api.prototype.length, 0);
    },
  });

  test('jStat.utils and jStat.models expose exact keys and function types', () => {
    assertExactSurface(jStat.utils, EXPECTED_UTILS_KEYS, 'jStat.utils');
    assertExactSurface(jStat.models, EXPECTED_MODELS_KEYS, 'jStat.models');
  });
});

describe('jStat distributions surface (25 distributions)', () => {
  for (const name of EXPECTED_DISTRIBUTION_NAMES) {
    test(`jStat.${name} exposes exact static and 10 prototype methods`, () => {
      assert.equal(typeof jStat[name], 'function', `jStat.${name} must be a function`);
      assert.equal(
        typeof jStat.prototype[name],
        'function',
        `jStat.prototype.${name} must be a function`
      );
      assertExactSurface(
        jStat[name],
        EXPECTED_DISTRIBUTION_STATIC_METHODS[name],
        `jStat.${name}`
      );
      assertExactSurface(
        jStat[name].prototype,
        EXPECTED_DISTRIBUTION_PROTO_METHODS,
        `jStat.${name}.prototype`
      );
    });
  }
});

describe('key-naming failure contract on synthetic clones', () => {
  test('adding, removing, or renaming a static key fails with that key name', () => {
    const withExtra = { ...jStat, extraPublicFn() {} };
    assert.throws(
      () => assertExactSurface(withExtra, EXPECTED_STATIC_KEYS, 'jStat', EXPECTED_STATIC_TYPE_OVERRIDES),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /unexpected=\[extraPublicFn\]/);
        return true;
      }
    );

    const withRemoved = { ...jStat };
    delete withRemoved.mean;
    assert.throws(
      () => assertExactSurface(withRemoved, EXPECTED_STATIC_KEYS, 'jStat', EXPECTED_STATIC_TYPE_OVERRIDES),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /missing=\[mean\]/);
        return true;
      }
    );

    const withRenamed = { ...jStat };
    delete withRenamed.zscore;
    withRenamed.zScoreRenamed = () => {};
    assert.throws(
      () => assertExactSurface(withRenamed, EXPECTED_STATIC_KEYS, 'jStat', EXPECTED_STATIC_TYPE_OVERRIDES),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /missing=\[zscore\]/);
        assert.match(err.message, /unexpected=\[zScoreRenamed\]/);
        return true;
      }
    );
  });

  test('adding, removing, or renaming a prototype key fails with that key name', () => {
    const baseKeys = Object.keys(jStat.prototype).sort(compareLex);

    const withExtra = { ...jStat.prototype, extraProtoFn() {} };
    assert.throws(
      () => assertExactSurface(withExtra, baseKeys, 'jStat.prototype', EXPECTED_PROTOTYPE_TYPE_OVERRIDES),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /unexpected=\[extraProtoFn\]/);
        return true;
      }
    );

    const withRemoved = { ...jStat.prototype };
    delete withRemoved.toArray;
    assert.throws(
      () => assertExactSurface(withRemoved, baseKeys, 'jStat.prototype', EXPECTED_PROTOTYPE_TYPE_OVERRIDES),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /missing=\[toArray\]/);
        return true;
      }
    );

    const withRenamed = { ...jStat.prototype };
    delete withRenamed.anovaftes;
    withRenamed.anovaftesRenamed = () => {};
    assert.throws(
      () => assertExactSurface(withRenamed, baseKeys, 'jStat.prototype', EXPECTED_PROTOTYPE_TYPE_OVERRIDES),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /missing=\[anovaftes\]/);
        assert.match(err.message, /unexpected=\[anovaftesRenamed\]/);
        return true;
      }
    );
  });

  test('mutating sub-namespace or distribution keys fails with that key name', () => {
    const badUtils = { ...jStat.utils, extraUtil() {} };
    assert.throws(
      () => assertExactSurface(badUtils, EXPECTED_UTILS_KEYS, 'jStat.utils'),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /unexpected=\[extraUtil\]/);
        return true;
      }
    );

    const badModels = {};
    assert.throws(
      () => assertExactSurface(badModels, EXPECTED_MODELS_KEYS, 'jStat.models'),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /missing=\[ols\]/);
        return true;
      }
    );

    const badPoisson = { ...jStat.poisson };
    delete badPoisson.sampleLarge;
    assert.throws(
      () => assertExactSurface(badPoisson, EXPECTED_DISTRIBUTION_STATIC_METHODS.poisson, 'jStat.poisson'),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /missing=\[sampleLarge\]/);
        return true;
      }
    );

    const badBinomialProto = { ...jStat.binomial.prototype };
    delete badBinomialProto.inv;
    assert.throws(
      () => assertExactSurface(badBinomialProto, EXPECTED_DISTRIBUTION_PROTO_METHODS, 'jStat.binomial.prototype'),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /missing=\[inv\]/);
        return true;
      }
    );
  });

  test('entry type mismatches fail with exact key path and types', () => {
    const badMean = { ...jStat, mean: 42 };
    assert.throws(
      () => assertExactSurface(badMean, EXPECTED_STATIC_KEYS, 'jStat', EXPECTED_STATIC_TYPE_OVERRIDES),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /jStat\.mean/);
        assert.match(err.message, /'function'/);
        assert.match(err.message, /'number'/);
        return true;
      }
    );

    const badUtilsType = { ...jStat, utils() {} };
    assert.throws(
      () => assertExactSurface(badUtilsType, EXPECTED_STATIC_KEYS, 'jStat', EXPECTED_STATIC_TYPE_OVERRIDES),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /jStat\.utils/);
        assert.match(err.message, /'object'/);
        assert.match(err.message, /'function'/);
        return true;
      }
    );

    const baseKeys = Object.keys(jStat.prototype).sort(compareLex);
    const badLength = { ...jStat.prototype, length: '0' };
    assert.throws(
      () => assertExactSurface(badLength, baseKeys, 'jStat.prototype', EXPECTED_PROTOTYPE_TYPE_OVERRIDES),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /jStat\.prototype\.length/);
        assert.match(err.message, /'number'/);
        assert.match(err.message, /'string'/);
        return true;
      }
    );
  });

  test('assertExactKeys rejects null and primitive targets with label', () => {
    assert.throws(
      () => assertExactKeys(null, [], 'INVALID_NULL_TARGET'),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /INVALID_NULL_TARGET/);
        assert.match(err.message, /null/);
        return true;
      }
    );

    assert.throws(
      () => assertExactKeys(42, [], 'INVALID_NUMBER_TARGET'),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /INVALID_NUMBER_TARGET/);
        assert.match(err.message, /number/);
        return true;
      }
    );
  });
});
