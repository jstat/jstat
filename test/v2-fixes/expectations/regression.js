'use strict';

const assert = require('node:assert/strict');
const { assertApproxDeepEqual } = require('../../helpers.js');
const { requireFunction } = require('../utils.js');

module.exports = [
  {
    id: 'V2-REG-REGRESST-PVALUES',
    title: 'regresst two-sided coefficient p-values match models.ols on the same design',
    area: 'regression',
    milestone: 'M05',
    requiresFacade: true,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.regresst, 'api.regresst');
      requireFunction(api.builddxmatrix, 'api.builddxmatrix');
      requireFunction(api.buildymatrix, 'api.buildymatrix');
      requireFunction(api.models && api.models.ols, 'api.models.ols');

      const x = [1, 2, 3, 4, 5, 6];
      const y = [3.1, 4.9, 7.2, 8.8, 11.1, 13.2];
      const exog = x.map((value) => [1, value]);
      const jMatX = api.builddxmatrix(x.map((value) => [value]));
      const jMatY = api.buildymatrix(y.slice());

      const reg = api.regresst(jMatX, jMatY, 2);
      const ols = api.models.ols(y.slice(), exog);

      assert.equal(Array.isArray(reg.stats), true);
      assert.equal(reg.stats.length, ols.t.p.length);
      const regPValues = reg.stats.map((row) => row[3]);
      assertApproxDeepEqual(regPValues, ols.t.p, 1e-10, 'regresst two-sided coefficient p-values');
    },
  },
];
