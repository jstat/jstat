'use strict';

const assert = require('node:assert/strict');
const { LENGTH_OF_UNDEFINED_RE, requireFunction } = require('../utils.js');

module.exports = [
  {
    id: 'V2-MAT-COLS-EMPTY',
    title: 'cols([]) returns fallback 1 without throwing (matches rows([]))',
    area: 'matrix',
    milestone: 'M02',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: LENGTH_OF_UNDEFINED_RE,
    run(api) {
      requireFunction(api && api.cols, 'api.cols');
      // Follows the existing 1.x rows([]) fallback of 1.
      assert.equal(api.cols([]), 1);
    },
  },
  {
    id: 'V2-MAT-EXTEND-OWN-ONLY',
    title: 'extend copies own properties only and ignores inherited prototype properties',
    area: 'matrix',
    milestone: 'M05',
    requiresFacade: true,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.extend, 'api.extend');
      const proto = { inherited: 'from-proto' };
      const source = Object.create(proto);
      source.own = 'from-own';
      const target = { existing: 1 };

      const result = api.extend(target, source);

      assert.equal(result, target);
      assert.equal(result.existing, 1);
      assert.equal(result.own, 'from-own');
      assert.equal(Object.prototype.hasOwnProperty.call(result, 'inherited'), false);
      assert.equal(result.inherited, undefined);
    },
  },
];
