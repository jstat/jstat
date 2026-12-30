import type { Matrix, ReadonlyMatrix, ReadonlyVector, Vector } from '../../types.ts';
import {
  copyMatrix,
  extractColumnVector,
  isColumnMatrix,
  setCell,
  toColumnMatrix,
} from './helpers.ts';
import { triaUpSolve } from './triangular.ts';

function extractColumn(mat: ReadonlyMatrix, colIdx: number): Vector {
  const col: Vector = [];
  for (let r = 0; r < mat.length; r += 1) {
    col.push(mat[r][colIdx]);
  }
  return col;
}

function dotVectors(u: ReadonlyVector, v: ReadonlyVector): number {
  let sum = 0;
  for (let i = 0; i < u.length; i += 1) {
    sum += u[i] * v[i];
  }
  return sum;
}

function subtractScaledVector(
  target: ReadonlyVector,
  basis: ReadonlyVector,
  scale: number
): Vector {
  const out: Vector = [];
  for (let i = 0; i < target.length; i += 1) {
    out.push(target[i] - basis[i] * scale);
  }
  return out;
}

function unitVector(dim: number, index: number): Vector {
  const vec: Vector = [];
  for (let i = 0; i < dim; i += 1) {
    vec.push(i === index ? 1 : 0);
  }
  return vec;
}

function scaleVector(vec: ReadonlyVector, factor: number): Vector {
  const out: Vector = [];
  for (let i = 0; i < vec.length; i += 1) {
    out.push(vec[i] * factor);
  }
  return out;
}

function orthogonalizeAgainst(initial: ReadonlyVector, basis: readonly ReadonlyVector[]): Vector {
  let current: ReadonlyVector = initial;
  for (let pass = 0; pass < 2; pass += 1) {
    for (let b = 0; b < basis.length; b += 1) {
      const q = basis[b];
      const proj = dotVectors(q, current);
      current = subtractScaledVector(current, q, proj);
    }
  }
  const out: Vector = [];
  for (let i = 0; i < current.length; i += 1) {
    out.push(current[i]);
  }
  return out;
}

function reorthogonalizeColumn(
  col: ReadonlyVector,
  colIndex: number,
  activeQCols: readonly ReadonlyVector[],
  activeRowIndices: readonly number[],
  rMatrix: Matrix
): Vector {
  let current: ReadonlyVector = col;
  for (let m = 0; m < activeQCols.length; m += 1) {
    const prevQ = activeQCols[m];
    const prevRowIdx = activeRowIndices[m];
    const delta = dotVectors(prevQ, current);
    if (delta !== 0) {
      const prevRRow = rMatrix[prevRowIdx];
      setCell(prevRRow, colIndex, prevRRow[colIndex] + delta);
      current = subtractScaledVector(current, prevQ, delta);
    }
  }
  const out: Vector = [];
  for (let i = 0; i < current.length; i += 1) {
    out.push(current[i]);
  }
  return out;
}

function findOrthonormalCompletion(basis: readonly ReadonlyVector[], dim: number): Vector {
  let bestIdx = 0;
  let bestNorm = -1;
  for (let e = 0; e < dim; e += 1) {
    const cand = orthogonalizeAgainst(unitVector(dim, e), basis);
    const candNorm = Math.sqrt(dotVectors(cand, cand));
    if (candNorm > bestNorm) {
      bestNorm = candNorm;
      bestIdx = e;
    }
  }
  const chosen = orthogonalizeAgainst(unitVector(dim, bestIdx), basis);
  const chosenNorm = Math.sqrt(dotVectors(chosen, chosen));
  return chosenNorm > 0 ? scaleVector(chosen, 1 / chosenNorm) : unitVector(dim, bestIdx);
}

