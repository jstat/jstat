import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';
import { describe, test } from 'node:test';
import {
  QR,
  cholesky,
  det,
  householder,
  lstsq,
  lu,
  triaLowSolve,
  triaUpSolve,
} from '../../src/core/linalg/decomposition.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { assertApproxEqual, assertApproxDeepEqual, createSeededRandom } = require('../helpers.js');

function deepFreeze(value) {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      deepFreeze(value[i]);
    }
    return Object.freeze(value);
  }
  return value;
}

function matMul(a, b) {
  const rows = a.length;
  const inner = a[0].length;
  const cols = b[0].length;
  const out = [];
  for (let i = 0; i < rows; i += 1) {
    const row = [];
    for (let j = 0; j < cols; j += 1) {
      let sum = 0;
      for (let k = 0; k < inner; k += 1) {
        sum += a[i][k] * b[k][j];
      }
      row.push(sum);
    }
    out.push(row);
  }
  return out;
}

function transposeMat(a) {
  const rows = a.length;
  const cols = a[0].length;
  const out = [];
  for (let c = 0; c < cols; c += 1) {
    const row = [];
    for (let r = 0; r < rows; r += 1) {
      row.push(a[r][c]);
    }
    out.push(row);
  }
  return out;
}

function toColumn(vec) {
  return vec.map((v) => [v]);
}

function identityMat(n) {
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (__, c) => (r === c ? 1 : 0))
  );
}

function trace(mat) {
  let sum = 0;
  for (let i = 0; i < mat.length; i += 1) {
    sum += mat[i][i];
  }
  return sum;
}

