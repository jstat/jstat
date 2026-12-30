import type { Matrix, NumericData, ReadonlyMatrix, ReadonlyVector, Vector } from '../types.ts';
import { identity } from '../matrix/create.ts';
import { copy, transpose } from '../matrix/transform.ts';
import { sum } from '../vector/aggregate.ts';
import { inv } from './decomposition.ts';
import { add, dot, multiply, subtract } from './arithmetic.ts';

interface LduSplit {
  readonly l: Matrix;
  readonly d: Matrix;
  readonly u: Matrix;
}

interface OffDiagPivot {
  readonly p: number;
  readonly q: number;
  readonly maxAbs: number;
  readonly hasNaN: boolean;
}

interface EigenPair {
  readonly value: number;
  readonly vector: Vector;
}

const MAX_SOLVER_ITERATIONS = 100_000;
const JACOBI_TOLERANCE = 1e-12;
const JACOBI_MAX_ITER_MULTIPLIER = 100;

function isMatrixValue(value: NumericData): value is Matrix {
  return value.length > 0 && Array.isArray(value[0]);
}

function asMatrix(value: number | NumericData): Matrix {
  if (typeof value === 'number') {
    return [[value]];
  }
  if (value.length === 0) {
    return [];
  }
  return isMatrixValue(value) ? value : [value];
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function setCell(row: Vector, index: number, value: number): void {
  if (Number.isInteger(index) && index >= 0 && index < row.length) {
    row.splice(index, 1, value);
  }
}

function scalarDot(u: ReadonlyVector, v: ReadonlyVector): number {
  const value = dot(u, v);
  return typeof value === 'number' ? value : value[0];
}

function matAdd(left: ReadonlyMatrix, right: ReadonlyMatrix): Matrix {
  return asMatrix(add(left, right));
}

function matMul(left: ReadonlyMatrix, right: ReadonlyMatrix): Matrix {
  return asMatrix(multiply(left, right));
}

function matScale(mat: ReadonlyMatrix, factor: number): Matrix {
  return asMatrix(multiply(mat, factor));
}

function hasEmptySolverInput(a: ReadonlyMatrix, b: ReadonlyMatrix, x: ReadonlyMatrix): boolean {
  return (
    a.length === 0 ||
    a[0].length === 0 ||
    b.length === 0 ||
    b[0].length === 0 ||
    x.length === 0 ||
    x[0].length === 0
  );
}

function splitLdu(a: ReadonlyMatrix): LduSplit {
  const n = a.length;
  const l: Matrix = [];
  const d: Matrix = [];
  const u: Matrix = [];

  for (let i = 0; i < n; i += 1) {
    const row = a[i];
    const lRow: Vector = [];
    const dRow: Vector = [];
    const uRow: Vector = [];
    for (let j = 0; j < n; j += 1) {
      const val = row[j];
      if (i > j) {
        lRow.push(val);
        dRow.push(0);
        uRow.push(0);
      } else if (i < j) {
        lRow.push(0);
        dRow.push(0);
        uRow.push(val);
      } else {
        lRow.push(0);
        dRow.push(val);
        uRow.push(0);
      }
    }
    l.push(lRow);
    d.push(dRow);
    u.push(uRow);
  }

  return { l, d, u };
}

function euclideanDiffNorm(leftMat: ReadonlyMatrix, rightMat: ReadonlyMatrix): number {
  let maxAbs = 0;
  for (let i = 0; i < leftMat.length; i += 1) {
    if (i >= rightMat.length) {
      return NaN;
    }
    const leftRow = leftMat[i];
    const rightRow = rightMat[i];
    for (let j = 0; j < leftRow.length; j += 1) {
      if (j >= rightRow.length) {
        return NaN;
      }
      const delta = Math.abs(leftRow[j] - rightRow[j]);
      if (Number.isNaN(delta)) {
        return NaN;
      }
      if (delta > maxAbs) {
        maxAbs = delta;
      }
    }
  }
  if (!Number.isFinite(maxAbs) || maxAbs === 0) {
    return maxAbs;
  }

  let scaledSumSq = 0;
  for (let i = 0; i < leftMat.length; i += 1) {
    const leftRow = leftMat[i];
    const rightRow = rightMat[i];
    for (let j = 0; j < leftRow.length; j += 1) {
      const scaled = (leftRow[j] - rightRow[j]) / maxAbs;
      scaledSumSq += scaled * scaled;
    }
  }

  return maxAbs * Math.sqrt(scaledSumSq);
}

function iterateLinearSystem(
  h: ReadonlyMatrix,
  c: ReadonlyMatrix,
  x: ReadonlyMatrix,
  r: number
): Matrix {
  let prev: ReadonlyMatrix = x;
  let curr: Matrix = matAdd(matMul(h, prev), c);
  let diffNorm = euclideanDiffNorm(curr, prev);
  let iter = 1;

  while (
    Number.isFinite(diffNorm) &&
    diffNorm > 0 &&
    diffNorm > r &&
    iter < MAX_SOLVER_ITERATIONS
  ) {
    prev = curr;
    curr = matAdd(matMul(h, prev), c);
    diffNorm = euclideanDiffNorm(curr, prev);
    iter += 1;
  }

  return curr;
}

function findMaxOffDiagonal(mat: ReadonlyMatrix): OffDiagPivot {
  const n = mat.length;
  let p = 0;
  let q = 1;
  let maxAbs = -1;

  for (let i = 0; i < n; i += 1) {
    const row = mat[i];
    for (let j = 0; j < n; j += 1) {
      const val = row[j];
      if (Number.isNaN(val)) {
        return { p: i, q: j, maxAbs: NaN, hasNaN: true };
      }
      if (i !== j) {
        const absVal = Math.abs(val);
        if (absVal > maxAbs) {
          maxAbs = absVal;
          p = i;
          q = j;
        }
      }
    }
  }

  return { p, q, maxAbs: maxAbs < 0 ? 0 : maxAbs, hasNaN: false };
}

function applyJacobiRotation(work: Matrix, eigvecs: Matrix, p: number, q: number): boolean {
  const rowP = work[p];
  const rowQ = work[q];
  const app = rowP[p];
  const aqq = rowQ[q];
  const apq = rowP[q];
  if (!Number.isFinite(app) || !Number.isFinite(aqq) || !Number.isFinite(apq) || apq === 0) {
    return false;
  }

  const tau = (0.5 * app - 0.5 * aqq) / apq;
  const absTau = Math.abs(tau);
  let t: number;
  if (absTau > 1e154) {
    t = 0.5 / tau;
  } else if (tau >= 0) {
    t = 1 / (tau + Math.hypot(1, tau));
  } else {
    t = -1 / (-tau + Math.hypot(1, tau));
  }

  const c = 1 / Math.hypot(1, t);
  const s = t * c;
  const rho = s / (1 + c);
  const delta = t * apq;

  setCell(rowP, p, app + delta);
  setCell(rowQ, q, aqq - delta);
  setCell(rowP, q, 0);
  setCell(rowQ, p, 0);

  const n = work.length;
  for (let k = 0; k < n; k += 1) {
    if (k !== p && k !== q) {
      const rowK = work[k];
      const akp = rowK[p];
      const akq = rowK[q];
      const newAkp = akp + s * (akq - rho * akp);
      const newAkq = akq - s * (akp + rho * akq);
      setCell(rowK, p, newAkp);
      setCell(rowK, q, newAkq);
      setCell(rowP, k, newAkp);
      setCell(rowQ, k, newAkq);
    }
  }

  for (let i = 0; i < n; i += 1) {
    const eigRow = eigvecs[i];
    const eip = eigRow[p];
    const eiq = eigRow[q];
    setCell(eigRow, p, eip + s * (eiq - rho * eip));
    setCell(eigRow, q, eiq - s * (eip + rho * eiq));
  }

  return true;
}

function compareEigenPairsDesc(a: EigenPair, b: EigenPair): number {
  const aNaN = Number.isNaN(a.value);
  const bNaN = Number.isNaN(b.value);
  if (aNaN && bNaN) {
    return 0;
  }
  if (aNaN) {
    return 1;
  }
  if (bNaN) {
    return -1;
  }
  if (a.value === b.value) {
    return 0;
  }
  return b.value > a.value ? 1 : -1;
}

/**
 * Solves `a * x = b` iteratively using the Gauss-Jacobi splitting `A = L + D + U`
 * until the full Euclidean step norm `||x_{k+1} - x_k||_2 <= r` (capped at 100,000
 * iterations) without mutating inputs.
 */
export function gauss_jacobi(
  a: ReadonlyMatrix,
  b: ReadonlyMatrix,
  x: ReadonlyMatrix,
  r: number
): Matrix {
  if (hasEmptySolverInput(a, b, x)) {
    return [];
  }
  const { l, d, u } = splitLdu(a);
  const invD = inv(d);
  const h = matScale(matMul(invD, matAdd(l, u)), -1);
  const c = matMul(invD, b);
  return iterateLinearSystem(h, c, x, r);
}

/**
 * Solves `a * x = b` iteratively using the Gauss-Seidel splitting `A = L + D + U`
 * until the full Euclidean step norm `||x_{k+1} - x_k||_2 <= r` (capped at 100,000
 * iterations) without mutating inputs.
 */
export function gauss_seidel(
  a: ReadonlyMatrix,
  b: ReadonlyMatrix,
  x: ReadonlyMatrix,
  r: number
): Matrix {
  if (hasEmptySolverInput(a, b, x)) {
    return [];
  }
  const { l, d, u } = splitLdu(a);
  const invDL = inv(matAdd(d, l));
  const h = matScale(matMul(invDL, u), -1);
  const c = matMul(invDL, b);
  return iterateLinearSystem(h, c, x, r);
}

/**
 * Solves `a * x = b` iteratively using Successive Over-Relaxation (SOR) with relaxation
 * factor `w` until the full Euclidean step norm `||x_{k+1} - x_k||_2 <= r` (capped at
 * 100,000 iterations) without mutating inputs.
 */
export function SOR(
  a: ReadonlyMatrix,
  b: ReadonlyMatrix,
  x: ReadonlyMatrix,
  r: number,
  w: number
): Matrix {
  if (hasEmptySolverInput(a, b, x)) {
    return [];
  }
  if (w === 0) {
    return asMatrix(copy(x));
  }
  const { l, d, u } = splitLdu(a);
  const invDWL = inv(matAdd(d, matScale(l, w)));
  const rhs = asMatrix(subtract(matScale(d, 1 - w), matScale(u, w)));
  const h = matMul(invDWL, rhs);
  const c = matScale(matMul(invDWL, b), w);
  return iterateLinearSystem(h, c, x, r);
}

/**
 * Computes `[eigenvectors, eigenvalues]` of a real symmetric matrix `a` via orthogonal
 * Jacobi Givens rotations until all off-diagonal entries satisfy `|a[i][j]| <= 1e-12`
 * (capped at `100 * n * n` rotations) without mutating `a`.
 */
export function jacobi(a: ReadonlyMatrix): [Matrix, Vector] {
  const n = a.length;
  if (n === 0 || a[0].length === 0) {
    return [[], []];
  }
  if (n === 1) {
    return [identity(1, 1), [normalizeZero(a[0][0])]];
  }

  const work = asMatrix(copy(a));
  const eigvecs = identity(n, n);
  const maxIter = JACOBI_MAX_ITER_MULTIPLIER * n * n;

  for (let iter = 0; iter < maxIter; iter += 1) {
    const pivot = findMaxOffDiagonal(work);
    if (pivot.hasNaN || !Number.isFinite(pivot.maxAbs) || pivot.maxAbs <= JACOBI_TOLERANCE) {
      break;
    }
    if (!applyJacobiRotation(work, eigvecs, pivot.p, pivot.q)) {
      break;
    }
  }

  const eigenvalues: Vector = [];
  for (let i = 0; i < n; i += 1) {
    eigenvalues.push(normalizeZero(work[i][i]));
  }
  return [eigvecs, eigenvalues];
}

/**
 * Performs Principal Component Analysis on an `m x n` (`m` features by `n` observations)
 * matrix `X`, returning `[copy(X), D, Vt, Y]` with eigenvalues `D` sorted descending,
 * orthonormal component rows `Vt`, and projected scores `Y = Vt * B` without mutating `X`.
 */
export function PCA(X: ReadonlyMatrix): [Matrix, Vector, Matrix, Matrix] {
  const m = X.length;
  if (m === 0) {
    return [[], [], [], []];
  }
  const n = X[0].length;
  if (n === 0) {
    return [asMatrix(copy(X)), [], [], []];
  }

  const centered: Matrix = [];
  for (let i = 0; i < m; i += 1) {
    const row = X[i];
    const rowMean = sum(row) / n;
    const centeredRow: Vector = [];
    for (let j = 0; j < n; j += 1) {
      centeredRow.push(row[j] - rowMean);
    }
    centered.push(centeredRow);
  }

  const denom = n - 1;
  const cov: Matrix = [];
  for (let i = 0; i < m; i += 1) {
    const covRow: Vector = [];
    for (let j = 0; j < m; j += 1) {
      covRow.push(scalarDot(centered[i], centered[j]) / denom);
    }
    cov.push(covRow);
  }

  const [eigenvectors, rawEigenvalues] = jacobi(cov);
  const rawVt = asMatrix(transpose(eigenvectors));
  const pairs: EigenPair[] = [];
  for (let i = 0; i < m; i += 1) {
    pairs.push({ value: rawEigenvalues[i], vector: rawVt[i] });
  }
  pairs.sort(compareEigenPairsDesc);

  const sortedD: Vector = [];
  const sortedVt: Matrix = [];
  for (let i = 0; i < m; i += 1) {
    sortedD.push(pairs[i].value);
    sortedVt.push(pairs[i].vector);
  }

  const scores = asMatrix(multiply(sortedVt, centered));
  return [asMatrix(copy(X)), sortedD, sortedVt, scores];
}
