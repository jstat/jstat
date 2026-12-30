'use strict';

const assert = require('node:assert/strict');
const { assertApproxEqual, assertApproxDeepEqual } = require('../../helpers.js');
const {
  LENGTH_OF_UNDEFINED_RE,
  buildTridiagonalMatrix,
  requireFunction,
} = require('../utils.js');

module.exports = [
  {
    id: 'V2-LA-DET-1X1',
    title: 'det([[5]]) returns 5',
    area: 'linearalgebra',
    milestone: 'M04',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.det, 'api.det');
      assert.equal(api.det([[5]]), 5);
    },
  },
  {
    id: 'V2-LA-DET-20X20-TRIDIAGONAL',
    title: 'det of 20x20 tridiagonal(2, -1) matrix returns 21',
    area: 'linearalgebra',
    milestone: 'M04',
    requiresFacade: false,
    on1x: 'skip',
    reason: '1.x det uses O(n!) cofactor expansion and cannot complete on a 20x20 matrix',
    run(api) {
      requireFunction(api && api.det, 'api.det');
      const mat = buildTridiagonalMatrix(20, 2, -1);
      assertApproxEqual(api.det(mat), 21, 1e-7);
    },
  },
  {
    id: 'V2-LA-GAUSS-ELIM-NEG-PIVOT',
    title: 'gauss_elimination handles negative diagonal pivot [[-1, 1], [0, 1]]',
    area: 'linearalgebra',
    milestone: 'M04',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.gauss_elimination, 'api.gauss_elimination');
      const result = api.gauss_elimination(
        [
          [-1, 1],
          [0, 1],
        ],
        [[1], [1]]
      );
      assertApproxDeepEqual(result, [0, 1], 1e-12);
    },
  },
  {
    id: 'V2-LA-SUBTRACT-NAN-OPERAND',
    title: 'subtract([NaN], [1]) preserves NaN instead of coercing to 0',
    area: 'linearalgebra',
    milestone: 'M04',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.subtract, 'api.subtract');
      assertApproxDeepEqual(api.subtract([NaN], [1]), [NaN], 0);
    },
  },
  {
    id: 'V2-LA-SUBTRACT-MISSING-OPERAND',
    title: 'subtract([1, 2, 3], [1]) produces NaN for missing operands',
    area: 'linearalgebra',
    milestone: 'M04',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.subtract, 'api.subtract');
      assertApproxDeepEqual(api.subtract([1, 2, 3], [1]), [0, NaN, NaN], 0);
    },
  },
  {
    id: 'V2-LA-GAUSS-QUAD-X2',
    title: 'gauss_quadrature integrates x^2 on [0, 1] with n = 3 to 1/3',
    area: 'linearalgebra',
    milestone: 'M04',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: /gauss_quadrature not yet implemented/,
    run(api) {
      requireFunction(api && api.gauss_quadrature, 'api.gauss_quadrature');
      const result = api.gauss_quadrature((x) => x * x, 0, 1, 3);
      assertApproxEqual(result, 1 / 3, 1e-12);
    },
  },
  {
    id: 'V2-LA-GAUSS-QUAD-EXP',
    title: 'gauss_quadrature integrates exp(x) on [0, 1] with n = 5 to e - 1',
    area: 'linearalgebra',
    milestone: 'M04',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: /gauss_quadrature not yet implemented/,
    run(api) {
      requireFunction(api && api.gauss_quadrature, 'api.gauss_quadrature');
      const result = api.gauss_quadrature((x) => Math.exp(x), 0, 1, 5);
      assertApproxEqual(result, Math.E - 1, 1e-10);
    },
  },
  {
    id: 'V2-LA-CUBIC-SPLINE-MIDPOINT',
    title: 'cubic_spline([0, 1, 2], [0, 1, 0], 0.5) returns 0.6875 with natural boundaries (ADR-004)',
    area: 'linearalgebra',
    milestone: 'M04',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: LENGTH_OF_UNDEFINED_RE,
    run(api) {
      requireFunction(api && api.cubic_spline, 'api.cubic_spline');
      // Assumes natural cubic spline boundary conditions (c_0 = c_{n-1} = 0),
      // matching the 1.x tridiagonal recurrence that omitted boundary rows.
      assertApproxEqual(api.cubic_spline([0, 1, 2], [0, 1, 0], 0.5), 0.6875, 1e-12);
    },
  },
  {
    id: 'V2-LA-CUBIC-SPLINE-KNOT-0',
    title: 'cubic_spline([0, 1, 2], [0, 1, 0], 0) reproduces left knot 0 (ADR-004)',
    area: 'linearalgebra',
    milestone: 'M04',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: LENGTH_OF_UNDEFINED_RE,
    run(api) {
      requireFunction(api && api.cubic_spline, 'api.cubic_spline');
      assertApproxEqual(api.cubic_spline([0, 1, 2], [0, 1, 0], 0), 0, 1e-12);
    },
  },
  {
    id: 'V2-LA-CUBIC-SPLINE-KNOT-1',
    title: 'cubic_spline([0, 1, 2], [0, 1, 0], 1) reproduces interior knot 1 (ADR-004)',
    area: 'linearalgebra',
    milestone: 'M04',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: LENGTH_OF_UNDEFINED_RE,
    run(api) {
      requireFunction(api && api.cubic_spline, 'api.cubic_spline');
      assertApproxEqual(api.cubic_spline([0, 1, 2], [0, 1, 0], 1), 1, 1e-12);
    },
  },
  {
    id: 'V2-LA-CUBIC-SPLINE-KNOT-2',
    title: 'cubic_spline([0, 1, 2], [0, 1, 0], 2) reproduces right knot 0 (ADR-004)',
    area: 'linearalgebra',
    milestone: 'M04',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: LENGTH_OF_UNDEFINED_RE,
    run(api) {
      requireFunction(api && api.cubic_spline, 'api.cubic_spline');
      assertApproxEqual(api.cubic_spline([0, 1, 2], [0, 1, 0], 2), 0, 1e-12);
    },
  },
  {
    id: 'V2-LA-CUBIC-SPLINE-COLLINEAR',
    title: 'cubic_spline reproduces the line 2x + 1 on collinear data (ADR-004)',
    area: 'linearalgebra',
    milestone: 'M04',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: LENGTH_OF_UNDEFINED_RE,
    run(api) {
      requireFunction(api && api.cubic_spline, 'api.cubic_spline');
      assertApproxEqual(api.cubic_spline([0, 1, 3, 6], [1, 3, 7, 13], 2), 5, 1e-12);
    },
  },
];
