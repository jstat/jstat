'use strict';

const { describe, test } = require('node:test');
const { jStat, assertApproxEqual } = require('../../helpers.js');

describe('jStat.lagrange', () => {
  test('reproduces all nodes and a polynomial of degree n - 1', () => {
    const nodes = [-1, 0, 2, 3];
    const poly3 = (x) => 2 * x ** 3 - 3 * x * x + x - 5;
    const values = nodes.map(poly3);

    for (let i = 0; i < nodes.length; i += 1) {
      assertApproxEqual(
        jStat.lagrange(nodes, values, nodes[i]),
        values[i],
        1e-12,
        `node x = ${nodes[i]}`
      );
    }

    for (const x of [-0.5, 0.5, 1.5, 2.5]) {
      assertApproxEqual(
        jStat.lagrange(nodes, values, x),
        poly3(x),
        1e-11,
        `polynomial evaluation at x = ${x}`
      );
    }
  });
});

describe('jStat.hermite', () => {
  test('reproduces nodes, prescribed derivatives, and a polynomial of degree 2n - 1', () => {
    const nodes = [-1, 0, 2];
    const poly5 = (x) => x ** 5 - 2 * x ** 4 + 3 * x ** 3 - x * x + 4 * x - 7;
    const dPoly5 = (x) => 5 * x ** 4 - 8 * x ** 3 + 9 * x * x - 2 * x + 4;
    const values = nodes.map(poly5);
    const derivs = nodes.map(dPoly5);

    for (let i = 0; i < nodes.length; i += 1) {
      assertApproxEqual(
        jStat.hermite(nodes, values, derivs, nodes[i]),
        values[i],
        1e-12,
        `node x = ${nodes[i]}`
      );

      const eps = 1e-6;
      const numDeriv =
        (jStat.hermite(nodes, values, derivs, nodes[i] + eps) -
          jStat.hermite(nodes, values, derivs, nodes[i] - eps)) /
        (2 * eps);
      assertApproxEqual(numDeriv, derivs[i], 1e-7, `derivative at node x = ${nodes[i]}`);
    }

    for (const x of [-0.5, 0.5, 1.5]) {
      assertApproxEqual(
        jStat.hermite(nodes, values, derivs, x),
        poly5(x),
        1e-11,
        `polynomial evaluation at x = ${x}`
      );
    }
  });
});
