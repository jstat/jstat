import type { Matrix, ReadonlyMatrix, ReadonlyVector, Vector } from '../../core/types.ts';
import {
  PCA as corePCA,
  QR as coreQR,
  SOR as coreSOR,
  aug as coreAug,
  cholesky as coreCholesky,
  det as coreDet,
  gauss_elimination as coreGaussElimination,
  gauss_jacobi as coreGaussJacobi,
  gauss_jordan as coreGaussJordan,
  gauss_seidel as coreGaussSeidel,
  householder as coreHouseholder,
  inv as coreInv,
  jacobi as coreJacobi,
  lstsq as coreLstsq,
  lu as coreLu,
  triaLowSolve as coreTriaLowSolve,
  triaUpSolve as coreTriaUpSolve,
} from '../../core/linalg/index.ts';
import type { JStatBuilderTarget, JStatInstance } from '../types.ts';
import { toPlainNumericData } from '../helpers.ts';

function attachFactorizationStatics(jStat: JStatBuilderTarget): void {
  function QR(A: ReadonlyMatrix | JStatInstance): [Matrix, Matrix] {
    return coreQR(toPlainNumericData(A, jStat));
  }

  function aug(a: ReadonlyMatrix | JStatInstance, b: ReadonlyMatrix | JStatInstance): Matrix {
    return coreAug(toPlainNumericData(a, jStat), toPlainNumericData(b, jStat));
  }

  function cholesky(A: ReadonlyMatrix | JStatInstance): Matrix {
    return coreCholesky(toPlainNumericData(A, jStat));
  }

  function det(a: ReadonlyMatrix | JStatInstance): number {
    return coreDet(toPlainNumericData(a, jStat));
  }

  function gauss_elimination(
    a: ReadonlyMatrix | JStatInstance,
    b: ReadonlyMatrix | JStatInstance
  ): Vector {
    return coreGaussElimination(toPlainNumericData(a, jStat), toPlainNumericData(b, jStat));
  }

  function gauss_jordan(
    a: ReadonlyMatrix | JStatInstance,
    b: ReadonlyMatrix | JStatInstance
  ): Matrix {
    return coreGaussJordan(toPlainNumericData(a, jStat), toPlainNumericData(b, jStat));
  }

  function householder(a: ReadonlyMatrix | JStatInstance): Matrix {
    return coreHouseholder(toPlainNumericData(a, jStat));
  }

  function inv(a: ReadonlyMatrix | JStatInstance): Matrix {
    return coreInv(toPlainNumericData(a, jStat));
  }

  function lu(A: ReadonlyMatrix | JStatInstance): [Matrix, Matrix] {
    return coreLu(toPlainNumericData(A, jStat));
  }

  jStat.QR = QR;
  jStat.aug = aug;
  jStat.cholesky = cholesky;
  jStat.det = det;
  jStat.gauss_elimination = gauss_elimination;
  jStat.gauss_jordan = gauss_jordan;
  jStat.householder = householder;
  jStat.inv = inv;
  jStat.lu = lu;
}