function solveUpperRankAware(r: ReadonlyMatrix, qtb: ReadonlyVector): Vector {
  const p = r.length;
  const indepIndices: number[] = [];
  for (let j = 0; j < p; j += 1) {
    if (r[j][j] !== 0) {
      indepIndices.push(j);
    }
  }

  if (indepIndices.length === p) {
    return triaUpSolve(r, qtb);
  }
  if (indepIndices.length === 0) {
    const zerosVec: Vector = [];
    for (let j = 0; j < p; j += 1) {
      zerosVec.push(0);
    }
    return zerosVec;
  }

  const rSub: Matrix = [];
  const qtbSub: Vector = [];
  for (let a = 0; a < indepIndices.length; a += 1) {
    const rowIdx = indepIndices[a];
    const sourceRow = r[rowIdx];
    const subRow: Vector = [];
    for (let b = 0; b < indepIndices.length; b += 1) {
      subRow.push(sourceRow[indepIndices[b]]);
    }
    rSub.push(subRow);
    qtbSub.push(qtb[rowIdx]);
  }

  const xSub = triaUpSolve(rSub, qtbSub);
  const result: Vector = [];
  let subPos = 0;
  for (let j = 0; j < p; j += 1) {
    if (subPos < indepIndices.length && indepIndices[subPos] === j) {
      result.push(xSub[subPos]);
      subPos += 1;
    } else {
      result.push(0);
    }
  }
  return result;
}

function multiplyMatrices(left: ReadonlyMatrix, right: ReadonlyMatrix): Matrix {
  const rows = left.length;
  if (rows === 0 || right.length === 0) {
    return [];
  }
  const inner = left[0].length;
  const cols = right[0].length;
  const result: Matrix = [];

  for (let i = 0; i < rows; i += 1) {
    const leftRow = left[i];
    const outRow: Vector = [];
    for (let j = 0; j < cols; j += 1) {
      let sum = 0;
      for (let k = 0; k < inner; k += 1) {
        sum += leftRow[k] * right[k][j];
      }
      outRow.push(sum);
    }
    result.push(outRow);
  }
  return result;
}

function householderStep(mat: Matrix, col: number): Matrix {
  const m = mat.length;
  let tailSq = 0;
  for (let k = col + 2; k < m; k += 1) {
    const val = mat[k][col];
    tailSq += val * val;
  }
  if (tailSq === 0) {
    return mat;
  }

  const sub = mat[col + 1][col];
  const factor = sub > 0 ? -1 : 1;
  const alpha = factor * Math.sqrt(sub * sub + tailSq);
  const r = Math.sqrt((alpha * alpha - sub * alpha) / 2);
  if (r === 0 || !Number.isFinite(r)) {
    return mat;
  }

  const twoR = 2 * r;
  const w: Vector = [];
  for (let k = 0; k < m; k += 1) {
    if (k <= col) {
      w.push(0);
    } else if (k === col + 1) {
      w.push((sub - alpha) / twoR);
    } else {
      w.push(mat[k][col] / twoR);
    }
  }

  const p: Matrix = [];
  for (let row = 0; row < m; row += 1) {
    const wRow = w[row];
    const pRow: Vector = [];
    for (let c = 0; c < m; c += 1) {
      const diag = row === c ? 1 : 0;
      pRow.push(diag - 2 * wRow * w[c]);
    }
    p.push(pRow);
  }

  return multiplyMatrices(p, multiplyMatrices(mat, p));
}

/**
 * Computes the thin Modified Gram-Schmidt QR factorization `[Q, R]` of an `n x p` (`n >= p`)
 * matrix (`Q` is `n x p` with orthonormal columns, `R` is `p x p` upper triangular, `Q * R = A`)
 * without mutating `A`.
 */
