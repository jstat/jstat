'use strict';

const assert = require('node:assert/strict');
const { requireFunction, withApiSeededRandom } = require('../utils.js');

module.exports = [
  {
    id: 'V2-SPEC-RANDG-MATRIX',
    title: 'seeded randg(2, 3, 4) returns a 3x4 matrix of positive finite numbers (ADR-004)',
    area: 'special',
    milestone: 'M02',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: /TypeError:.*mat\.alter is not a function/,
    run(api) {
      requireFunction(api && api.randg, 'api.randg');
      requireFunction(api.setRandom, 'api.setRandom');

      const mat = withApiSeededRandom(api, 'randg-matrix-seed', () => api.randg(2, 3, 4));

      assert.equal(Array.isArray(mat), true);
      assert.equal(mat.length, 3);
      for (let i = 0; i < mat.length; i += 1) {
        const row = mat[i];
        assert.equal(Array.isArray(row), true);
        assert.equal(row.length, 4);
        for (let j = 0; j < row.length; j += 1) {
          const value = row[j];
          assert.equal(typeof value, 'number');
          assert.ok(
            Number.isFinite(value) && value > 0,
            `expected positive finite sample at [${i}][${j}], got ${value}`
          );
        }
      }
    },
  },
];