function sampleStandardNormal(rng) {
  let u1 = rng();
  while (u1 <= 0) {
    u1 = rng();
  }
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function assertUnitLowerTriangular(L, tol) {
  for (let i = 0; i < L.length; i += 1) {
    assertApproxEqual(L[i][i], 1, tol, `L[${i}][${i}]`);
    for (let j = i + 1; j < L[i].length; j += 1) {
      assertApproxEqual(L[i][j], 0, tol, `L[${i}][${j}]`);
    }
  }
}

function assertUpperTriangular(U, tol) {
  for (let i = 0; i < U.length; i += 1) {
    const limit = Math.min(i, U[i].length);
    for (let j = 0; j < limit; j += 1) {
      assertApproxEqual(U[i][j], 0, tol, `U[${i}][${j}]`);
    }
  }
}

function assertLowerTriangularPositiveDiag(T, tol) {
  for (let i = 0; i < T.length; i += 1) {
    assert.ok(T[i][i] > 0, `expected T[${i}][${i}] > 0, got ${T[i][i]}`);
    for (let j = i + 1; j < T[i].length; j += 1) {
      assertApproxEqual(T[i][j], 0, tol, `T[${i}][${j}]`);
    }
  }
}

function assertSymmetric(mat, tol) {
  const n = mat.length;
  assert.ok(n > 0);
  for (let i = 0; i < n; i += 1) {
    assert.equal(mat[i].length, n);
    for (let j = i + 1; j < n; j += 1) {
      assertApproxEqual(mat[i][j], mat[j][i], tol, `symmetry at [${i}][${j}]`);
    }
  }
}

function assertTridiagonal(mat, tol) {
  const n = mat.length;
  for (let i = 0; i < n; i += 1) {
    assert.equal(mat[i].length, n);
    for (let j = 0; j < n; j += 1) {
      if (Math.abs(i - j) > 1) {
        assertApproxEqual(mat[i][j], 0, tol, `off-tridiagonal [${i}][${j}]`);
      }
    }
  }
}

describe('triaUpSolve', () => {
  test('solves 1x1, 2x2, 3x3, and 4x4 systems in vector and column modes with 1.x parity', () => {
    const cases = [
      { A: [[4]], b: [10], expected: [2.5] },
      {
        A: [
          [2, 5],
          [0, 3],
        ],
        b: [19, 9],
        expected: [2, 3],
      },
      {
        A: [
          [1, 2, 3],
          [0, 4, 5],
          [0, 0, 6],
        ],
        b: [8, 9, 10],
        expected: [8 / 3, 1 / 6, 5 / 3],
      },
      {
        A: [
          [2, 1, -1, 3],
          [0, 3, 2, -1],
          [0, 0, 4, 1],
          [0, 0, 0, 5],
        ],
        b: [13, 8, 16, 20],
        expected: [1, 2, 3, 4],
      },
    ];

    for (const item of cases) {
      const aFrozen = deepFreeze(item.A);
      const bVec = deepFreeze(item.b);
      const bCol = deepFreeze(toColumn(item.b));

      const xVec = triaUpSolve(aFrozen, bVec);
      assertApproxDeepEqual(xVec, item.expected, 1e-10);
      assertApproxDeepEqual(matMul(aFrozen, toColumn(xVec)), bCol, 1e-10);
      assertApproxDeepEqual(xVec, jStat.triaUpSolve(aFrozen, bVec), 1e-10);

      const xCol = triaUpSolve(aFrozen, bCol);
      assertApproxDeepEqual(xCol, toColumn(item.expected), 1e-10);
      assertApproxDeepEqual(matMul(aFrozen, xCol), bCol, 1e-10);
      assertApproxDeepEqual(xCol, jStat.triaUpSolve(aFrozen, bCol), 1e-10);
    }

    assert.deepEqual(triaUpSolve([], []), []);
    assert.deepEqual(triaUpSolve([[]], [1]), []);
    assert.deepEqual(triaUpSolve([[1]], []), []);
  });
});

describe('triaLowSolve', () => {
  test('solves 1x1, 2x2, 3x3, and 4x4 systems in vector and column modes with 1.x parity', () => {
    const cases = [
      { A: [[4]], b: [10], expected: [2.5] },
      {
        A: [
          [3, 0],
          [-2, 4],
        ],
        b: [6, 8],
        expected: [2, 3],
      },
      {
        A: [
          [1, 0, 0],
          [2, 3, 0],
          [4, 5, 6],
        ],
        b: [7, 8, 9],
        expected: [7, -2, -1.5],
      },
      {
        A: [
          [2, 0, 0, 0],
          [1, 3, 0, 0],
          [-1, 2, 4, 0],
          [3, -1, 1, 5],
        ],
        b: [2, 7, 15, 24],
        expected: [1, 2, 3, 4],
      },
    ];

    for (const item of cases) {
      const aFrozen = deepFreeze(item.A);
      const bVec = deepFreeze(item.b);
      const bCol = deepFreeze(toColumn(item.b));

      const xVec = triaLowSolve(aFrozen, bVec);
      assertApproxDeepEqual(xVec, item.expected, 1e-10);
      assertApproxDeepEqual(matMul(aFrozen, toColumn(xVec)), bCol, 1e-10);
      assertApproxDeepEqual(xVec, jStat.triaLowSolve(aFrozen, bVec), 1e-10);

      const xCol = triaLowSolve(aFrozen, bCol);
      assertApproxDeepEqual(xCol, toColumn(item.expected), 1e-10);
      assertApproxDeepEqual(matMul(aFrozen, xCol), bCol, 1e-10);
      assertApproxDeepEqual(xCol, jStat.triaLowSolve(aFrozen, bCol), 1e-10);
    }

    assert.deepEqual(triaLowSolve([], []), []);
    assert.deepEqual(triaLowSolve([[]], [1]), []);
    assert.deepEqual(triaLowSolve([[1]], []), []);
  });
});

describe('lu', () => {
  test('factors rank-deficient, full-rank, 1x1, and empty matrices with L * U = A and 1.x parity', () => {
    const rankDef = deepFreeze([
      [2, 3, 0],
      [0, 1, 0],
      [4, 6, 0],
    ]);
    const [lDef, uDef] = lu(rankDef);
    assertApproxDeepEqual(
      lDef,
      [
        [1, 0, 0],
        [0, 1, 0],
        [2, 0, 1],
      ],
      1e-10
    );
    assertApproxDeepEqual(
      uDef,
      [
        [2, 3, 0],
        [0, 1, 0],
        [0, 0, 0],
      ],
      1e-10
    );
    assert.equal(uDef[2][2], 0);
    assertUnitLowerTriangular(lDef, 1e-10);
    assertUpperTriangular(uDef, 1e-10);
    assertApproxDeepEqual(matMul(lDef, uDef), rankDef, 1e-10);
    assertApproxDeepEqual([lDef, uDef], jStat.lu(rankDef), 1e-10);

    const full3 = deepFreeze([
      [2, -1, -2],
      [-4, 6, 3],
      [-4, -2, 8],
    ]);
    const [l3, u3] = lu(full3);
    assertUnitLowerTriangular(l3, 1e-10);
    assertUpperTriangular(u3, 1e-10);
    assertApproxDeepEqual(matMul(l3, u3), full3, 1e-10);
    assertApproxDeepEqual([l3, u3], jStat.lu(full3), 1e-10);

    const full4 = deepFreeze([
      [4, 1, 2, 1],
      [2, 5, 1, 3],
      [1, 2, 6, 2],
      [3, 1, 2, 7],
    ]);
    const [l4, u4] = lu(full4);
    assertUnitLowerTriangular(l4, 1e-10);
    assertUpperTriangular(u4, 1e-10);
    assertApproxDeepEqual(matMul(l4, u4), full4, 1e-10);
    assertApproxDeepEqual([l4, u4], jStat.lu(full4), 1e-10);

    assert.deepEqual(lu(deepFreeze([[5]])), [[[1]], [[5]]]);
    assert.deepEqual(lu([]), [[], []]);
  });

  test('factors full-row-rank wide rectangular matrices without dropping trailing columns', () => {
    const wide1 = deepFreeze([
      [1, 2, 3],
      [2, 5, 6],
    ]);
    const [lW1, uW1] = lu(wide1);
    assert.equal(lW1.length, 2);
    assert.equal(lW1[0].length, 2);
    assert.equal(uW1.length, 2);
    assert.equal(uW1[0].length, 3);
    assertUnitLowerTriangular(lW1, 1e-10);
    assertUpperTriangular(uW1, 1e-10);
    assertApproxDeepEqual(matMul(lW1, uW1), wide1, 1e-10);

    const wide2 = deepFreeze([
      [1, 2, 3, 4],
      [2, 5, 8, 11],
    ]);
    const [lW2, uW2] = lu(wide2);
    assert.equal(lW2.length, 2);
    assert.equal(lW2[0].length, 2);
    assert.equal(uW2.length, 2);
    assert.equal(uW2[0].length, 4);
    assertUnitLowerTriangular(lW2, 1e-10);
    assertUpperTriangular(uW2, 1e-10);
    assertApproxDeepEqual(
      uW2,
      [
        [1, 2, 3, 4],
        [0, 1, 2, 3],
      ],
      1e-10
    );
    assertApproxDeepEqual(matMul(lW2, uW2), wide2, 1e-10);
  });

  test('factors tall rectangular 3x1 and 4x2 matrices with finite factors, exact U widths, and L * U = A', () => {
    const tallCases = [
      {
        label: 'tall 3x1',
        A: [[1], [2], [3]],
      },
      {
        label: 'tall 4x2',
        A: [
          [1, 2],
          [2, 5],
          [3, 8],
          [4, 13],
        ],
      },
    ];

    for (const item of tallCases) {
      const mat = deepFreeze(item.A);
      const rows = mat.length;
      const cols = mat[0].length;
      const [lTall, uTall] = lu(mat);

      assert.equal(lTall.length, rows, `${item.label}: L rows`);
      assert.equal(uTall.length, rows, `${item.label}: U rows`);
      for (let r = 0; r < rows; r += 1) {
        assert.equal(lTall[r].length, rows, `${item.label}: L[${r}] width`);
        assert.equal(uTall[r].length, cols, `${item.label}: U[${r}] width`);
        for (let c = 0; c < rows; c += 1) {
          assert.equal(Number.isFinite(lTall[r][c]), true, `${item.label}: L[${r}][${c}] finite`);
        }
        for (let c = 0; c < cols; c += 1) {
          assert.equal(Number.isFinite(uTall[r][c]), true, `${item.label}: U[${r}][${c}] finite`);
        }
      }
      assertUnitLowerTriangular(lTall, 1e-10);
      assertUpperTriangular(uTall, 1e-10);
      assertApproxDeepEqual(matMul(lTall, uTall), mat, 1e-10, `${item.label}: L * U = A`);
    }
  });
});

describe('cholesky', () => {
  test('factors 1x1, 2x2, 3x3, and 4x4 SPD matrices with T * T^T = A and 1.x parity', () => {
    assert.deepEqual(cholesky(deepFreeze([[9]])), [[3]]);
    assert.deepEqual(cholesky([]), []);

    const a2 = deepFreeze([
      [9, 3],
      [3, 5],
    ]);
    const t2 = cholesky(a2);
    assertApproxDeepEqual(
      t2,
      [
        [3, 0],
        [1, 2],
      ],
      1e-10
    );
    assertLowerTriangularPositiveDiag(t2, 1e-12);
    assertApproxDeepEqual(matMul(t2, transposeMat(t2)), a2, 1e-10);
    assertApproxDeepEqual(t2, jStat.cholesky(a2), 1e-10);

    const a3 = deepFreeze([
      [4, 6, 10],
      [6, 58, 29],
      [10, 29, 38],
    ]);
    const t3 = cholesky(a3);
    assertApproxDeepEqual(
      t3,
      [
        [2, 0, 0],
        [3, 7, 0],
        [5, 2, 3],
      ],
      1e-10
    );
    assertLowerTriangularPositiveDiag(t3, 1e-12);
    assertApproxDeepEqual(matMul(t3, transposeMat(t3)), a3, 1e-10);
    assertApproxDeepEqual(t3, jStat.cholesky(a3), 1e-10);

    const a4 = deepFreeze([
      [4, 2, 0, 0],
      [2, 5, 2, 0],
      [0, 2, 5, 2],
      [0, 0, 2, 5],
    ]);
    const t4 = cholesky(a4);
    assertLowerTriangularPositiveDiag(t4, 1e-12);
    assertApproxDeepEqual(matMul(t4, transposeMat(t4)), a4, 1e-10);
    assertApproxDeepEqual(t4, jStat.cholesky(a4), 1e-10);
  });
});

describe('QR', () => {
  test('computes thin Modified Gram-Schmidt QR for square, tall, single-column, and empty matrices', () => {
    const a3 = deepFreeze([
      [12, -51, 4],
      [6, 167, -68],
      [-4, 24, -41],
    ]);
    const [q3, r3] = QR(a3);
    assertApproxDeepEqual(
      q3,
      [
        [6 / 7, -69 / 175, -58 / 175],
        [3 / 7, 158 / 175, 6 / 175],
        [-2 / 7, 6 / 35, -33 / 35],
      ],
      1e-10
    );
    assertApproxDeepEqual(
      r3,
      [
        [14, 21, -14],
        [0, 175, -70],
        [0, 0, 35],
      ],
      1e-10
    );
    assertUpperTriangular(r3, 1e-10);
    assertApproxDeepEqual(matMul(q3, r3), a3, 1e-10);
    assertApproxDeepEqual(matMul(transposeMat(q3), q3), identityMat(3), 1e-10);
    assertApproxDeepEqual([q3, r3], jStat.QR(a3), 1e-10);

    const a4x2 = deepFreeze([
      [1, 1],
      [1, 2],
      [1, 3],
      [1, 4],
    ]);
    const [q4x2, r4x2] = QR(a4x2);
    assert.equal(q4x2.length, 4);
    assert.equal(q4x2[0].length, 2);
    assert.equal(r4x2.length, 2);
    assert.equal(r4x2[0].length, 2);
    assertUpperTriangular(r4x2, 1e-10);
    assertApproxDeepEqual(matMul(q4x2, r4x2), a4x2, 1e-10);
    assertApproxDeepEqual(matMul(transposeMat(q4x2), q4x2), identityMat(2), 1e-10);
    assertApproxDeepEqual([q4x2, r4x2], jStat.QR(a4x2), 1e-10);

    const a4x1 = deepFreeze([[1], [2], [3], [4]]);
    const [q4x1, r4x1] = QR(a4x1);
    assert.equal(q4x1.length, 4);
    assert.equal(q4x1[0].length, 1);
    assert.equal(r4x1.length, 1);
    assert.equal(r4x1[0].length, 1);
    assertApproxDeepEqual(matMul(q4x1, r4x1), a4x1, 1e-10);
    assertApproxDeepEqual(matMul(transposeMat(q4x1), q4x1), [[1]], 1e-10);

    const rng = createSeededRandom('qr-50x5');
    const tall = deepFreeze(
      Array.from({ length: 50 }, () => Array.from({ length: 5 }, () => sampleStandardNormal(rng)))
    );
    const [qTall, rTall] = QR(tall);
    assert.equal(qTall.length, 50);
    assert.equal(qTall[0].length, 5);
    assert.equal(rTall.length, 5);
    assert.equal(rTall[0].length, 5);
    assertUpperTriangular(rTall, 1e-10);
    assertApproxDeepEqual(matMul(qTall, rTall), tall, 1e-10);
    assertApproxDeepEqual(matMul(transposeMat(qTall), qTall), identityMat(5), 1e-10);

    assert.deepEqual(QR([]), [[], []]);
    assert.deepEqual(QR([[], []]), [[[], []], []]);
  });

  test('handles zero columns, duplicate regressors, rank-deficient, and scale-disparate matrices with orthonormal Q and exact Q * R = A', () => {
    const rankDefCases = [
      {
        label: 'zero trailing column 2x2',
        A: [
          [1, 0],
          [0, 0],
        ],
      },
      {
        label: 'duplicate regressor 3x2',
        A: [
          [1, 1],
          [1, 1],
          [1, 1],
        ],
      },
      {
        label: 'leading zero column 3x2',
        A: [
          [0, 1],
          [0, 2],
          [0, 3],
        ],
      },
      {
        label: 'interior zero column 3x3',
        A: [
          [1, 0, 0],
          [0, 0, 1],
          [0, 0, 0],
        ],
      },
      {
        label: 'interior linear combination 3x3',
        A: [
          [1, 2, 0],
          [0, 0, 1],
          [0, 0, 0],
        ],
      },
      {
        label: 'collinear shifted-year 3x3 (Kahan-Parlett reorthogonalization)',
        A: [
          [1, 2020, -1],
          [1, 2021, 0],
          [1, 2022, 1],
        ],
      },
      {
        label: 'all zeros 2x2',
        A: [
          [0, 0],
          [0, 0],
        ],
      },
      {
        label: 'tiny-scale full-rank 2x2',
        A: [
          [1e-20, 0],
          [0, 1e-20],
        ],
      },
      {
        label: 'scale-disparate orthogonal 2x2',
        A: [
          [1e10, 0],
          [0, 1e-10],
        ],
      },
    ];

    for (const item of rankDefCases) {
      const mat = deepFreeze(item.A);
      const n = mat.length;
      const p = mat[0].length;
      const [q, r] = QR(mat);

      assert.equal(q.length, n, `${item.label}: Q rows`);
      assert.equal(q[0].length, p, `${item.label}: Q cols`);
      assert.equal(r.length, p, `${item.label}: R rows`);
      assert.equal(r[0].length, p, `${item.label}: R cols`);

      for (let i = 0; i < n; i += 1) {
        for (let j = 0; j < p; j += 1) {
          assert.equal(Number.isFinite(q[i][j]), true, `${item.label}: Q[${i}][${j}] finite`);
        }
      }
      assertUpperTriangular(r, 1e-10);
      assertApproxDeepEqual(matMul(q, r), mat, 1e-10, `${item.label}: Q * R = A`);
      assertApproxDeepEqual(
        matMul(transposeMat(q), q),
        identityMat(p),
        1e-10,
        `${item.label}: Q^T * Q = I`
      );
    }
  });
});

describe('householder (HOUSEHOLDER-TRIDIAG-001)', () => {
  test('tridiagonalizes dense 3x3 and 4x4 symmetric matrices while preserving symmetry, trace, and det (contrasted with 1.x no-op)', () => {
    const dense3 = deepFreeze([
      [4, 2, 2],
      [2, 5, 1],
      [2, 1, 6],
    ]);
    const dense4 = deepFreeze([
      [4, 1, -2, 2],
      [1, 2, 0, 1],
      [-2, 0, 3, -2],
      [2, 1, -2, -1],
    ]);

    // Contrast: 1.x householder fails to reduce dense3 (leaves off-tridiagonal entry unchanged).
    assert.equal(jStat.householder(dense3)[0][2], 2);

    const triDense3 = householder(dense3);
    assertTridiagonal(triDense3, 1e-10);
    assertSymmetric(triDense3, 1e-10);
    assertApproxEqual(trace(triDense3), 15, 1e-10, 'dense3 trace');
    assertApproxEqual(det(triDense3), det(dense3), 1e-10, 'dense3 det');

    const triDense4 = householder(dense4);
    assertTridiagonal(triDense4, 1e-10);
    assertSymmetric(triDense4, 1e-10);
    assertApproxEqual(trace(triDense4), 8, 1e-10, 'dense4 trace');
    assertApproxEqual(det(triDense4), det(dense4), 1e-10, 'dense4 det');
  });

  test('preserves already-tridiagonal matrices, guards zero sub-columns/signs/underflow, and returns independent small copies', () => {
    const tri3 = deepFreeze([
      [4, 1, 0],
      [1, 3, 2],
      [0, 2, 5],
    ]);
    const outTri3 = householder(tri3);
    assertTridiagonal(outTri3, 1e-10);
    assertSymmetric(outTri3, 1e-10);
    assertApproxEqual(trace(outTri3), 12, 1e-10);

    const id4 = deepFreeze(identityMat(4));
    assertApproxDeepEqual(householder(id4), id4, 1e-12);

    // Step 0 has zero tail (tailSq === 0); step 1 has non-zero entry at [3][1].
    const partialZero = deepFreeze([
      [5, 1, 0, 0],
      [1, 4, 1, 2],
      [0, 1, 3, 1],
      [0, 2, 1, 6],
    ]);
    const outPartial = householder(partialZero);
    assertTridiagonal(outPartial, 1e-10);
    assertSymmetric(outPartial, 1e-10);
    assertApproxEqual(trace(outPartial), trace(partialZero), 1e-10);
    assertApproxEqual(det(outPartial), det(partialZero), 1e-10);

    // Subdiagonal [1][0] === 0 with non-zero tail [2][0] === 3 (sub === 0, tailSq > 0).
    const zeroSub = deepFreeze([
      [4, 0, 3, 1],
      [0, 5, 2, 0],
      [3, 2, 6, 1],
      [1, 0, 1, 2],
    ]);
    const outZeroSub = householder(zeroSub);
    assertTridiagonal(outZeroSub, 1e-10);
    assertSymmetric(outZeroSub, 1e-10);
    assertApproxEqual(trace(outZeroSub), trace(zeroSub), 1e-10);
    assertApproxEqual(det(outZeroSub), det(zeroSub), 1e-10);

    // Negative subdiagonal [1][0] < 0 exercises factor = +1 branch.
    const negSub = deepFreeze([
      [3, -2, 1],
      [-2, 4, 2],
      [1, 2, 5],
    ]);
    const outNegSub = householder(negSub);
    assertTridiagonal(outNegSub, 1e-10);
    assertSymmetric(outNegSub, 1e-10);
    assertApproxEqual(trace(outNegSub), 12, 1e-10);
    assertApproxEqual(det(outNegSub), det(negSub), 1e-10);

    // Extreme underflow tailSq === 0 after squaring (1e-200^2 === 0): exits at tailSq guard.
    const underflow = deepFreeze([
      [1, 0, 1e-200],
      [0, 2, 0],
      [1e-200, 0, 3],
    ]);
    const outUnderflow = householder(underflow);
    assert.deepEqual(outUnderflow, underflow);

    // Overflowing tailSq (1e155^2 === Infinity) reaches !Number.isFinite(r) guard -> unchanged finite copy.
    const overflow = deepFreeze([
      [1, 0, 1e155],
      [0, 2, 0],
      [1e155, 0, 3],
    ]);
    const outOverflow = householder(overflow);
    assert.deepEqual(outOverflow, overflow);
    assert.notStrictEqual(outOverflow, overflow);
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        assert.equal(Number.isFinite(outOverflow[i][j]), true);
      }
    }

    // Subnormal tailSq === Number.MIN_VALUE > 0 where (alpha^2 / 2) underflows to r === 0 guard.
    const rZeroUnderflow = deepFreeze([
      [1, 0, 2.225e-162],
      [0, 2, 0],
      [2.225e-162, 0, 3],
    ]);
    const outRZero = householder(rZeroUnderflow);
    assert.deepEqual(outRZero, rZeroUnderflow);
    assert.notStrictEqual(outRZero, rZeroUnderflow);

    assert.deepEqual(householder([]), []);
    const one = [[7]];
    const outOne = householder(one);
    assert.deepEqual(outOne, one);
    assert.notStrictEqual(outOne, one);
    assert.notStrictEqual(outOne[0], one[0]);

    const two = [
      [1, 2],
      [2, 3],
    ];
    const outTwo = householder(two);
    assert.deepEqual(outTwo, two);
    assert.notStrictEqual(outTwo, two);
    assert.notStrictEqual(outTwo[0], two[0]);
  });
});

