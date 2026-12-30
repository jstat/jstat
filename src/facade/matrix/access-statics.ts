import type {
  Dimensions,
  Matrix,
  MatrixSliceSpec,
  ReadonlyMatrix,
  ReadonlyNumericData,
  ReadonlyVector,
  SliceBounds,
  Vector,
} from '../../core/types.ts';
import {
  antidiag as coreAntidiag,
  col as coreCol,
  cola as coreCola,
  cols as coreCols,
  diag as coreDiag,
  dimensions as coreDimensions,
  row as coreRow,
  rowa as coreRowa,
  rows as coreRows,
  slice as coreSlice,
  sliceAssign as coreSliceAssign,
} from '../../core/matrix.ts';
import type { JStatBuilderTarget, JStatInstance } from '../types.ts';
import { toPlainNumericData } from '../helpers.ts';

type SliceReturn<TSpec extends MatrixSliceSpec | undefined> = TSpec extends {
  readonly row: number;
  readonly col: number;
}
  ? number
  : TSpec extends { readonly row: number; readonly col?: SliceBounds }
    ? Vector
    : TSpec extends { readonly col: number; readonly row?: SliceBounds }
      ? Vector
      : TSpec extends { readonly row?: SliceBounds; readonly col?: SliceBounds } | undefined
        ? Matrix
        : number | Vector | Matrix;

type SliceAssignValue<TSpec extends MatrixSliceSpec> = TSpec extends {
  readonly row: number;
  readonly col: number;
}
  ? number
  : TSpec extends { readonly row: number; readonly col?: SliceBounds }
    ? ReadonlyVector
    : TSpec extends { readonly col: number; readonly row?: SliceBounds }
      ? ReadonlyVector
      : TSpec extends { readonly row?: SliceBounds; readonly col?: SliceBounds }
        ? ReadonlyNumericData
        : number | ReadonlyNumericData;

type SliceAssignReturn<TSpec extends MatrixSliceSpec> = TSpec extends {
  readonly row: number;
  readonly col: number;
}
  ? number
  : TSpec extends { readonly row: number; readonly col?: SliceBounds }
    ? Matrix
    : TSpec extends { readonly col: number; readonly row?: SliceBounds }
      ? Matrix
      : TSpec extends { readonly row?: SliceBounds; readonly col?: SliceBounds }
        ? Matrix
        : number | Matrix;

/**
 * Attaches the 11 matrix access, dimension, diagonal, and slicing statics onto `jStat`.
 */
export function attachMatrixAccessStatics(jStat: JStatBuilderTarget): void {
  jStat.rows = function rows(arr: ReadonlyNumericData | JStatInstance): number {
    return coreRows(toPlainNumericData(arr, jStat));
  };

  jStat.cols = function cols(arr: ReadonlyNumericData | JStatInstance): number {
    return coreCols(toPlainNumericData(arr, jStat));
  };

  jStat.dimensions = function dimensions(arr: ReadonlyNumericData | JStatInstance): Dimensions {
    return coreDimensions(toPlainNumericData(arr, jStat));
  };

  function rowStatic(arr: ReadonlyMatrix | JStatInstance, index: number): Vector;
  function rowStatic(arr: ReadonlyMatrix | JStatInstance, index: ReadonlyVector): Matrix;
  function rowStatic(
    arr: ReadonlyMatrix | JStatInstance,
    index: number | ReadonlyVector
  ): Vector | Matrix;
  function rowStatic(
    arr: ReadonlyMatrix | JStatInstance,
    index: number | ReadonlyVector
  ): Vector | Matrix {
    return coreRow(toPlainNumericData(arr, jStat), index) as Vector | Matrix;
  }
  jStat.row = rowStatic;

  jStat.rowa = function rowa(arr: ReadonlyMatrix | JStatInstance, i: number): Vector {
    return coreRowa(toPlainNumericData(arr, jStat), i) as Vector;
  };

  jStat.col = function col(
    arr: ReadonlyMatrix | JStatInstance,
    index: number | ReadonlyVector
  ): Matrix {
    return coreCol(toPlainNumericData(arr, jStat), index);
  };

  jStat.cola = function cola(arr: ReadonlyMatrix | JStatInstance, i: number): Vector {
    return coreCola(toPlainNumericData(arr, jStat), i);
  };

  jStat.diag = function diag(arr: ReadonlyMatrix | JStatInstance): Matrix {
    return coreDiag(toPlainNumericData(arr, jStat));
  };

  jStat.antidiag = function antidiag(arr: ReadonlyMatrix | JStatInstance): Matrix {
    return coreAntidiag(toPlainNumericData(arr, jStat));
  };

  jStat.slice = function slice<TSpec extends MatrixSliceSpec | undefined = undefined>(
    list: ReadonlyMatrix | JStatInstance,
    rcSlice?: TSpec
  ): SliceReturn<TSpec> {
    return coreSlice<TSpec>(toPlainNumericData(list, jStat), rcSlice);
  };

  jStat.sliceAssign = function sliceAssign<TSpec extends MatrixSliceSpec>(
    A: Matrix | JStatInstance,
    rcSlice: TSpec,
    B: SliceAssignValue<TSpec>
  ): SliceAssignReturn<TSpec> {
    return coreSliceAssign<TSpec>(toPlainNumericData(A, jStat), rcSlice, B);
  };
}