function attachSolverAndPcaStatics(jStat: JStatBuilderTarget): void {
  function lstsq(A: ReadonlyMatrix | JStatInstance, b: ReadonlyVector): Vector;
  function lstsq(A: ReadonlyMatrix | JStatInstance, b: ReadonlyMatrix | JStatInstance): Matrix;
  function lstsq<TB extends ReadonlyVector | ReadonlyMatrix | JStatInstance>(
    A: ReadonlyMatrix | JStatInstance,
    b: TB
  ): TB extends ReadonlyVector ? Vector : Matrix;
  function lstsq(
    A: ReadonlyMatrix | JStatInstance,
    b: ReadonlyVector | ReadonlyMatrix | JStatInstance
  ): Vector | Matrix {
    return coreLstsq(toPlainNumericData(A, jStat), toPlainNumericData(b, jStat));
  }

  function triaLowSolve(A: ReadonlyMatrix | JStatInstance, b: ReadonlyVector): Vector;
  function triaLowSolve(
    A: ReadonlyMatrix | JStatInstance,
    b: ReadonlyMatrix | JStatInstance
  ): Matrix;
  function triaLowSolve<TB extends ReadonlyVector | ReadonlyMatrix | JStatInstance>(
    A: ReadonlyMatrix | JStatInstance,
    b: TB
  ): TB extends ReadonlyVector ? Vector : Matrix;
  function triaLowSolve(
    A: ReadonlyMatrix | JStatInstance,
    b: ReadonlyVector | ReadonlyMatrix | JStatInstance
  ): Vector | Matrix {
    return coreTriaLowSolve(toPlainNumericData(A, jStat), toPlainNumericData(b, jStat));
  }

  function triaUpSolve(A: ReadonlyMatrix | JStatInstance, b: ReadonlyVector): Vector;
  function triaUpSolve(
    A: ReadonlyMatrix | JStatInstance,
    b: ReadonlyMatrix | JStatInstance
  ): Matrix;
  function triaUpSolve<TB extends ReadonlyVector | ReadonlyMatrix | JStatInstance>(
    A: ReadonlyMatrix | JStatInstance,
    b: TB
  ): TB extends ReadonlyVector ? Vector : Matrix;
  function triaUpSolve(
    A: ReadonlyMatrix | JStatInstance,
    b: ReadonlyVector | ReadonlyMatrix | JStatInstance
  ): Vector | Matrix {
    return coreTriaUpSolve(toPlainNumericData(A, jStat), toPlainNumericData(b, jStat));
  }

  function PCA(X: ReadonlyMatrix | JStatInstance): [Matrix, Vector, Matrix, Matrix] {
    return corePCA(toPlainNumericData(X, jStat));
  }

  function SOR(
    a: ReadonlyMatrix | JStatInstance,
    b: ReadonlyMatrix | JStatInstance,
    x: ReadonlyMatrix | JStatInstance,
    r: number,
    w: number
  ): Matrix {
    return coreSOR(
      toPlainNumericData(a, jStat),
      toPlainNumericData(b, jStat),
      toPlainNumericData(x, jStat),
      r,
      w
    );
  }

  function gauss_jacobi(
    a: ReadonlyMatrix | JStatInstance,
    b: ReadonlyMatrix | JStatInstance,
    x: ReadonlyMatrix | JStatInstance,
    r: number
  ): Matrix {
    return coreGaussJacobi(
      toPlainNumericData(a, jStat),
      toPlainNumericData(b, jStat),
      toPlainNumericData(x, jStat),
      r
    );
  }

  function gauss_seidel(
    a: ReadonlyMatrix | JStatInstance,
    b: ReadonlyMatrix | JStatInstance,
    x: ReadonlyMatrix | JStatInstance,
    r: number
  ): Matrix {
    return coreGaussSeidel(
      toPlainNumericData(a, jStat),
      toPlainNumericData(b, jStat),
      toPlainNumericData(x, jStat),
      r
    );
  }

  function jacobi(a: ReadonlyMatrix | JStatInstance): [Matrix, Vector] {
    return coreJacobi(toPlainNumericData(a, jStat));
  }

  jStat.lstsq = lstsq;
  jStat.triaLowSolve = triaLowSolve;
  jStat.triaUpSolve = triaUpSolve;
  jStat.PCA = PCA;
  jStat.SOR = SOR;
  jStat.gauss_jacobi = gauss_jacobi;
  jStat.gauss_seidel = gauss_seidel;
  jStat.jacobi = jacobi;
}

/**
 * Attaches all 17 static linear-algebra decomposition, solver, and PCA functions to `jStat`
 * (`REQ-015`, `AC-02`).
 */
export function attachLinalgDecompositionStatics(jStat: JStatBuilderTarget): void {
  attachFactorizationStatics(jStat);
  attachSolverAndPcaStatics(jStat);
}