export function QR(A: ReadonlyMatrix): [Matrix, Matrix] {
  const n = A.length;
  if (n === 0) {
    return [[], []];
  }
  const p = A[0].length;
  if (p === 0) {
    const emptyQ: Matrix = [];
    for (let i = 0; i < n; i += 1) {
      emptyQ.push([]);
    }
    return [emptyQ, []];
  }

  const workCols: Vector[] = [];
  const origNorms: Vector = [];
  for (let j = 0; j < p; j += 1) {
    const col = extractColumn(A, j);
    workCols.push(col);
    origNorms.push(Math.sqrt(dotVectors(col, col)));
  }

  const tolScale = Math.max(n, p) * 64 * Number.EPSILON;
  const qCols: Vector[] = [];
  const activeQCols: Vector[] = [];
  const activeRowIndices: number[] = [];
  const depIndices: number[] = [];
  const rMatrix: Matrix = [];

  for (let j = 0; j < p; j += 1) {
    const colJ = reorthogonalizeColumn(workCols[j], j, activeQCols, activeRowIndices, rMatrix);
    const norm = Math.sqrt(dotVectors(colJ, colJ));
    const rankTol = tolScale * origNorms[j];

    if (norm <= rankTol) {
      qCols.push([]);
      depIndices.push(j);
      const zeroRow: Vector = [];
      for (let c = 0; c < p; c += 1) {
        zeroRow.push(0);
      }
      rMatrix.push(zeroRow);
    } else {
      const qCol = scaleVector(colJ, 1 / norm);
      qCols.push(qCol);
      activeQCols.push(qCol);
      activeRowIndices.push(j);

      const rRow: Vector = [];
      for (let z = 0; z < j; z += 1) {
        rRow.push(0);
      }
      rRow.push(norm);

      for (let k = j + 1; k < p; k += 1) {
        const colK = workCols[k];
        const proj = dotVectors(qCol, colK);
        rRow.push(proj);
        workCols.splice(k, 1, subtractScaledVector(colK, qCol, proj));
      }
      rMatrix.push(rRow);
    }
  }

  for (let d = 0; d < depIndices.length; d += 1) {
    const depCol = depIndices[d];
    const completed = findOrthonormalCompletion(activeQCols, n);
    activeQCols.push(completed);
    qCols.splice(depCol, 1, completed);
  }

  const qMatrix: Matrix = [];
  for (let i = 0; i < n; i += 1) {
    const qRow: Vector = [];
    for (let j = 0; j < p; j += 1) {
      qRow.push(qCols[j][i]);
    }
    qMatrix.push(qRow);
  }

  return [qMatrix, rMatrix];
}

/**
 * Reduces a real symmetric matrix to symmetric tridiagonal form via orthogonal Householder
 * similarity transformations `P * A * P` (`HOUSEHOLDER-TRIDIAG-001`), preserving symmetry
 * and trace without mutating the input.
 */
export function householder(a: ReadonlyMatrix): Matrix {
  const m = a.length;
  if (m === 0) {
    return [];
  }
  let current = copyMatrix(a);
  if (m <= 2) {
    return current;
  }
  for (let i = 0; i < m - 2; i += 1) {
    current = householderStep(current, i);
  }
  return current;
}

/**
 * Solves the linear least-squares problem `min ||A * x - b||_2` via thin QR factorization
 * (`R * x = Q^T * b`) without importing `arithmetic.ts` or mutating inputs.
 * Accepts either a 1D vector `b` (returns `Vector`) or an `n x 1` column matrix `b`
 * (returns `Matrix`), including 1-regressor (`m x 1`) design matrices.
 */
export function lstsq<TB extends ReadonlyVector | ReadonlyMatrix>(
  A: ReadonlyMatrix,
  b: TB
): TB extends ReadonlyVector ? Vector : Matrix {
  if (A.length === 0 || A[0].length === 0 || b.length === 0) {
    return [] as unknown as TB extends ReadonlyVector ? Vector : Matrix;
  }

  const columnMode = isColumnMatrix(b);
  const rhs = extractColumnVector(b);
  const [q, r] = QR(A);
  const n = A.length;
  const p = A[0].length;
  const qtb: Vector = [];

  for (let j = 0; j < p; j += 1) {
    let sum = 0;
    for (let i = 0; i < n; i += 1) {
      sum += q[i][j] * rhs[i];
    }
    qtb.push(sum);
  }

  const x = solveUpperRankAware(r, qtb);
  return (columnMode ? toColumnMatrix(x) : x) as TB extends ReadonlyVector ? Vector : Matrix;
}