describe('lstsq', () => {
  test('solves exact, overdetermined, 1-regressor, and empty systems in vector and column modes with 1.x parity', () => {
    const a2 = deepFreeze([
      [2, 1],
      [1, 3],
    ]);
    assertApproxDeepEqual(lstsq(a2, deepFreeze([5, 10])), [1, 3], 1e-10);
    assertApproxDeepEqual(lstsq(a2, deepFreeze([[5], [10]])), [[1], [3]], 1e-10);
    assertApproxDeepEqual(lstsq(a2, [5, 10]), jStat.lstsq(a2, [5, 10]), 1e-10);

    const a3 = deepFreeze([
      [2, 1, 0],
      [1, 3, 1],
      [0, 1, 2],
    ]);
    assertApproxDeepEqual(lstsq(a3, deepFreeze([4, 10, 8])), [1, 2, 3], 1e-10);
    assertApproxDeepEqual(lstsq(a3, deepFreeze([[4], [10], [8]])), [[1], [2], [3]], 1e-10);

    const a4x2 = deepFreeze([
      [1, 0],
      [1, 1],
      [1, 2],
      [1, 3],
    ]);
    const bVec = deepFreeze([2, 2, 4, 8]);
    const bCol = deepFreeze([[2], [2], [4], [8]]);
    const xVec = lstsq(a4x2, bVec);
    const xCol = lstsq(a4x2, bCol);

    assertApproxDeepEqual(xVec, [1, 2], 1e-10);
    assertApproxDeepEqual(xCol, [[1], [2]], 1e-10);
    assertApproxDeepEqual(xVec, jStat.lstsq(a4x2, bVec), 1e-10);
    assertApproxDeepEqual(xCol, jStat.lstsq(a4x2, bCol), 1e-10);

    const pred = matMul(a4x2, xCol);
    const resid = bCol.map((row, idx) => [row[0] - pred[idx][0]]);
    assertApproxDeepEqual(matMul(transposeMat(a4x2), resid), [[0], [0]], 1e-10);

    const a4x1 = deepFreeze([[1], [2], [3], [4]]);
    const b4x1Vec = deepFreeze([2, 5, 6, 11]);
    const b4x1Col = deepFreeze([[2], [5], [6], [11]]);
    const expected1 = 74 / 30;
    assertApproxDeepEqual(lstsq(a4x1, b4x1Vec), [expected1], 1e-10);
    assertApproxDeepEqual(lstsq(a4x1, b4x1Col), [[expected1]], 1e-10);
    assertApproxDeepEqual(lstsq(a4x1, b4x1Vec), jStat.lstsq(a4x1, b4x1Vec), 1e-10);
    assertApproxDeepEqual(lstsq(a4x1, b4x1Col), jStat.lstsq(a4x1, b4x1Col), 1e-10);

    assert.deepEqual(lstsq([], []), []);
    assert.deepEqual(lstsq([[]], [1]), []);
    assert.deepEqual(lstsq([[1]], []), []);
  });

  test('solves rank-deficient zero-column and duplicate-regressor systems without noise blow-up in both RHS modes', () => {
    const rankDefLstsqCases = [
      {
        label: 'duplicate regressor [1, 1] x 3',
        A: [
          [1, 1],
          [1, 1],
          [1, 1],
        ],
        b: [1, 2, 3],
        expectedPred: [2, 2, 2],
      },
      {
        label: 'zero trailing column 2x2',
        A: [
          [1, 0],
          [0, 0],
        ],
        b: [5, 7],
        expectedPred: [5, 0],
      },
      {
        label: 'leading zero column 3x2',
        A: [
          [0, 1],
          [0, 2],
          [0, 3],
        ],
        b: [2, 4, 6],
        expectedPred: [2, 4, 6],
      },
      {
        label: 'interior dependent column 3x3',
        A: [
          [1, 2, 0],
          [0, 0, 1],
          [0, 0, 0],
        ],
        b: [5, 7, 9],
        expectedPred: [5, 7, 0],
      },
      {
        label: 'collinear shifted-year 3x3 (constant 2/3 fit)',
        A: [
          [1, 2020, -1],
          [1, 2021, 0],
          [1, 2022, 1],
        ],
        b: [1, 0, 1],
        expectedPred: [2 / 3, 2 / 3, 2 / 3],
      },
      {
        label: 'all zeros 2x2',
        A: [
          [0, 0],
          [0, 0],
        ],
        b: [5, 7],
        expectedPred: [0, 0],
      },
    ];

    for (const item of rankDefLstsqCases) {
      const aFrozen = deepFreeze(item.A);
      const bVec = deepFreeze(item.b);
      const bCol = deepFreeze(toColumn(item.b));
      const p = item.A[0].length;
      const zeroNormal = Array.from({ length: p }, () => [0]);

      const xVec = lstsq(aFrozen, bVec);
      assert.equal(xVec.length, p, `${item.label} vec length`);
      for (let j = 0; j < p; j += 1) {
        assert.equal(Number.isFinite(xVec[j]), true, `${item.label} vec finite`);
      }
      const predVec = matMul(aFrozen, toColumn(xVec));
      assertApproxDeepEqual(predVec, toColumn(item.expectedPred), 1e-10, `${item.label} vec pred`);
      const residVec = bCol.map((row, idx) => [row[0] - predVec[idx][0]]);
      assertApproxDeepEqual(
        matMul(transposeMat(aFrozen), residVec),
        zeroNormal,
        1e-10,
        `${item.label} vec normal equations`
      );

      const xCol = lstsq(aFrozen, bCol);
      assert.equal(xCol.length, p, `${item.label} col length`);
      assertApproxDeepEqual(xCol, toColumn(xVec), 1e-12, `${item.label} vec vs col parity`);
      const predCol = matMul(aFrozen, xCol);
      assertApproxDeepEqual(predCol, toColumn(item.expectedPred), 1e-10, `${item.label} col pred`);
      const residCol = bCol.map((row, idx) => [row[0] - predCol[idx][0]]);
      assertApproxDeepEqual(
        matMul(transposeMat(aFrozen), residCol),
        zeroNormal,
        1e-10,
        `${item.label} col normal equations`
      );
    }
  });

  test('recovers deterministic seeded 100x3 noisy regression and solves 1000x6 OLS-scale systems accurately', () => {
    function runNoisy(seed, vectorMode) {
      const rng = createSeededRandom(seed);
      const A = Array.from({ length: 100 }, () => [
        sampleStandardNormal(rng),
        sampleStandardNormal(rng),
        sampleStandardNormal(rng),
      ]);
      const yVec = A.map(
        (row) => row[0] * 1 + row[1] * 2 + row[2] * 3 + sampleStandardNormal(rng) * 0.001
      );
      const y = vectorMode ? yVec : toColumn(yVec);
      return lstsq(deepFreeze(A), deepFreeze(y));
    }

    const col1 = runNoisy('lstsq-100x3-col', false);
    const col2 = runNoisy('lstsq-100x3-col', false);
    assert.deepEqual(col1, col2);
    assertApproxDeepEqual(col1, [[1], [2], [3]], 0.01);

    const vec1 = runNoisy('lstsq-100x3-vec', true);
    assertApproxDeepEqual(vec1, [1, 2, 3], 0.01);

    // 1000x6 OLS design matrix smoke check (matching test/models/thousand-size-test.js scale).
    const rngLarge = createSeededRandom('lstsq-1000x6');
    const trueBeta = [0.5, -1.2, 2.3, 0.8, -0.4, 1.7];
    const exog = Array.from({ length: 1000 }, () => [
      1,
      sampleStandardNormal(rngLarge),
      sampleStandardNormal(rngLarge),
      sampleStandardNormal(rngLarge),
      sampleStandardNormal(rngLarge),
      sampleStandardNormal(rngLarge),
    ]);
    const endog = exog.map((row) => {
      let val = sampleStandardNormal(rngLarge) * 0.05;
      for (let j = 0; j < trueBeta.length; j += 1) {
        val += row[j] * trueBeta[j];
      }
      return val;
    });

    const t0 = performance.now();
    const coef = lstsq(exog, endog);
    const elapsedMs = performance.now() - t0;

    assert.equal(coef.length, 6);
    assert.ok(elapsedMs < 500, `expected 1000x6 lstsq to run quickly, took ${elapsedMs}ms`);
    assertApproxDeepEqual(coef, trueBeta, 0.05);

    const predLarge = matMul(exog, toColumn(coef));
    const residLarge = endog.map((y, idx) => [y - predLarge[idx][0]]);
    assertApproxDeepEqual(
      matMul(transposeMat(exog), residLarge),
      [[0], [0], [0], [0], [0], [0]],
      1e-8
    );
  });
});
