/*! jStat v2.0.0 | MIT License */
(function (global, factory) {
    typeof exports === 'object' && typeof module !== 'undefined' ? module.exports = factory() :
    typeof define === 'function' && define.amd ? define(factory) :
    (global = typeof globalThis !== 'undefined' ? globalThis : global || self, global.jStat = factory());
})(this, (function () { 'use strict';

    /**
     * Computes the IEEE-754 power-of-10 scaling radix used by `seq` across `[n, m]`.
     * Preserves bitwise `~~` (`ToInt32`) truncation so `0`, `±Infinity`, and `NaN` yield `1e17`.
     */
    function calcRdx(n, m) {
        const val = n > m ? n : m;
        return Math.pow(10, 17 - ~~(Math.log(val > 0 ? val : -val) * Math.LOG10E));
    }
    /**
     * Returns `true` when `arg` is a standard JavaScript `Array`.
     */
    function isArray(arg) {
        return Array.isArray(arg);
    }
    /**
     * Returns `true` when `arg` is a callable function.
     */
    function isFunction(arg) {
        return typeof arg === 'function';
    }
    /**
     * Returns `true` iff `num` is a finite `number` primitive.
     * Rejects `NaN`, `±Infinity`, numeric strings, boxed numbers, `BigInt`, booleans, and objects.
     */
    function isNumber(num) {
        return typeof num === 'number' && num - num === 0;
    }
    function isReadonlyArray(value) {
        return Array.isArray(value);
    }
    /**
     * Flattens one level of nested arrays into a new flat array without mutating inputs.
     */
    function toVector(arr) {
        const result = [];
        for (let i = 0; i < arr.length; i += 1) {
            const item = arr[i];
            if (isReadonlyArray(item)) {
                for (let j = 0; j < item.length; j += 1) {
                    result.push(item[j]);
                }
            }
            else {
                result.push(item);
            }
        }
        return result;
    }

    /**
     * Invokes a caller-supplied deterministic PRNG callback and returns the next sample.
     */
    function invokeRng(rng) {
        return rng();
    }
    /**
     * Invokes a caller-supplied pure unary callback with one argument.
     */
    function invokeUnary(fn, a) {
        return fn(a);
    }
    /**
     * Invokes a caller-supplied pure binary callback with two arguments.
     */
    function invokeBinary(fn, a, b) {
        return fn(a, b);
    }
    /**
     * Invokes a caller-supplied pure ternary callback with three arguments.
     */
    function invokeTernary(fn, a, b, c) {
        return fn(a, b, c);
    }

    function assertValidArrayLength(len) {
        if (!Number.isInteger(len) || len < 0 || len > 0xffffffff) {
            throw new RangeError('Invalid array length');
        }
    }
    function retZero$1() {
        return 0;
    }
    function retOne() {
        return 1;
    }
    function retIdent(row, col) {
        return row === col ? 1 : 0;
    }
    /**
     * Generates a `rows x cols` matrix by invoking `func(row, col)` in row-major order.
     * Defaults to a square `rows x rows` matrix when the second argument is the generator callback.
     */
    function create(rows, colsOrFunc, func) {
        assertValidArrayLength(rows);
        const isSquare = isFunction(colsOrFunc);
        const cols = isSquare ? rows : colsOrFunc;
        const callback = isSquare ? colsOrFunc : func;
        if (!isFunction(callback)) {
            throw new TypeError('func must be a function');
        }
        if (rows === 0) {
            return [];
        }
        assertValidArrayLength(cols);
        const res = [];
        for (let i = 0; i < rows; i += 1) {
            const row = [];
            for (let j = 0; j < cols; j += 1) {
                row.push(invokeBinary(callback, i, j));
            }
            res.push(row);
        }
        return res;
    }
    /**
     * Generates a `rows x cols` matrix filled with `0`.
     * Defaults to a square `rows x rows` matrix when `cols` is omitted or non-finite.
     */
    function zeros(rows, cols) {
        const effectiveCols = isNumber(cols) ? cols : rows;
        return create(rows, effectiveCols, retZero$1);
    }
    /**
     * Generates a `rows x cols` matrix filled with `1`.
     * Defaults to a square `rows x rows` matrix when `cols` is omitted or non-finite.
     */
    function ones(rows, cols) {
        const effectiveCols = isNumber(cols) ? cols : rows;
        return create(rows, effectiveCols, retOne);
    }
    /**
     * Generates a `rows x cols` matrix of uniform random values drawn from an explicit PRNG
     * in exact row-major order matching 1.x `create(rows, cols, rng)`.
     * Defaults to a square `rows x rows` matrix when the second argument is `rng` or non-finite.
     */
    function rand(rows, colsOrRng, rng) {
        const isSquare = isFunction(colsOrRng);
        const effectiveCols = isSquare ? rows : isNumber(colsOrRng) ? colsOrRng : rows;
        const sampler = isSquare ? colsOrRng : rng;
        if (!isFunction(sampler)) {
            throw new TypeError('rng must be a function');
        }
        return create(rows, effectiveCols, () => invokeRng(sampler));
    }
    /**
     * Generates a `rows x cols` identity matrix (`1` on the main diagonal, `0` elsewhere).
     * Defaults to a square `rows x rows` matrix when `cols` is omitted or non-finite.
     */
    function identity(rows, cols) {
        const effectiveCols = isNumber(cols) ? cols : rows;
        return create(rows, effectiveCols, retIdent);
    }
    /**
     * Constructs a square diagonal matrix with entries from `diagArray` along the main diagonal.
     */
    function diagonal(diagArray) {
        const size = diagArray.length;
        return create(size, size, (row, col) => (row === col ? diagArray[row] : 0));
    }
    /**
     * Generates an evenly spaced sequence of `length` values across `[min, max]` using
     * `calcRdx` IEEE-754 compensation, optionally transformed by `func(value, index)`.
     */
    function seq(min, max, length, ...rest) {
        const func = rest[0];
        const hival = calcRdx(min, max);
        const step = (max * hival - min * hival) / ((length - 1) * hival);
        let current = min;
        if (isFunction(func)) {
            const mapped = [];
            for (let cnt = 0; current <= max && cnt < length; cnt += 1) {
                mapped.push(invokeBinary(func, current, cnt));
                current = (min * hival + step * hival * (cnt + 1)) / hival;
            }
            return mapped;
        }
        const raw = [];
        for (let cnt = 0; current <= max && cnt < length; cnt += 1) {
            raw.push(current);
            current = (min * hival + step * hival * (cnt + 1)) / hival;
        }
        return raw;
    }
    /**
     * Generates an arithmetic progression over `[0, start)` (1-arg) or `[start, end)` (2/3-arg).
     * Falsy or omitted `step` (including `0` and `NaN`) defaults to `1`, matching 1.x behavior.
     */
    function arange(start, end, step) {
        const effectiveStep = step || 1;
        const from = end === undefined ? 0 : start;
        const to = end === undefined ? start : end;
        if (from === to) {
            return [];
        }
        if (from < to && effectiveStep < 0) {
            return [];
        }
        if (from > to && effectiveStep > 0) {
            return [];
        }
        const res = [];
        if (effectiveStep > 0) {
            let current = from;
            while (current < to) {
                const next = current + effectiveStep;
                if (next <= current) {
                    throw new RangeError('arange step does not advance range');
                }
                res.push(current);
                current = next;
            }
        }
        else {
            let current = from;
            while (current > to) {
                const next = current + effectiveStep;
                if (next >= current) {
                    throw new RangeError('arange step does not advance range');
                }
                res.push(current);
                current = next;
            }
        }
        return res;
    }

    function retZero() {
        return 0;
    }
    function isReadonlyMatrix$3(arr) {
        return arr.length > 0 && isArray(arr[0]);
    }
    function isMutableMatrix(arr) {
        return arr.length > 0 && isArray(arr[0]);
    }
    /**
     * Transposes a 1D vector or 2D matrix without mutating the input.
     * Safely guards empty arrays (`[] -> []`) without indexing `arr[0]`.
     */
    function transpose(arr) {
        if (arr.length === 0) {
            return [];
        }
        const matrix = isReadonlyMatrix$3(arr) ? arr : [arr];
        const rows = matrix.length;
        const cols = matrix[0].length;
        const res = [];
        for (let i = 0; i < cols; i += 1) {
            const colArr = [];
            for (let j = 0; j < rows; j += 1) {
                colArr.push(matrix[j][i]);
            }
            res.push(colArr);
        }
        return res.length === 1 ? res[0] : res;
    }
    /**
     * Maps `func(value, row, col)` across a 1D vector or 2D matrix.
     * Returns a new array by default, or mutates entries in place when `toAlter` is `true`,
     * preserving 1.x single-row unwrapping (`res.length === 1 ? res[0] : res`).
     */
    function map(arr, func, toAlter) {
        if (arr.length === 0) {
            return (toAlter ? arr : []);
        }
        if (toAlter) {
            const mut = arr;
            const numFn = func;
            const rows = isMutableMatrix(mut) ? mut : [mut];
            const nrow = rows.length;
            const ncol = rows[0].length;
            for (let r = 0; r < nrow; r += 1) {
                const targetRow = rows[r];
                for (let c = 0; c < ncol; c += 1) {
                    targetRow.splice(c, 1, invokeTernary(numFn, targetRow[c], r, c));
                }
            }
            return (nrow === 1 ? rows[0] : rows);
        }
        const cb = func;
        const rows = isReadonlyMatrix$3(arr) ? arr : [arr];
        const nrow = rows.length;
        const ncol = rows[0].length;
        const res = [];
        for (let r = 0; r < nrow; r += 1) {
            const sourceRow = rows[r];
            const outRow = [];
            for (let c = 0; c < ncol; c += 1) {
                outRow.push(invokeTernary(cb, sourceRow[c], r, c));
            }
            res.push(outRow);
        }
        return (res.length === 1 ? res[0] : res);
    }
    /**
     * Cumulatively combines elements along each row of a 1D vector or 2D matrix via `func(acc, val)`.
     * Returns a new array by default, or mutates entries in place when `toAlter` is `true`,
     * preserving 1.x single-row unwrapping (`res.length === 1 ? res[0] : res`).
     */
    function cumreduce(arr, func, toAlter) {
        if (arr.length === 0) {
            return toAlter ? arr : [];
        }
        if (toAlter) {
            const mut = arr;
            const rows = isMutableMatrix(mut) ? mut : [mut];
            const nrow = rows.length;
            const ncol = rows[0].length;
            for (let r = 0; r < nrow; r += 1) {
                const targetRow = rows[r];
                for (let c = 1; c < ncol; c += 1) {
                    targetRow.splice(c, 1, invokeBinary(func, targetRow[c - 1], targetRow[c]));
                }
            }
            return nrow === 1 ? rows[0] : rows;
        }
        const rows = isReadonlyMatrix$3(arr) ? arr : [arr];
        const nrow = rows.length;
        const ncol = rows[0].length;
        const res = [];
        for (let r = 0; r < nrow; r += 1) {
            const sourceRow = rows[r];
            const outRow = [];
            if (ncol > 0) {
                let acc = sourceRow[0];
                outRow.push(acc);
                for (let c = 1; c < ncol; c += 1) {
                    acc = invokeBinary(func, acc, sourceRow[c]);
                    outRow.push(acc);
                }
            }
            res.push(outRow);
        }
        return res.length === 1 ? res[0] : res;
    }
    /**
     * Destructively maps `func(value, row, col)` over a vector or matrix in place.
     */
    function alter(arr, func) {
        return map(arr, func, true);
    }
    /**
     * Returns an independent deep copy of a 2D matrix or shallow copy of a 1D vector.
     */
    function copy(arr) {
        if (arr.length === 0) {
            return [];
        }
        if (isReadonlyMatrix$3(arr)) {
            const res = [];
            for (let r = 0; r < arr.length; r += 1) {
                const sourceRow = arr[r];
                const outRow = [];
                for (let c = 0; c < sourceRow.length; c += 1) {
                    outRow.push(sourceRow[c]);
                }
                res.push(outRow);
            }
            return res;
        }
        const res = [];
        for (let i = 0; i < arr.length; i += 1) {
            res.push(arr[i]);
        }
        return res;
    }
    /**
     * Returns `true` when `arr` is a square symmetric matrix (`arr[j][i] === arr[i][j]`).
     * Safely handles empty arrays (`[] -> true`), non-square matrices, and jagged rows.
     */
    function symmetric(arr) {
        const size = arr.length;
        if (size === 0) {
            return true;
        }
        if (!isArray(arr[0]) || arr[0].length !== size) {
            return false;
        }
        for (let r = 1; r < size; r += 1) {
            if (!isArray(arr[r]) || arr[r].length !== size) {
                return false;
            }
        }
        for (let r = 0; r < size; r += 1) {
            for (let c = r; c < size; c += 1) {
                if (arr[c][r] !== arr[r][c]) {
                    return false;
                }
            }
        }
        return true;
    }
    /**
     * Sets all elements of a vector or matrix to `0` in place.
     */
    function clear(arr) {
        return alter(arr, retZero);
    }

    function isReadonlyMatrix$2(arr) {
        return arr.length > 0 && isArray(arr[0]);
    }
    function isIndexArray(index) {
        return isArray(index);
    }
    function getSliceBounds(spec) {
        if (typeof spec === 'object' && spec !== null) {
            return spec;
        }
        return {};
    }
    function isEmptyBounds(bounds) {
        return bounds.start === undefined && bounds.end === undefined && bounds.step === undefined;
    }
    function sliceAxis(list, bounds) {
        const length = list.length;
        const rawStart = bounds.start || 0;
        const rawEnd = bounds.end || length;
        const from = rawStart >= 0 ? rawStart : length + rawStart;
        const to = rawEnd >= 0 ? rawEnd : length + rawEnd;
        const effectiveStep = bounds.step || 1;
        const indices = arange(from, to, effectiveStep);
        const res = [];
        for (let i = 0; i < indices.length; i += 1) {
            res.push(list[indices[i]]);
        }
        return res;
    }
    function resolveAssignIndices(bounds, dimLen) {
        const start = bounds.start || 0;
        const end = bounds.end || dimLen;
        const step = bounds.step || 1;
        return arange(start, Math.min(dimLen, end), step);
    }
    function setCell$2(targetRow, colIndex, value) {
        const len = targetRow.length;
        if (Number.isInteger(colIndex) && colIndex >= 0 && colIndex < len) {
            targetRow.splice(colIndex, 1, value);
        }
    }
    /**
     * Returns the row count of a matrix or vector, defaulting to `1` when empty.
     */
    function rows(arr) {
        return arr.length || 1;
    }
    /**
     * Returns the column count of a matrix, guarding empty arrays and non-array first elements
     * to return fallback `1` without throwing `TypeError` (REQ-027 / `V2-MAT-COLS-EMPTY`).
     */
    function cols(arr) {
        if (!isReadonlyMatrix$2(arr)) {
            return 1;
        }
        return arr[0].length || 1;
    }
    /**
     * Returns `{ rows, cols }` dimensions for a matrix or vector.
     */
    function dimensions(arr) {
        return {
            rows: rows(arr),
            cols: cols(arr),
        };
    }
    /**
     * Extracts a single row vector by numeric index, or a sub-matrix of selected rows
     * when `index` is an array of row indices.
     */
    function row(arr, index) {
        if (isIndexArray(index)) {
            const res = [];
            for (let k = 0; k < index.length; k += 1) {
                res.push(arr[index[k]]);
            }
            return res;
        }
        const rowIndex = index;
        return arr[rowIndex];
    }
    /**
     * Returns the specified row `i` of a matrix as a flat vector.
     */
    function rowa(arr, i) {
        return arr[i];
    }
    /**
     * Extracts a single column as an `arr.length x 1` matrix for numeric `index`,
     * or an `arr.length x index.length` sub-matrix when `index` is an array of column indices.
     */
    function col(arr, index) {
        if (isIndexArray(index)) {
            const submat = [];
            for (let r = 0; r < arr.length; r += 1) {
                const sourceRow = arr[r];
                const outRow = [];
                for (let c = 0; c < index.length; c += 1) {
                    outRow.push(sourceRow[index[c]]);
                }
                submat.push(outRow);
            }
            return submat;
        }
        const column = [];
        for (let r = 0; r < arr.length; r += 1) {
            column.push([arr[r][index]]);
        }
        return column;
    }
    /**
     * Returns the specified column `i` of a matrix as a flat vector.
     */
    function cola(arr, i) {
        const res = [];
        for (let r = 0; r < arr.length; r += 1) {
            res.push(arr[r][i]);
        }
        return res;
    }
    /**
     * Extracts the main diagonal as an `nrow x 1` column matrix, guarding empty `[]` safely.
     */
    function diag(arr) {
        const nrow = arr.length;
        if (nrow === 0) {
            return [];
        }
        const res = [];
        for (let r = 0; r < nrow; r += 1) {
            res.push([arr[r][r]]);
        }
        return res;
    }
    /**
     * Extracts the anti-diagonal as an `nrow x 1` column matrix (`[[arr[i][nrow - 1 - i]], ...]`),
     * guarding empty `[]` safely and avoiding 1.x's `rows - 1` off-by-one allocation (REQ-027).
     */
    function antidiag(arr) {
        const nrow = arr.length;
        if (nrow === 0) {
            return [];
        }
        const res = [];
        for (let i = 0; i < nrow; i += 1) {
            res.push([arr[i][nrow - 1 - i]]);
        }
        return res;
    }
    function computeSlice(list, rcSlice) {
        if (!rcSlice) {
            return copy(list);
        }
        const rowSpec = rcSlice.row;
        const colSpec = rcSlice.col;
        if (isNumber(rowSpec)) {
            if (isNumber(colSpec)) {
                return list[rowSpec][colSpec];
            }
            const selectedRow = rowa(list, rowSpec);
            const colBounds = getSliceBounds(colSpec);
            return isEmptyBounds(colBounds)
                ? copy(selectedRow)
                : sliceAxis(selectedRow, colBounds);
        }
        if (isNumber(colSpec)) {
            const selectedCol = cola(list, colSpec);
            const rowBounds = getSliceBounds(rowSpec);
            return isEmptyBounds(rowBounds) ? selectedCol : sliceAxis(selectedCol, rowBounds);
        }
        const rowBounds = getSliceBounds(rowSpec);
        const colBounds = getSliceBounds(colSpec);
        if (isEmptyBounds(rowBounds) && isEmptyBounds(colBounds)) {
            return copy(list);
        }
        const selectedRows = isEmptyBounds(rowBounds)
            ? list
            : sliceAxis(list, rowBounds);
        const colEmpty = isEmptyBounds(colBounds);
        const res = [];
        for (let i = 0; i < selectedRows.length; i += 1) {
            const sourceRow = selectedRows[i];
            if (colEmpty) {
                res.push(copy(sourceRow));
            }
            else {
                res.push(sliceAxis(sourceRow, colBounds));
            }
        }
        return res;
    }
    function applySliceAssign(A, rcSlice, B) {
        if (A.length === 0) {
            throw new TypeError("Cannot read properties of undefined (reading 'length')");
        }
        const rowSpec = rcSlice.row;
        const colSpec = rcSlice.col;
        if (isNumber(rowSpec)) {
            if (isNumber(colSpec)) {
                const scalar = B;
                setCell$2(A[rowSpec], colSpec, scalar);
                return scalar;
            }
            const nl = resolveAssignIndices(getSliceBounds(colSpec), A[0].length);
            const targetRow = A[rowSpec];
            const bVec = B;
            for (let i = 0; i < nl.length; i += 1) {
                setCell$2(targetRow, nl[i], bVec[i]);
            }
            return A;
        }
        if (isNumber(colSpec)) {
            const ml = resolveAssignIndices(getSliceBounds(rowSpec), A.length);
            const bVec = B;
            for (let j = 0; j < ml.length; j += 1) {
                setCell$2(A[ml[j]], colSpec, bVec[j]);
            }
            return A;
        }
        const bData = B;
        if (bData.length === 0) {
            throw new TypeError("Cannot read properties of undefined (reading 'length')");
        }
        const sourceRows = isArray(bData[0])
            ? bData
            : [bData];
        const ml = resolveAssignIndices(getSliceBounds(rowSpec), A.length);
        const nl = resolveAssignIndices(getSliceBounds(colSpec), A[0].length);
        for (let i = 0; i < ml.length; i += 1) {
            const targetRow = A[ml[i]];
            const sourceRow = sourceRows[i];
            for (let j = 0; j < nl.length; j += 1) {
                setCell$2(targetRow, nl[j], sourceRow[j]);
            }
        }
        return A;
    }
    /**
     * Extracts a scalar cell, 1D row/column slice, or 2D sub-matrix using NumPy-style slice bounds.
     * Always returns independent array copies for non-scalar results and never mutates inputs.
     */
    function slice(list, rcSlice) {
        return computeSlice(list, rcSlice);
    }
    /**
     * Mutates a target matrix `A` in place at the cells selected by `rcSlice` without mutating
     * the caller's `rcSlice` specification. Returns the assigned scalar `B` for scalar cell
     * assignments and `A` for row, column, and 2D range assignments.
     */
    function sliceAssign(A, rcSlice, B) {
        return applySliceAssign(A, rcSlice, B);
    }

    /**
     * Returns `true` when `value` is an instance created by the given `jStat` constructor.
     */
    function isJStatInstance(value, ctor) {
        return value instanceof ctor;
    }
    /**
     * Extracts `[inst[0], ..., inst[inst.length - 1]]` preserving exact row references so
     * in-place operations (`alter`, `clear`, `toAlter = true`) mutate instance rows directly.
     */
    function toRowMatrix(inst) {
        const rows = [];
        for (let i = 0; i < inst.length; i += 1) {
            rows.push(inst[i]);
        }
        return rows;
    }
    function toPlainNumericData(value, ctor) {
        return isJStatInstance(value, ctor) ? toRowMatrix(value) : value;
    }
    /**
     * Flattens all rows of a `JStatInstance` into a fresh 1D numeric vector (`ADR-003`)
     * without mutating the instance's row arrays.
     */
    function flattenInstance(inst) {
        const flat = [];
        for (let i = 0; i < inst.length; i += 1) {
            const row = inst[i];
            if (Array.isArray(row)) {
                for (let j = 0; j < row.length; j += 1) {
                    flat.push(row[j]);
                }
            }
        }
        return flat;
    }
    /**
     * Defers evaluation of `compute()` onto a timer, invoking `callback.call(context, result)`
     * asynchronously while synchronously returning `context` for method chaining.
     */
    function scheduleDeferred(context, callback, compute, delayMs) {
        if (delayMs === undefined) {
            setTimeout(() => {
                callback.call(context, compute());
            });
        }
        else {
            setTimeout(() => {
                callback.call(context, compute());
            }, delayMs);
        }
        return context;
    }
    /**
     * Reads `jstat._random_fn` dynamically at call time so `setRandom()` and direct
     * `_random_fn` assignments take effect immediately across all samplers (`AC-06`).
     */
    function getActiveRandomFn(jstat) {
        return jstat._random_fn;
    }

    function assertRandomFn(fn) {
        if (typeof fn !== 'function') {
            throw new TypeError('fn is not a function');
        }
        return fn;
    }
    function copyOwnProperties(target, source) {
        if (source === null || (typeof source !== 'object' && typeof source !== 'function')) {
            return;
        }
        const srcRecord = source;
        for (const key in srcRecord) {
            if (Object.prototype.hasOwnProperty.call(srcRecord, key)) {
                if (key === '__proto__') {
                    Object.defineProperty(target, key, {
                        value: srcRecord[key],
                        writable: true,
                        enumerable: true,
                        configurable: true,
                    });
                }
                else {
                    target[key] = srcRecord[key];
                }
            }
        }
    }
    function extractTargetData(target) {
        return Array.isArray(target) ? target : toRowMatrix(target);
    }
    function assignMappedMatrix(target, mapped) {
        if (mapped.length > 0 && isArray(mapped[0])) {
            const rows = mapped;
            for (let i = 0; i < rows.length; i += 1) {
                target[i] = rows[i];
            }
            target.length = rows.length;
            return;
        }
        target[0] = mapped;
        target.length = 1;
    }
    /**
     * Creates a fresh, isolated callable & constructable `jStat` facade foundation with `_init`,
     * core array-like prototype methods, `utils`, dynamic `_random_fn` / `setRandom`, and
     * own-property-only ES2020 `extend` (`REQ-009`, `REQ-010`, `REQ-011`, `REQ-027`, `REQ-038`).
     */
    function createBaseJStat() {
        function jStat(...args) {
            return new base._init(args);
        }
        const base = jStat;
        function _init(args) {
            const argCount = args ? args.length : 0;
            const first = argCount > 0 && args ? args[0] : undefined;
            const second = argCount > 1 && args ? args[1] : undefined;
            if (isArray(first)) {
                if (first.length > 0 && isArray(first[0])) {
                    if (isFunction(second)) {
                        const mapped = map(first, second);
                        assignMappedMatrix(this, mapped);
                    }
                    else {
                        const rows = first;
                        for (let i = 0; i < rows.length; i += 1) {
                            this[i] = rows[i];
                        }
                        this.length = rows.length;
                    }
                }
                else {
                    this[0] = isFunction(second)
                        ? map(first, second)
                        : first;
                    this.length = 1;
                }
            }
            else if (isNumber(first)) {
                const max = argCount > 1 && args ? args[1] : NaN;
                const length = argCount > 2 && args ? args[2] : NaN;
                const fourth = argCount > 3 && args ? args[3] : undefined;
                this[0] = isFunction(fourth)
                    ? seq(first, max, length, fourth)
                    : seq(first, max, length);
                this.length = 1;
            }
            else if (isJStatInstance(first, base)) {
                return base(first.toArray());
            }
            else {
                this[0] = [];
                this.length = 1;
            }
            return this;
        }
        const proto = jStat.prototype;
        proto.length = 0;
        proto.push = Array.prototype.push;
        proto.sort = Array.prototype.sort;
        proto.splice = Array.prototype.splice;
        proto.slice = Array.prototype.slice;
        proto.toArray = function toArray() {
            const rows = Array.prototype.slice.call(this);
            return this.length > 1 ? rows : rows[0];
        };
        proto.map = function mapInstance(func, toAlter) {
            const data = extractTargetData(this);
            const result = toAlter ? map(data, func, true) : map(data, func, false);
            return base(result);
        };
        proto.cumreduce = function cumreduceInstance(func, toAlter) {
            const data = extractTargetData(this);
            const result = toAlter ? cumreduce(data, func, true) : cumreduce(data, func, false);
            return base(result);
        };
        proto.alter = function alterInstance(func) {
            alter(extractTargetData(this), func);
            return this;
        };
        const initCtor = _init;
        initCtor.prototype = proto;
        initCtor.constructor = base;
        base._init = initCtor;
        base.fn = proto;
        base.jStat = base;
        base.utils = {
            calcRdx,
            isArray,
            isFunction,
            isNumber,
            toVector,
        };
        base._random_fn = Math.random;
        base.setRandom = function setRandom(fn) {
            base._random_fn = assertRandomFn(fn);
        };
        base.extend = function extend(...args) {
            if (args.length === 0) {
                return undefined;
            }
            if (args.length === 1) {
                copyOwnProperties(base, args[0]);
                return this;
            }
            const target = args[0];
            for (let i = 1; i < args.length; i += 1) {
                copyOwnProperties(target, args[i]);
            }
            return target;
        };
        return base;
    }

    /**
     * Generates a `rows x cols` matrix of uniform random draws using `jStat._random_fn`
     * read dynamically at call time (`AC-06` / `ADR-006`).
     */
    function sampleRandMatrix(jStat, rows, cols) {
        const rng = getActiveRandomFn(jStat);
        return isNumber(cols) ? rand(rows, cols, rng) : rand(rows, rng);
    }
    /**
     * Attaches the 15 matrix creation, sequence, and transform statics onto `jStat`.
     */
    function attachMatrixCreateTransformStatics(jStat) {
        jStat.create = create;
        jStat.zeros = zeros;
        jStat.ones = ones;
        jStat.identity = identity;
        jStat.diagonal = diagonal;
        jStat.arange = arange;
        jStat.seq = seq;
        jStat.rand = function rand(rows, cols) {
            return sampleRandMatrix(jStat, rows, cols);
        };
        jStat.transpose = function transpose$1(arr) {
            return transpose(toPlainNumericData(arr, jStat));
        };
        function mapStatic(arr, func, toAlter) {
            if (toAlter) {
                const mutable = toPlainNumericData(arr, jStat);
                return map(mutable, func, true);
            }
            return map(toPlainNumericData(arr, jStat), func, false);
        }
        jStat.map = mapStatic;
        function cumreduceStatic(arr, func, toAlter) {
            if (toAlter) {
                const mutable = toPlainNumericData(arr, jStat);
                return cumreduce(mutable, func, true);
            }
            return cumreduce(toPlainNumericData(arr, jStat), func, false);
        }
        jStat.cumreduce = cumreduceStatic;
        jStat.alter = function alter$1(arr, func) {
            return alter(toPlainNumericData(arr, jStat), func);
        };
        jStat.copy = function copy$1(arr) {
            return copy(toPlainNumericData(arr, jStat));
        };
        jStat.symmetric = function symmetric$1(arr) {
            return symmetric(toPlainNumericData(arr, jStat));
        };
        jStat.clear = function clear$1(arr) {
            return clear(toPlainNumericData(arr, jStat));
        };
    }

    /**
     * Attaches the 11 matrix access, dimension, diagonal, and slicing statics onto `jStat`.
     */
    function attachMatrixAccessStatics(jStat) {
        jStat.rows = function rows$1(arr) {
            return rows(toPlainNumericData(arr, jStat));
        };
        jStat.cols = function cols$1(arr) {
            return cols(toPlainNumericData(arr, jStat));
        };
        jStat.dimensions = function dimensions$1(arr) {
            return dimensions(toPlainNumericData(arr, jStat));
        };
        function rowStatic(arr, index) {
            return row(toPlainNumericData(arr, jStat), index);
        }
        jStat.row = rowStatic;
        jStat.rowa = function rowa$1(arr, i) {
            return rowa(toPlainNumericData(arr, jStat), i);
        };
        jStat.col = function col$1(arr, index) {
            return col(toPlainNumericData(arr, jStat), index);
        };
        jStat.cola = function cola$1(arr, i) {
            return cola(toPlainNumericData(arr, jStat), i);
        };
        jStat.diag = function diag$1(arr) {
            return diag(toPlainNumericData(arr, jStat));
        };
        jStat.antidiag = function antidiag$1(arr) {
            return antidiag(toPlainNumericData(arr, jStat));
        };
        jStat.slice = function slice$1(list, rcSlice) {
            return slice(toPlainNumericData(list, jStat), rcSlice);
        };
        jStat.sliceAssign = function sliceAssign$1(A, rcSlice, B) {
            return sliceAssign(toPlainNumericData(A, jStat), rcSlice, B);
        };
    }

    function createDeferredInstanceMethod(jStat, op) {
        function method(cb) {
            if (typeof cb === 'function') {
                return scheduleDeferred(this, cb, () => jStat(op(toPlainNumericData(this, jStat))));
            }
            return jStat(op(toPlainNumericData(this, jStat)));
        }
        return method;
    }
    function createDeferredScalarMethod(jStat, op) {
        function method(cb) {
            if (typeof cb === 'function') {
                return scheduleDeferred(this, cb, () => op(toPlainNumericData(this, jStat)));
            }
            return op(toPlainNumericData(this, jStat));
        }
        return method;
    }
    function createIndexedInstanceMethod(jStat, op) {
        function method(index, cb) {
            if (typeof cb === 'function') {
                return scheduleDeferred(this, cb, () => jStat(op(toPlainNumericData(this, jStat), index)));
            }
            return jStat(op(toPlainNumericData(this, jStat), index));
        }
        return method;
    }
    /**
     * Attaches all 15 matrix prototype methods (10 deferred-capable operations + 5 factory shortcuts)
     * onto `jStat.prototype` (`jStat.fn`).
     */
    function attachMatrixPrototype(jStat) {
        const proto = jStat.prototype;
        proto.transpose = createDeferredInstanceMethod(jStat, transpose);
        proto.clear = createDeferredInstanceMethod(jStat, clear);
        proto.diag = createDeferredInstanceMethod(jStat, diag);
        proto.antidiag = createDeferredInstanceMethod(jStat, antidiag);
        proto.symmetric = createDeferredScalarMethod(jStat, symmetric);
        proto.rows = createDeferredScalarMethod(jStat, rows);
        proto.cols = createDeferredScalarMethod(jStat, cols);
        proto.dimensions = createDeferredScalarMethod(jStat, dimensions);
        proto.row = createIndexedInstanceMethod(jStat, row);
        proto.col = createIndexedInstanceMethod(jStat, col);
        function createProto(rows, colsOrFunc, func) {
            return jStat(create(rows, colsOrFunc, func));
        }
        proto.create = createProto;
        proto.zeros = function zeros$1(rows, cols) {
            return jStat(zeros(rows, cols));
        };
        proto.ones = function ones$1(rows, cols) {
            return jStat(ones(rows, cols));
        };
        proto.rand = function rand(rows, cols) {
            return jStat(sampleRandMatrix(jStat, rows, cols));
        };
        proto.identity = function identity$1(rows, cols) {
            return jStat(identity(rows, cols));
        };
    }

    const ERF_COF = [
        -1.3026537197817094, 6.419697923564902e-1, 1.9476473204185836e-2, -0.00956151478680863,
        -946595344482036e-18, 3.66839497852761e-4, 4.2523324806907e-5, -20278578112534e-18,
        -1624290004647e-18, 1.30365583558e-6, 1.5626441722e-8, -8.5238095915e-8, 6.529054439e-9,
        5.059343495e-9, -991364156e-18, -227365122e-18, 9.6467911e-11, 2.394038e-12, -6886027e-18,
        8.94487e-13, 3.13092e-13, -112708e-18, 3.81e-16, 7.106e-15, -1523e-18, -94e-18, 1.21e-16,
        -28e-18,
    ];
    const TWO_OVER_SQRT_PI$1 = 2 / Math.sqrt(Math.PI);
    const HALF_LN_PI$1 = 0.5 * Math.log(Math.PI);
    function logErfcxPositive(absX) {
        if (absX === 0) {
            return 0;
        }
        if (!Number.isFinite(absX)) {
            return -Infinity;
        }
        const t = 2 / (2 + absX);
        const ty = 4 * t - 2;
        let d = 0;
        let dd = 0;
        for (let j = ERF_COF.length - 1; j > 0; j -= 1) {
            const tmp = d;
            d = ty * d - dd + ERF_COF[j];
            dd = tmp;
        }
        return Math.log(t) + 0.5 * (ERF_COF[0] + ty * d) - dd;
    }
    function erfcPositive(absX) {
        if (absX === 0) {
            return 1;
        }
        if (!Number.isFinite(absX)) {
            return 0;
        }
        const t = 2 / (2 + absX);
        const ty = 4 * t - 2;
        let d = 0;
        let dd = 0;
        for (let j = ERF_COF.length - 1; j > 0; j -= 1) {
            const tmp = d;
            d = ty * d - dd + ERF_COF[j];
            dd = tmp;
        }
        return t * Math.exp(-absX * absX + 0.5 * (ERF_COF[0] + ty * d) - dd);
    }
    /**
     * Evaluates the Gauss error function `erf(x)` via a 28-term Chebyshev rational approximation.
     */
    function erf(x) {
        if (Number.isNaN(x)) {
            return NaN;
        }
        if (x === 0) {
            return 0;
        }
        const isneg = x < 0;
        const res = erfcPositive(isneg ? -x : x);
        return isneg ? res - 1 : 1 - res;
    }
    /**
     * Evaluates the complementary error function `erfc(x) = 1 - erf(x)` directly in the right tail
     * to avoid catastrophic cancellation when `x > 0`.
     */
    function erfc(x) {
        if (Number.isNaN(x)) {
            return NaN;
        }
        if (x === 0) {
            return 1;
        }
        return x > 0 ? erfcPositive(x) : 2 - erfcPositive(-x);
    }
    /**
     * Evaluates the inverse complementary error function `erfc(x) = p`.
     * Clamps `p <= 0` to `100` and `p >= 2` to `-100`.
     */
    function erfcinv(p) {
        if (Number.isNaN(p)) {
            return NaN;
        }
        if (p >= 2) {
            return -100;
        }
        if (p <= 0) {
            return 100;
        }
        if (p === 1) {
            return 0;
        }
        const pp = p < 1 ? p : 2 - p;
        let x;
        if (pp >= 1e-6) {
            const t = Math.sqrt(-2 * Math.log(pp / 2));
            x = -0.7071067811865475 * ((2.30753 + t * 0.27061) / (1 + t * (0.99229 + t * 0.04481)) - t);
            for (let j = 0; j < 16; j += 1) {
                const err = erfcPositive(x) - pp;
                const step = err / (TWO_OVER_SQRT_PI$1 * Math.exp(-x * x) - x * err);
                x += step;
                if (Math.abs(step) <= 1e-15 * Math.max(1, Math.abs(x))) {
                    break;
                }
            }
        }
        else {
            const logPp = Math.log(pp);
            const s = -logPp - HALF_LN_PI$1;
            x = Math.sqrt(Math.max(1e-12, s - 0.5 * Math.log(Math.max(1, s))));
            for (let j = 0; j < 16; j += 1) {
                const lex = logErfcxPositive(x);
                const ex = Math.exp(lex);
                const g = -x * x + lex - logPp;
                const gp = -TWO_OVER_SQRT_PI$1 / ex;
                const u = g / gp;
                const step = u / (1 + 0.5 * u * (2 * x + gp));
                x -= step;
                if (Math.abs(step) <= 1e-15 * Math.max(1, Math.abs(x))) {
                    break;
                }
            }
        }
        return p < 1 ? x : -x;
    }

    const LANCZOS_G = 7;
    const LANCZOS_P = [
        0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
        -176.6150291621406, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
        1.5056327351493116e-7,
    ];
    const SQRT_2PI$3 = Math.sqrt(2 * Math.PI);
    const EXACT_FACTORIALS = [
        1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880, 3628800, 39916800, 479001600, 6227020800,
        87178291200, 1307674368000, 20922789888000, 355687428096000, 6402373705728000, 121645100408832000,
        2432902008176640000, 51090942171709440000, 1124000727777607680000,
    ];
    const LOGGAM_A = [
        8.333333333333333e-2, -0.002777777777777778, 7.936507936507937e-4, -5952380952380952e-19,
        8.417508417508418e-4, -0.001917526917526918, 6.41025641025641e-3, -0.02955065359477124,
        1.796443723688307e-1, -1.3924322169059,
    ];
    function gammalnLanczos(x) {
        const z = x - 1;
        let ser = LANCZOS_P[0];
        for (let i = 1; i < LANCZOS_P.length; i += 1) {
            ser += LANCZOS_P[i] / (z + i);
        }
        const t = z + LANCZOS_G + 0.5;
        return Math.log(SQRT_2PI$3 * ser) + (z + 0.5) * Math.log(t) - t;
    }
    /**
     * Evaluates the natural logarithm of the gamma function `ln(Gamma(x))` via the 9-term Lanczos (`g = 7`) approximation.
     */
    function gammaln(x) {
        if (x === 1 || x === 2) {
            return 0;
        }
        if (x < 0.5 && x > 0) {
            return gammalnLanczos(x + 1) - Math.log(x);
        }
        return gammalnLanczos(x);
    }
    /**
     * Evaluates `ln(Gamma(x))` via the SPECFUN Stirling/Bernoulli asymptotic expansion (used by Poisson sampling).
     */
    function loggam(x) {
        if (x === 1 || x === 2) {
            return 0;
        }
        let x0 = x;
        let n = 0;
        if (x <= 7 && Number.isFinite(x)) {
            n = Math.floor(7 - x);
            x0 = x + n;
        }
        const x2 = 1 / (x0 * x0);
        const xp = 2 * Math.PI;
        let gl0 = LOGGAM_A[9];
        for (let k = 8; k >= 0; k -= 1) {
            gl0 *= x2;
            gl0 += LOGGAM_A[k];
        }
        let gl = gl0 / x0 + 0.5 * Math.log(xp) + (x0 - 0.5) * Math.log(x0) - x0;
        if (x <= 7 && Number.isFinite(x)) {
            for (let k = n - 1; k >= 0; k -= 1) {
                gl -= Math.log(x + k);
            }
        }
        return gl;
    }
    function gammafnPositive(x) {
        if (x >= 1 && x <= 23 && Number.isInteger(x)) {
            return EXACT_FACTORIALS[x - 1];
        }
        if (x < 0.5) {
            return gammafnPositive(x + 1) / x;
        }
        const z = x - 1;
        let ser = LANCZOS_P[0];
        for (let i = 1; i < LANCZOS_P.length; i += 1) {
            ser += LANCZOS_P[i] / (z + i);
        }
        const t = z + LANCZOS_G + 0.5;
        if (x > 140) {
            const halfPow = Math.pow(t, 0.5 * (z + 0.5));
            return halfPow * Math.exp(-t) * (SQRT_2PI$3 * ser) * halfPow;
        }
        return SQRT_2PI$3 * ser * Math.pow(t, z + 0.5) * Math.exp(-t);
    }
    /**
     * Evaluates the gamma function `Gamma(x)` using exact factorials on `1..23`, 9-term Lanczos (`g = 7`),
     * and Euler's reflection formula with reduced-angle sine for `x < 0`.
     * Overflows to `Infinity` at and above `171.6243769536076`.
     */
    function gammafn(x) {
        if (Number.isNaN(x)) {
            return NaN;
        }
        if (x >= 171.6243769536076) {
            return Infinity;
        }
        if (x <= 0) {
            if (x === 0) {
                return 1 / x;
            }
            if (!Number.isFinite(x)) {
                return NaN;
            }
            const k = Math.round(x);
            const r = x - k;
            if (r === 0) {
                return NaN;
            }
            const sign = Math.abs(k) % 2 === 0 ? 1 : -1;
            const denomSin = sign * Math.sin(Math.PI * r);
            const reflected = 1 - x;
            if (reflected >= 171.6243769536076) {
                const factSign = denomSin < 0 ? -1 : 1;
                return factSign * Math.exp(Math.log(Math.PI / Math.abs(denomSin)) - gammaln(reflected));
            }
            const gRef = gammafnPositive(reflected);
            if (!Number.isFinite(gRef)) {
                const factSign = denomSin < 0 ? -1 : 1;
                return factSign * Math.exp(Math.log(Math.PI / Math.abs(denomSin)) - gammaln(reflected));
            }
            return Math.PI / (denomSin * gRef);
        }
        return gammafnPositive(x);
    }
    function lowGammaSeries(a, x, aln) {
        const itmax = Math.max(400, Math.ceil(20 * Math.sqrt(a) + 200));
        let ap = a;
        let sum = 1 / a;
        let del = sum;
        for (let i = 1; i <= itmax; i += 1) {
            ap += 1;
            del *= x / ap;
            sum += del;
            if (Math.abs(del) <= Math.abs(sum) * 1e-16) {
                break;
            }
        }
        return sum * Math.exp(-x + a * Math.log(x) - aln);
    }
    function uppGammaCf(a, x, aln) {
        const itmax = Math.max(400, Math.ceil(20 * Math.sqrt(a) + 200));
        const fpmin = 1e-300;
        let b = x + 1 - a;
        let c = 1 / fpmin;
        let d = 1 / (Math.abs(b) >= fpmin ? b : fpmin);
        let h = d;
        for (let i = 1; i <= itmax; i += 1) {
            const an = -i * (i - a);
            b += 2;
            d = an * d + b;
            if (Math.abs(d) < fpmin) {
                d = fpmin;
            }
            c = b + an / c;
            if (Math.abs(c) < fpmin) {
                c = fpmin;
            }
            d = 1 / d;
            const del = d * c;
            h *= del;
            if (Math.abs(del - 1) <= 1e-15) {
                break;
            }
        }
        return h * Math.exp(-x + a * Math.log(x) - aln);
    }
    /**
     * Evaluates the lower regularized incomplete gamma function `P(a, x)`.
     * Returns `NaN` for `x < 0 || a <= 0`, and `0` at `x === 0` for finite `a > 0`.
     */
    function lowRegGamma(a, x) {
        if (Number.isNaN(a) || Number.isNaN(x) || x < 0 || a <= 0) {
            return NaN;
        }
        if (x === 0) {
            return Number.isFinite(a) ? 0 : NaN;
        }
        if (!Number.isFinite(a)) {
            return NaN;
        }
        if (!Number.isFinite(x)) {
            return 1;
        }
        const aln = gammaln(a);
        return x < a + 1 ? lowGammaSeries(a, x, aln) : 1 - uppGammaCf(a, x, aln);
    }
    /**
     * Internal helper evaluating the upper regularized incomplete gamma function `Q(a, x) = 1 - P(a, x)`
     * directly via continued fraction when `x >= a + 1` to avoid upper-tail cancellation.
     */
    function uppRegGamma(a, x) {
        if (Number.isNaN(a) || Number.isNaN(x) || x < 0 || a <= 0) {
            return NaN;
        }
        if (x === 0) {
            return Number.isFinite(a) ? 1 : NaN;
        }
        if (!Number.isFinite(a)) {
            return NaN;
        }
        if (!Number.isFinite(x)) {
            return 0;
        }
        const aln = gammaln(a);
        return x < a + 1 ? 1 - lowGammaSeries(a, x, aln) : uppGammaCf(a, x, aln);
    }
    /**
     * Evaluates the unregularized lower incomplete gamma function `gamma(a, x) = P(a, x) * Gamma(a)`.
     * Evaluates the unregularized series or log-domain form directly when `Gamma(a)` overflows.
     */
    function gammap(a, x) {
        if (Number.isNaN(a) || Number.isNaN(x) || x < 0 || a <= 0) {
            return NaN;
        }
        if (x === 0) {
            return Number.isFinite(a) ? 0 : NaN;
        }
        const gammaA = gammafn(a);
        if (Number.isFinite(gammaA)) {
            return lowRegGamma(a, x) * gammaA;
        }
        if (!Number.isFinite(a)) {
            return NaN;
        }
        if (x < a + 1) {
            const itmax = Math.max(400, Math.ceil(20 * Math.sqrt(a) + 200));
            let ap = a;
            let sum = 1 / a;
            let del = sum;
            for (let i = 1; i <= itmax; i += 1) {
                ap += 1;
                del *= x / ap;
                sum += del;
                if (Math.abs(del) <= Math.abs(sum) * 1e-16) {
                    break;
                }
            }
            return Math.exp(Math.log(sum) + a * Math.log(x) - x);
        }
        return Math.exp(Math.log(lowRegGamma(a, x)) + gammaln(a));
    }
    function gammapinvInitialGuess(p, a, gln, useUpper) {
        const a1 = a - 1;
        const q = 1 - p;
        if (!useUpper) {
            const logXpow = (Math.log(p) + gammaln(a + 1)) / a;
            if (logXpow < -745) {
                return 0;
            }
            const xPow = Math.exp(logXpow);
            if (a > 1) {
                const z = -Math.SQRT2 * erfcinv(2 * p);
                const wh = 1 - 1 / (9 * a) + z / (3 * Math.sqrt(a));
                if (wh > 0.25) {
                    return a * wh * wh * wh;
                }
                return xPow < 0.5 * (a + 1) ? xPow * (1 + xPow / (a + 1)) : xPow;
            }
            const t = 1 - a * (0.253 + a * 0.12);
            if (p < t && xPow < 0.5 * (a + 1)) {
                return xPow * (1 + xPow / (a + 1));
            }
            if (p < t) {
                return Math.pow(p / t, 1 / a);
            }
            return 1 - Math.log(1 - (p - t) / (1 - t));
        }
        if (a > 1) {
            const z = Math.SQRT2 * erfcinv(2 * q);
            const wh = 1 - 1 / (9 * a) + z / (3 * Math.sqrt(a));
            return wh > 0.25 ? a * wh * wh * wh : Math.max(a, -Math.log(q));
        }
        const lq = -Math.log(q);
        return Math.max(1e-6, lq - gln + a1 * Math.log(Math.max(1, lq)));
    }
    /**
     * Evaluates the inverse of the lower regularized incomplete gamma function `P(a, x) = p`
     * via tail-aware initial estimate followed by safeguarded bracketed Halley iterations.
     */
    function gammapinv(p, a) {
        if (Number.isNaN(p) || Number.isNaN(a) || a <= 0 || !Number.isFinite(a)) {
            return NaN;
        }
        if (p >= 1) {
            return Math.max(100, a + 100 * Math.sqrt(a));
        }
        if (p <= 0) {
            return 0;
        }
        if (a === 1) {
            return -Math.log1p(-p);
        }
        const gln = gammaln(a);
        const a1 = a - 1;
        const useUpper = p > 0.5;
        const q = 1 - p;
        let x = gammapinvInitialGuess(p, a, gln, useUpper);
        if (x === 0) {
            return 0;
        }
        if (!Number.isFinite(x) || x < 0) {
            x = Math.max(1e-300, a * 0.5);
        }
        let lo = 0;
        let hi = Infinity;
        for (let j = 0; j < 64; j += 1) {
            const err = useUpper ? q - uppRegGamma(a, x) : lowRegGamma(a, x) - p;
            if (err === 0) {
                return x;
            }
            if (err < 0) {
                lo = Math.max(lo, x);
            }
            else {
                hi = Math.min(hi, x);
            }
            const logPdf = -x + a1 * Math.log(x) - gln;
            const u = (err > 0 ? 1 : -1) * Math.exp(Math.log(Math.abs(err)) - logPdf);
            let step = NaN;
            if (Number.isFinite(u)) {
                const h = u * (a1 / x - 1);
                const denom = 1 - 0.5 * Math.min(1, Math.max(-1, h));
                step = u / denom;
            }
            let nextX = x - step;
            if (!Number.isFinite(nextX) || nextX <= lo || nextX >= hi) {
                if (Number.isFinite(hi)) {
                    nextX = lo > 0 && hi / lo > 10 ? Math.sqrt(lo * hi) : 0.5 * (lo + hi);
                }
                else {
                    nextX = err < 0 ? x * 2 : 0.5 * x;
                }
            }
            const diff = Math.abs(nextX - x);
            x = nextX;
            if (x <= 0) {
                return 0;
            }
            if (diff <= 1e-14 * x || (Number.isFinite(hi) && hi - lo <= 1e-14 * x)) {
                break;
            }
        }
        return x;
    }

    /**
     * Evaluates the natural logarithm of the factorial `ln(n!)`. Returns `NaN` for `n < 0`.
     */
    function factorialln(n) {
        return n < 0 ? NaN : gammaln(n + 1);
    }
    /**
     * Evaluates the factorial `n! = Gamma(n + 1)`. Returns `NaN` for `n < 0`.
     */
    function factorial(n) {
        return n < 0 ? NaN : gammafn(n + 1);
    }
    /**
     * Evaluates the natural logarithm of the binomial coefficient `ln(C(n, m))`.
     */
    function combinationln(n, m) {
        return factorialln(n) - factorialln(m) - factorialln(n - m);
    }
    /**
     * Evaluates the binomial coefficient `C(n, m)`. Uses the logarithmic branch when `n > 170 || m > 170`.
     */
    function combination(n, m) {
        return n > 170 || m > 170
            ? Math.exp(combinationln(n, m))
            : factorial(n) / factorial(m) / factorial(n - m);
    }
    /**
     * Evaluates the permutation count `P(n, m) = n! / (n - m)!`.
     * Avoids numerator overflow when `n > 170` via direct product (finite integer counts) or log-domain.
     */
    function permutation(n, m) {
        if (n < 0 || n - m < 0) {
            return NaN;
        }
        if (n > 170) {
            if (m === 0) {
                return 1;
            }
            if (Number.isInteger(n) && Number.isInteger(m) && m > 0) {
                let prod = 1;
                for (let k = 0; k < m; k += 1) {
                    prod *= n - k;
                    if (!Number.isFinite(prod)) {
                        return prod;
                    }
                }
                return prod;
            }
            return Math.exp(factorialln(n) - factorialln(n - m));
        }
        return factorial(n) / factorial(n - m);
    }

    function klTerm$1(w) {
        if (Math.abs(w) < 1e-4) {
            return w * w * (0.5 - w * (1 / 3 - w * (0.25 - w * (0.2 - w / 6))));
        }
        return w - Math.log1p(w);
    }
    function ibetaAsymptotic(x, a, b) {
        const ab = a + b;
        const diff = ab * x - a;
        if (diff === 0 && a === b) {
            return 0.5;
        }
        const u = diff / a;
        const v = -diff / b;
        const d = a * klTerm$1(u) + b * klTerm$1(v);
        const zeta = (diff < 0 ? -1 : 1) * Math.sqrt(2 * d);
        const effN = (a * b) / ab;
        let corr;
        if (Math.abs(zeta) < 1e-4) {
            const r = a / ab;
            const s = b / ab;
            const c1 = (a - b) / (3 * Math.sqrt(a * b * ab));
            const c2 = (1 - r * s) / (12 * effN);
            corr = c1 + c2 * zeta;
        }
        else {
            corr = Math.sqrt(effN) / diff - 1 / zeta;
        }
        const approx = 0.5 * erfc(-zeta / Math.SQRT2) - (Math.exp(-d) / Math.sqrt(2 * Math.PI)) * corr;
        if (approx <= 0) {
            return 0;
        }
        if (approx >= 1) {
            return 1;
        }
        return approx;
    }
    function betacfWithStatus(x, a, b) {
        const fpmin = 1e-30;
        const qab = a + b;
        const qap = a + 1;
        const qam = a - 1;
        let c = 1;
        let d = 1 - (qab * x) / qap;
        if (Math.abs(d) < fpmin) {
            d = fpmin;
        }
        d = 1 / d;
        let h = d;
        const isLargeShape = a >= 5000 && b >= 5000;
        const maxIter = isLargeShape ? 500 : 2000;
        const tol = isLargeShape ? 1e-12 : 1e-14;
        for (let m = 1; m <= maxIter; m += 1) {
            const m2 = 2 * m;
            let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
            d = 1 + aa * d;
            if (Math.abs(d) < fpmin) {
                d = fpmin;
            }
            c = 1 + aa / c;
            if (Math.abs(c) < fpmin) {
                c = fpmin;
            }
            d = 1 / d;
            h *= d * c;
            aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
            d = 1 + aa * d;
            if (Math.abs(d) < fpmin) {
                d = fpmin;
            }
            c = 1 + aa / c;
            if (Math.abs(c) < fpmin) {
                c = fpmin;
            }
            d = 1 / d;
            const del = d * c;
            h *= del;
            if (Math.abs(del - 1) < tol) {
                return { value: h, converged: true };
            }
        }
        return { value: h, converged: false };
    }
    /**
     * Evaluates the natural logarithm of the beta function `ln(B(x, y))`.
     */
    function betaln(x, y) {
        return gammaln(x) + gammaln(y) - gammaln(x + y);
    }
    /**
     * Evaluates the Euler beta function `B(x, y)`.
     * Returns `undefined` when `x <= 0 || y <= 0`, and uses the logarithmic branch when `x + y > 170`.
     */
    function betafn(x, y) {
        if (x <= 0 || y <= 0) {
            return undefined;
        }
        return x + y > 170 ? Math.exp(betaln(x, y)) : (gammafn(x) * gammafn(y)) / gammafn(x + y);
    }
    /**
     * Evaluates the continued fraction for the incomplete beta function via modified Lentz's method.
     */
    function betacf(x, a, b) {
        return betacfWithStatus(x, a, b).value;
    }
    /**
     * Evaluates the regularized incomplete beta function `I_x(a, b)`.
     * Returns `false` when `x < 0 || x > 1`, `0` at `0`, `1` at `1`, and uses the symmetry transform
     * above `(a + 1) / (a + b + 2)`, falling back to Temme's uniform asymptotic expansion when the
     * continued fraction exhausts its iteration limit on very large shapes.
     */
    function ibeta(x, a, b) {
        if (x < 0 || x > 1) {
            return false;
        }
        if (Number.isNaN(x) || Number.isNaN(a) || Number.isNaN(b)) {
            return NaN;
        }
        if (x === 0) {
            return 0;
        }
        if (x === 1) {
            return 1;
        }
        if (x === 0.5 && a === b && a > 0 && Number.isFinite(a)) {
            return 0.5;
        }
        const bt = Math.exp(gammaln(a + b) - gammaln(a) - gammaln(b) + a * Math.log(x) + b * Math.log1p(-x));
        if (x < (a + 1) / (a + b + 2)) {
            const cf = betacfWithStatus(x, a, b);
            if (!cf.converged && x > 0 && x < 1 && a > 0 && b > 0) {
                return ibetaAsymptotic(x, a, b);
            }
            return (bt * cf.value) / a;
        }
        const cf = betacfWithStatus(1 - x, b, a);
        if (!cf.converged && x > 0 && x < 1 && a > 0 && b > 0) {
            return ibetaAsymptotic(x, a, b);
        }
        return 1 - (bt * cf.value) / b;
    }
    function ibetainvInitialGuess(p, a, b, lnbeta) {
        const mean = a / (a + b);
        const logXpow = (Math.log(p) + Math.log(a) + lnbeta) / a;
        const xPow = logXpow < -745 ? 0 : Math.exp(logXpow);
        if (a >= 1 && b >= 1) {
            const approx = -Math.SQRT2 * erfcinv(2 * p);
            const al = (approx * approx - 3) / 6;
            const h = 2 / (1 / (2 * a - 1) + 1 / (2 * b - 1));
            const w = (approx * Math.sqrt(al + h)) / h -
                (1 / (2 * b - 1) - 1 / (2 * a - 1)) * (al + 5 / 6 - 2 / (3 * h));
            const xNorm = a / (a + b * Math.exp(2 * w));
            if (xPow > 0 && xPow < 0.05 * mean) {
                return xPow;
            }
            if (Number.isFinite(xNorm) && xNorm > 0 && xNorm < 1) {
                return xNorm;
            }
            return xPow > 0 && xPow < 1 ? xPow : 0.5 * mean;
        }
        if (xPow === 0 && (b <= 1 || logXpow + Math.log(b) < -745)) {
            return 0;
        }
        if (xPow > 0 && xPow < 0.25 * mean && xPow < 0.5) {
            return xPow;
        }
        const lna = Math.log(mean);
        const lnb = Math.log(b / (a + b));
        const t = Math.exp(a * lna) / a;
        const u = Math.exp(b * lnb) / b;
        const w = t + u;
        const xSmall = p < t / w ? Math.pow(a * w * p, 1 / a) : 1 - Math.pow(b * w * (1 - p), 1 / b);
        if (Number.isFinite(xSmall) && xSmall > 0 && xSmall < 1) {
            return xSmall;
        }
        return xPow > 0 && xPow < 1 ? xPow : 0.5 * mean;
    }
    function ibetainvLower(p, a, b) {
        if (a === 1 && b === 1) {
            return p;
        }
        if (a === 1) {
            return -Math.expm1(Math.log1p(-p) / b);
        }
        if (b === 1) {
            return Math.pow(p, 1 / a);
        }
        if (p === 0.5 && a === b) {
            return 0.5;
        }
        const lnbeta = betaln(a, b);
        const a1 = a - 1;
        const b1 = b - 1;
        let x = ibetainvInitialGuess(p, a, b, lnbeta);
        if (x <= 0) {
            return 0;
        }
        if (x >= 1) {
            x = 0.5;
        }
        let lo = 0;
        let hi = 1;
        for (let j = 0; j < 64; j += 1) {
            const cdf = ibeta(x, a, b);
            const err = (cdf === false ? 0 : cdf) - p;
            if (err === 0) {
                return x;
            }
            if (err < 0) {
                lo = Math.max(lo, x);
            }
            else {
                hi = Math.min(hi, x);
            }
            const logPdf = a1 * Math.log(x) + b1 * Math.log1p(-x) - lnbeta;
            const u = (err > 0 ? 1 : -1) * Math.exp(Math.log(Math.abs(err)) - logPdf);
            let step = NaN;
            if (Number.isFinite(u)) {
                const h = u * (a1 / x - b1 / (1 - x));
                const denom = 1 - 0.5 * Math.min(1, Math.max(-1, h));
                step = u / denom;
            }
            let nextX = x - step;
            if (!Number.isFinite(nextX) || nextX <= lo || nextX >= hi) {
                nextX = lo > 0 && hi / lo > 10 ? Math.sqrt(lo * hi) : 0.5 * (lo + hi);
            }
            const diff = Math.abs(nextX - x);
            x = nextX;
            if (x <= 0 || x >= 1) {
                return x;
            }
            if (diff <= 1e-14 * x || hi - lo <= 1e-14 * x) {
                break;
            }
        }
        return x;
    }
    /**
     * Evaluates the inverse of the regularized incomplete beta function `I_x(a, b) = p`.
     * Clamps `p <= 0` to `0` and `p >= 1` to `1`.
     */
    function ibetainv(p, a, b) {
        if (Number.isNaN(p) || Number.isNaN(a) || Number.isNaN(b) || a <= 0 || b <= 0) {
            return NaN;
        }
        if (p <= 0) {
            return 0;
        }
        if (p >= 1) {
            return 1;
        }
        if (!Number.isFinite(a) || !Number.isFinite(b)) {
            return NaN;
        }
        return p <= 0.5 ? ibetainvLower(p, a, b) : 1 - ibetainvLower(1 - p, b, a);
    }

    function isRng(value) {
        return typeof value === 'function';
    }
    function randnScalar(rng) {
        let u;
        let v;
        let x;
        let y;
        let q;
        do {
            u = invokeRng(rng);
            v = 1.7156 * (invokeRng(rng) - 0.5);
            x = u - 0.449871;
            y = Math.abs(v) + 0.386595;
            q = x * x + y * (0.196 * y - 0.25472 * x);
        } while (q > 0.27597 && (q > 0.27846 || v * v > -4 * Math.log(u) * u * u));
        return v / u;
    }
    function randgScalar(shape, rng) {
        const oalph = shape;
        const alpha = shape < 1 ? shape + 1 : shape;
        const a1 = alpha - 1 / 3;
        const a2 = 1 / Math.sqrt(9 * a1);
        let u;
        let v;
        let x;
        do {
            do {
                x = randnScalar(rng);
                v = 1 + a2 * x;
            } while (v <= 0);
            v = v * v * v;
            u = invokeRng(rng);
        } while (u > 1 - 0.331 * Math.pow(x, 4) &&
            Math.log(u) > 0.5 * x * x + a1 * (1 - v + Math.log(v)));
        if (alpha === oalph) {
            return a1 * v;
        }
        do {
            u = invokeRng(rng);
        } while (u === 0);
        return Math.pow(u, 1 / oalph) * a1 * v;
    }
    function dispatchRandn(nOrRng, mOrRng, rng) {
        if (isRng(nOrRng)) {
            return randnScalar(nOrRng);
        }
        if (isRng(mOrRng)) {
            if (typeof nOrRng !== 'number') {
                throw new RangeError('Invalid array length');
            }
            const sampler = mOrRng;
            return create(nOrRng, nOrRng, () => randnScalar(sampler));
        }
        if (isRng(rng)) {
            if (typeof nOrRng !== 'number') {
                throw new RangeError('Invalid array length');
            }
            const sampler = rng;
            const cols = mOrRng === undefined ? nOrRng : mOrRng;
            return create(nOrRng, cols, () => randnScalar(sampler));
        }
        throw new TypeError('rng must be a function');
    }
    function dispatchRandg(shapeOrRng, nOrRng, mOrRng, rng) {
        if (isRng(shapeOrRng)) {
            return randgScalar(1, shapeOrRng);
        }
        const effectiveShape = shapeOrRng || 1;
        if (isRng(nOrRng)) {
            return randgScalar(effectiveShape, nOrRng);
        }
        if (isRng(mOrRng)) {
            if (typeof nOrRng !== 'number') {
                throw new RangeError('Invalid array length');
            }
            const sampler = mOrRng;
            return create(nOrRng, nOrRng, () => randgScalar(effectiveShape, sampler));
        }
        if (isRng(rng)) {
            if (typeof nOrRng !== 'number') {
                throw new RangeError('Invalid array length');
            }
            const sampler = rng;
            const cols = mOrRng === undefined ? nOrRng : mOrRng;
            return create(nOrRng, cols, () => randgScalar(effectiveShape, sampler));
        }
        throw new TypeError('rng must be a function');
    }
    /**
     * Draws a standard normal deviate `N(0, 1)` or an `n x m` matrix of deviates using Leva's
     * ratio-of-uniforms algorithm and an explicit deterministic PRNG (`REQ-036` / `ADR-006`).
     */
    function randn(...args) {
        const values = args;
        return dispatchRandn(values[0], values[1], values[2]);
    }
    /**
     * Draws a `Gamma(shape, 1)` deviate or an `n x m` matrix of deviates using Marsaglia-Tsang's
     * method and an explicit deterministic PRNG (`REQ-036` / `ADR-006` / `ADR-004`).
     * Falsy or `undefined` `shape` defaults to `1`.
     */
    function randg(...args) {
        const values = args;
        return dispatchRandg(values[0], values[1], values[2], values[3]);
    }

    function createSpecialMapper(jStat, fn) {
        return function mapSpecial() {
            return jStat(map(toPlainNumericData(this, jStat), (value) => fn(value), false));
        };
    }
    /**
     * Attaches all 22 special function statics (including dynamic-RNG `randn` and `randg`)
     * and all 5 special function prototype wrappers onto `jStat` and `jStat.prototype`.
     */
    function attachSpecialMethods(jStat) {
        jStat.gammaln = gammaln;
        jStat.loggam = loggam;
        jStat.gammafn = gammafn;
        jStat.gammap = gammap;
        jStat.lowRegGamma = lowRegGamma;
        jStat.uppRegGamma = uppRegGamma;
        jStat.gammapinv = gammapinv;
        jStat.factorial = factorial;
        jStat.factorialln = factorialln;
        jStat.combination = combination;
        jStat.combinationln = combinationln;
        jStat.permutation = permutation;
        jStat.betafn = betafn;
        jStat.betaln = betaln;
        jStat.betacf = betacf;
        jStat.ibeta = ibeta;
        jStat.ibetainv = ibetainv;
        jStat.erf = erf;
        jStat.erfc = erfc;
        jStat.erfcinv = erfcinv;
        function randnStatic(n, m) {
            const rng = getActiveRandomFn(jStat);
            if (n === undefined) {
                return randn(rng);
            }
            if (m === undefined) {
                return randn(n, rng);
            }
            return randn(n, m, rng);
        }
        jStat.randn = randnStatic;
        function randgStatic(shape, n, m) {
            const rng = getActiveRandomFn(jStat);
            if (n === undefined) {
                return randg(shape, rng);
            }
            if (m === undefined) {
                return randg(shape, n, rng);
            }
            return randg(shape, n, m, rng);
        }
        jStat.randg = randgStatic;
        const proto = jStat.prototype;
        proto.gammaln = createSpecialMapper(jStat, gammaln);
        proto.gammafn = createSpecialMapper(jStat, gammafn);
        proto.factorial = createSpecialMapper(jStat, factorial);
        proto.factorialln = createSpecialMapper(jStat, factorialln);
        proto.randn = function randnProto(n, m) {
            return jStat(n === undefined ? randnStatic() : randnStatic(n, m));
        };
    }

    /**
     * Attaches all 26 matrix/sequence statics, 15 matrix prototype methods, 21 special function
     * statics, and 5 special function prototype methods onto a `JStatBuilderTarget`.
     */
    function attachMatrixMethods(jStat) {
        attachMatrixCreateTransformStatics(jStat);
        attachMatrixAccessStatics(jStat);
        attachMatrixPrototype(jStat);
        attachSpecialMethods(jStat);
    }

    /**
     * Returns the sum of all elements in a numeric vector (`[] -> 0`).
     */
    function sum(arr) {
        let total = 0;
        for (let i = arr.length - 1; i >= 0; i -= 1) {
            total += arr[i];
        }
        return total;
    }
    /**
     * Returns the sum of squared elements in a numeric vector (`[] -> 0`).
     */
    function sumsqrd(arr) {
        let total = 0;
        for (let i = arr.length - 1; i >= 0; i -= 1) {
            const val = arr[i];
            total += val * val;
        }
        return total;
    }
    /**
     * Returns the sum of squared deviations from the arithmetic mean (`[] -> 0`).
     */
    function sumsqerr(arr) {
        const avg = mean(arr);
        let total = 0;
        for (let i = arr.length - 1; i >= 0; i -= 1) {
            const tmp = arr[i] - avg;
            total += tmp * tmp;
        }
        return total;
    }
    /**
     * Returns the sum of a row vector (`[] -> 0`), matching 1.x `jStat.sumrow`.
     */
    function sumrow(arr) {
        return sum(arr);
    }
    /**
     * Returns the product of all elements in a numeric vector (`[] -> 1`).
     */
    function product(arr) {
        let prod = 1;
        for (let i = arr.length - 1; i >= 0; i -= 1) {
            prod *= arr[i];
        }
        return prod;
    }
    /**
     * Returns the minimum element in a numeric vector, or `undefined` for an empty array.
     */
    function min(arr) {
        if (arr.length === 0) {
            return undefined;
        }
        let low = arr[0];
        for (let i = 1; i < arr.length; i += 1) {
            if (arr[i] < low) {
                low = arr[i];
            }
        }
        return low;
    }
    /**
     * Returns the maximum element in a numeric vector, or `undefined` for an empty array.
     */
    function max(arr) {
        if (arr.length === 0) {
            return undefined;
        }
        let high = arr[0];
        for (let i = 1; i < arr.length; i += 1) {
            if (arr[i] > high) {
                high = arr[i];
            }
        }
        return high;
    }
    /**
     * Returns the arithmetic mean of a numeric vector (`[] -> NaN`).
     */
    function mean(arr) {
        return sum(arr) / arr.length;
    }
    /**
     * Returns the mean squared deviation from the arithmetic mean (`[] -> NaN`).
     */
    function meansqerr(arr) {
        return sumsqerr(arr) / arr.length;
    }
    /**
     * Returns the geometric mean computed in log space (`Math.exp(mean(logs))`) using
     * compensated summation and log-extrema clamping to avoid intermediate overflow,
     * underflow, and summation drift (REQ-020).
     */
    function geomean(arr) {
        const logs = arr.map((x) => Math.log(x));
        const len = logs.length;
        if (len === 0) {
            return NaN;
        }
        let total = 0;
        let compensation = 0;
        let minLog = Infinity;
        let maxLog = -Infinity;
        let hasNegInf = false;
        let hasPosInf = false;
        for (let i = len - 1; i >= 0; i -= 1) {
            const val = logs[i];
            if (val !== val) {
                return NaN;
            }
            if (val === -Infinity) {
                hasNegInf = true;
                continue;
            }
            if (val === Infinity) {
                hasPosInf = true;
                continue;
            }
            if (val < minLog) {
                minLog = val;
            }
            if (val > maxLog) {
                maxLog = val;
            }
            const next = total + val;
            if (Math.abs(total) >= Math.abs(val)) {
                compensation += total - next + val;
            }
            else {
                compensation += val - next + total;
            }
            total = next;
        }
        if (hasNegInf && hasPosInf) {
            return NaN;
        }
        if (hasNegInf) {
            return 0;
        }
        if (hasPosInf) {
            return Infinity;
        }
        let avgLog = (total + compensation) / len;
        if (avgLog < minLog) {
            avgLog = minLog;
        }
        else if (avgLog > maxLog) {
            avgLog = maxLog;
        }
        return Math.exp(avgLog);
    }
    /**
     * Returns the cumulative sum of a numeric vector without mutating the input.
     */
    function cumsum(arr) {
        return cumreduce(arr, (a, b) => a + b);
    }
    /**
     * Returns the cumulative product of a numeric vector without mutating the input.
     */
    function cumprod(arr) {
        return cumreduce(arr, (a, b) => a * b);
    }
    /**
     * Returns the successive differences `[arr[1] - arr[0], ...]` (`[]` for length `<= 1`).
     */
    function diff(arr) {
        const diffs = [];
        for (let i = 1; i < arr.length; i += 1) {
            diffs.push(arr[i] - arr[i - 1]);
        }
        return diffs;
    }

    /**
     * Returns the range `max(arr) - min(arr)` of a numeric vector (`[] -> NaN`).
     */
    function range(arr) {
        const high = max(arr);
        const low = min(arr);
        if (high === undefined || low === undefined) {
            return NaN;
        }
        return high - low;
    }
    /**
     * Returns the population variance by default, or the sample variance (Bessel's correction)
     * when `flag` is truthy.
     */
    function variance(arr, flag) {
        return sumsqerr(arr) / (arr.length - (flag ? 1 : 0));
    }
    /**
     * Returns the pooled sample variance across an array of sample vectors.
     */
    function pooledvariance(arr) {
        let totalSumSqErr = 0;
        let totalCount = 0;
        for (let i = 0; i < arr.length; i += 1) {
            const samples = arr[i];
            totalSumSqErr += sumsqerr(samples);
            totalCount += samples.length;
        }
        return totalSumSqErr / (totalCount - arr.length);
    }
    /**
     * Returns the vector of deviations `arr[i] - mean(arr)` without mutating the input.
     */
    function deviation(arr) {
        const avg = mean(arr);
        const dev = [];
        for (let i = 0; i < arr.length; i += 1) {
            dev.push(arr[i] - avg);
        }
        return dev;
    }
    /**
     * Returns the population standard deviation by default, or the sample standard deviation
     * when `flag` is truthy.
     */
    function stdev(arr, flag) {
        return Math.sqrt(variance(arr, flag));
    }
    /**
     * Returns the pooled sample standard deviation across an array of sample vectors.
     */
    function pooledstdev(arr) {
        return Math.sqrt(pooledvariance(arr));
    }
    /**
     * Returns the mean absolute deviation from the arithmetic mean (`[] -> NaN`).
     */
    function meandev(arr) {
        const avg = mean(arr);
        let absSum = 0;
        for (let i = 0; i < arr.length; i += 1) {
            absSum += Math.abs(arr[i] - avg);
        }
        return absSum / arr.length;
    }
    /**
     * Returns the coefficient of variation `stdev(arr) / mean(arr)` using population `stdev`.
     */
    function coeffvar(arr) {
        return stdev(arr) / mean(arr);
    }
    /**
     * Returns the `n`-th standardized central moment using population `stdev(arr)`.
     */
    function stanMoment(arr, n) {
        const mu = mean(arr);
        const sigma = stdev(arr);
        const len = arr.length;
        let momentSum = 0;
        for (let i = 0; i < len; i += 1) {
            momentSum += Math.pow((arr[i] - mu) / sigma, n);
        }
        return momentSum / len;
    }
    /**
     * Returns Pearson's moment coefficient of skewness (`stanMoment(arr, 3)`).
     */
    function skewness(arr) {
        return stanMoment(arr, 3);
    }
    /**
     * Returns Pearson's excess kurtosis (`stanMoment(arr, 4) - 3`).
     */
    function kurtosis(arr) {
        return stanMoment(arr, 4) - 3;
    }

    function ascNum(a, b) {
        return a - b;
    }
    function sortNumbers(arr) {
        const sorted = arr.slice();
        sorted.sort(ascNum);
        return sorted;
    }
    function clip(arg, low, high) {
        return Math.max(low, Math.min(arg, high));
    }
    function compareRankValues(a, b) {
        if (typeof a === 'number' && typeof b === 'number') {
            return a - b;
        }
        if (typeof a === 'string' && typeof b === 'string') {
            return a < b ? -1 : a > b ? 1 : 0;
        }
        return typeof a === 'number' ? -1 : 1;
    }
    /**
     * Returns the median of a numeric vector without mutating the input (`[] -> NaN`).
     */
    function median(arr) {
        const arrlen = arr.length;
        if (arrlen === 0) {
            return NaN;
        }
        const sorted = sortNumbers(arr);
        const mid = Math.floor(arrlen / 2);
        return arrlen % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
    }
    /**
     * Returns the median absolute deviation from `median(arr)` (`[] -> NaN`).
     */
    function meddev(arr) {
        const med = median(arr);
        const absDevs = [];
        for (let i = arr.length - 1; i >= 0; i -= 1) {
            absDevs.push(Math.abs(arr[i] - med));
        }
        return median(absDevs);
    }
    /**
     * Returns the modal value of a numeric vector, a sorted array of tied modes, or `undefined`
     * for an empty array without mutating the input.
     */
    function mode(arr) {
        const arrLen = arr.length;
        if (arrLen === 0) {
            return undefined;
        }
        const sorted = sortNumbers(arr);
        const modeArr = [];
        let count = 1;
        let maxCount = 0;
        for (let i = 0; i < arrLen; i += 1) {
            if (i + 1 < arrLen && sorted[i] === sorted[i + 1]) {
                count += 1;
            }
            else {
                if (count > maxCount) {
                    modeArr.splice(0, modeArr.length, sorted[i]);
                    maxCount = count;
                }
                else if (count === maxCount) {
                    modeArr.push(sorted[i]);
                }
                count = 1;
            }
        }
        return modeArr.length === 1 ? modeArr[0] : modeArr;
    }
    /**
     * Returns unique values in first-seen order using `Set<T>` so distinct types and
     * `Object.prototype` property names never collide (REQ-026).
     */
    function unique(arr) {
        const seen = new Set();
        const result = [];
        for (let i = 0; i < arr.length; i += 1) {
            const value = arr[i];
            if (!seen.has(value)) {
                seen.add(value);
                result.push(value);
            }
        }
        return result;
    }
    /**
     * Returns 1-based average ranks using `Map<T, number>` so `Object.prototype` keys work cleanly
     * while numeric inputs sort numerically via `(a, b) => a - b` (REQ-026).
     */
    function rank(arr) {
        const len = arr.length;
        const distinctValues = [];
        const valueCounts = new Map();
        for (let i = 0; i < len; i += 1) {
            const value = arr[i];
            const existing = valueCounts.get(value);
            if (existing !== undefined) {
                valueCounts.set(value, existing + 1);
            }
            else {
                valueCounts.set(value, 1);
                distinctValues.push(value);
            }
        }
        distinctValues.sort(compareRankValues);
        const valueRanks = new Map();
        let currentRank = 1;
        for (let i = 0; i < distinctValues.length; i += 1) {
            const value = distinctValues[i];
            const count = valueCounts.get(value) ?? 0;
            const first = currentRank;
            const last = currentRank + count - 1;
            valueRanks.set(value, (first + last) / 2);
            currentRank += count;
        }
        const ranks = [];
        for (let i = 0; i < len; i += 1) {
            ranks.push(valueRanks.get(arr[i]) ?? NaN);
        }
        return ranks;
    }
    /**
     * Returns `[Q1, Q2, Q3]` quartiles matching 1.x indexing without mutating the input.
     * Positions whose 1.x index is negative (`arr.length < 2`) return `undefined`.
     */
    function quartiles(arr) {
        const arrlen = arr.length;
        if (arrlen === 0) {
            return [undefined, undefined, undefined];
        }
        const sorted = sortNumbers(arr);
        const q1Idx = Math.round(arrlen / 4) - 1;
        const q2Idx = Math.round(arrlen / 2) - 1;
        const q3Idx = Math.round((arrlen * 3) / 4) - 1;
        return [q1Idx >= 0 ? sorted[q1Idx] : undefined, sorted[q2Idx], sorted[q3Idx]];
    }
    /**
     * Computes SciPy-compatible quantiles with default `alphap = 3 / 8` and `betap = 3 / 8`.
     * Returns `[]` for an empty `quantilesArray` without mutating inputs (REQ-024).
     */
    function quantiles(arr, quantilesArray, alphap = 3 / 8, betap = 3 / 8) {
        const sorted = sortNumbers(arr);
        const quantileVals = [];
        const n = arr.length;
        for (let i = 0; i < quantilesArray.length; i += 1) {
            const p = quantilesArray[i];
            if (n === 1) {
                quantileVals.push(Number.isNaN(p) ? NaN : sorted[0]);
                continue;
            }
            const m = alphap + p * (1 - alphap - betap);
            const aleph = n * p + m;
            const k = Math.floor(clip(aleph, 1, n - 1));
            const gamma = clip(aleph - k, 0, 1);
            quantileVals.push((1 - gamma) * sorted[k - 1] + gamma * sorted[k]);
        }
        return quantileVals;
    }
    /**
     * Returns the `k`-th percentile (`k` in `[0, 1]`) with optional exclusive endpoint ranking.
     * Clamps out-of-range ranks to array min/max and interpolates all interior intervals including
     * the top interval `(n - 1, n)` without mutating the input (REQ-025 / ADR-004 / ADR-005).
     */
    function percentile(arr, k, exclusive = false) {
        const n = arr.length;
        if (n === 0) {
            return undefined;
        }
        const sorted = sortNumbers(arr);
        const realIndex = k * (n + (exclusive ? 1 : -1)) + (exclusive ? 0 : 1);
        if (Number.isNaN(realIndex)) {
            return NaN;
        }
        if (realIndex <= 1) {
            return sorted[0];
        }
        if (realIndex >= n) {
            return sorted[n - 1];
        }
        const index = Math.floor(realIndex);
        const frac = realIndex - index;
        if (frac === 0) {
            return sorted[index - 1];
        }
        return sorted[index - 1] + frac * (sorted[index] - sorted[index - 1]);
    }
    /**
     * Returns the fraction of elements in `arr` strictly less than (`'strict'`) or less than or
     * equal to (`'weak'`, default) `score` (`[] -> NaN`).
     */
    function percentileOfScore(arr, score, kind = 'weak') {
        const len = arr.length;
        const strict = kind === 'strict';
        let counter = 0;
        for (let i = 0; i < len; i += 1) {
            const value = arr[i];
            if ((strict && value < score) || (!strict && value <= score)) {
                counter += 1;
            }
        }
        return counter / len;
    }
    /**
     * Returns equal-width histogram bin counts across `[min(arr), max(arr)]` with default `binCnt = 4`.
     */
    function histogram(arr, binCnt) {
        const count = binCnt || 4;
        const len = arr.length;
        const first = min(arr);
        const last = max(arr);
        const binCounts = new Map();
        if (first !== undefined && last !== undefined) {
            const binWidth = (last - first) / count;
            for (let i = 0; i < len; i += 1) {
                const binIdx = Math.min(Math.floor((arr[i] - first) / binWidth), count - 1);
                if (binIdx >= 0 && binIdx < count) {
                    binCounts.set(binIdx, (binCounts.get(binIdx) ?? 0) + 1);
                }
            }
        }
        const bins = [];
        for (let i = 0; i < count; i += 1) {
            bins.push(binCounts.get(i) ?? 0);
        }
        return bins;
    }

    /**
     * Returns the sample covariance `sum((arr1[i] - mean(arr1)) * (arr2[i] - mean(arr2))) / (n - 1)`.
     */
    function covariance(arr1, arr2) {
        const len = arr1.length;
        if (len !== arr2.length) {
            return NaN;
        }
        const u = mean(arr1);
        const v = mean(arr2);
        let total = 0;
        for (let i = len - 1; i >= 0; i -= 1) {
            total += (arr1[i] - u) * (arr2[i] - v);
        }
        return total / (len - 1);
    }
    /**
     * Returns Pearson's correlation coefficient between two numeric vectors using sample `stdev`.
     */
    function corrcoeff(arr1, arr2) {
        return covariance(arr1, arr2) / stdev(arr1, true) / stdev(arr2, true);
    }
    /**
     * Returns Spearman's rank correlation coefficient (`corrcoeff(rank(arr1), rank(arr2))`).
     */
    function spearmancoeff(arr1, arr2) {
        return corrcoeff(rank(arr1), rank(arr2));
    }

    /**
     * Extracts the primary row vector of a 1D or single-row `JStatInstance`,
     * safely returning `[]` for zero-length instances (e.g., after `splice(0, 1)`).
     */
    function getPrimaryVector(inst) {
        return inst.length > 0 && Array.isArray(inst[0]) ? inst[0] : [];
    }
    /**
     * Transposes a multi-row `JStatInstance` into column vectors via `src/core/matrix.ts`
     * without relying on instance transpose wrappers, preserving a single-column `N x 1` matrix as
     * `[[...]]` even though `coreMatrix.transpose` unwraps 1-column results to a 1D vector.
     */
    function getMatrixColumns(inst) {
        const transposed = transpose(toRowMatrix(inst));
        if (transposed.length === 0) {
            return [];
        }
        return Array.isArray(transposed[0]) ? transposed : [transposed];
    }
    /**
     * Applies `fn` to each row of a `JStatInstance` in order.
     */
    function mapRows(inst, fn) {
        const result = [];
        for (let i = 0; i < inst.length; i += 1) {
            result.push(fn(inst[i]));
        }
        return result;
    }
    /**
     * Applies `fn` to each column of a `JStatInstance` in order.
     */
    function mapColumns(inst, fn) {
        const columns = getMatrixColumns(inst);
        const result = [];
        for (let i = 0; i < columns.length; i += 1) {
            result.push(fn(columns[i]));
        }
        return result;
    }
    /**
     * Evaluates a cumulative vector statistic (`cumsum`, `cumprod`): row-wise on matrices when
     * `fullbool === true`, column-wise on matrices otherwise, and directly on 1D vectors (`ADR-003`).
     */
    function evalCumulative(inst, statFn, fullbool) {
        if (inst.length > 1) {
            return fullbool === true ? mapRows(inst, statFn) : mapColumns(inst, statFn);
        }
        return statFn(getPrimaryVector(inst));
    }
    /**
     * Evaluates a non-cumulative argument-free vector statistic in full-matrix mode (`ADR-003`):
     * flattens multi-row matrices before delegating, or applies directly to 1D vectors.
     */
    function evalFullArgFree(inst, statFn) {
        return inst.length > 1 ? statFn(flattenInstance(inst)) : statFn(getPrimaryVector(inst));
    }
    /**
     * Evaluates a non-cumulative argument-free vector statistic along matrix rows (`sumrow`) or
     * columns (all other 25 stats), or directly on 1D vectors.
     */
    function evalAxisArgFree(inst, statFn, rowWise) {
        if (inst.length > 1) {
            return rowWise ? mapRows(inst, statFn) : mapColumns(inst, statFn);
        }
        return statFn(getPrimaryVector(inst));
    }

    /**
     * Creates a strictly typed prototype wrapper for any of the 23 argument-free vector statistics
     * supporting `(fullbool?, cb?)`, `(cb)`, full-matrix flattening on `fullbool === true` (`ADR-003`),
     * and optional row-wise dispatch (`sumrow`).
     */
    function createArgFreeVectorMethod(statFn, rowWise = false) {
        function argFreeMethod(fullboolOrCb, cb) {
            const self = this;
            const fullbool = typeof fullboolOrCb === 'function' ? false : fullboolOrCb;
            const callback = typeof fullboolOrCb === 'function' ? fullboolOrCb : cb;
            if (typeof callback === 'function') {
                if (fullbool === true) {
                    const fullCallback = callback;
                    return scheduleDeferred(self, fullCallback, () => evalFullArgFree(self, statFn));
                }
                const axisCallback = callback;
                return scheduleDeferred(self, axisCallback, () => evalAxisArgFree(self, statFn, rowWise));
            }
            return fullbool === true
                ? evalFullArgFree(self, statFn)
                : evalAxisArgFree(self, statFn, rowWise);
        }
        return argFreeMethod;
    }
    /**
     * Creates a strictly typed prototype wrapper for cumulative vector statistics (`cumsum`, `cumprod`)
     * keeping row-wise behavior on matrices when `fullbool === true` (`ADR-003` / `AC-03`).
     */
    function createCumulativeMethod(statFn) {
        function cumulativeMethod(fullboolOrCb, cb) {
            const self = this;
            const fullbool = typeof fullboolOrCb === 'function' ? false : fullboolOrCb;
            const callback = typeof fullboolOrCb === 'function' ? fullboolOrCb : cb;
            if (typeof callback === 'function') {
                return scheduleDeferred(self, callback, () => evalCumulative(self, statFn, fullbool));
            }
            return evalCumulative(self, statFn, fullbool);
        }
        return cumulativeMethod;
    }
    function evalFlaggedFull(inst, statFn) {
        if (inst.length > 1) {
            return statFn(flattenInstance(inst));
        }
        return statFn(getPrimaryVector(inst), true);
    }
    function evalFlaggedAxis(inst, statFn, flag) {
        if (inst.length > 1) {
            return mapColumns(inst, (col) => statFn(col));
        }
        return statFn(getPrimaryVector(inst), flag);
    }
    /**
     * Creates a strictly typed prototype wrapper for sample-flag vector statistics (`variance`, `stdev`):
     * flattens matrices to compute population statistics on `true` (`ADR-003`), computes column-wise
     * population statistics otherwise, and forwards `flag` (`boolean | number`) on 1D vectors.
     */
    function createFlaggedScalarVectorMethod(statFn) {
        function flaggedMethod(flagOrCb, cb) {
            const self = this;
            const flagOrFull = typeof flagOrCb === 'function' ? false : flagOrCb;
            const callback = typeof flagOrCb === 'function' ? flagOrCb : cb;
            if (typeof callback === 'function') {
                if (flagOrFull === true) {
                    const fullCallback = callback;
                    return scheduleDeferred(self, fullCallback, () => evalFlaggedFull(self, statFn));
                }
                const axisCallback = callback;
                return scheduleDeferred(self, axisCallback, () => evalFlaggedAxis(self, statFn, flagOrFull));
            }
            return flagOrFull === true
                ? evalFlaggedFull(self, statFn)
                : evalFlaggedAxis(self, statFn, flagOrFull);
        }
        return flaggedMethod;
    }

    function evalHistogramFull(inst) {
        if (inst.length > 1) {
            return histogram(flattenInstance(inst));
        }
        // Preserve 1.x vector forwarding (`jStat.histogram(this[0], true)` -> 1 bin).
        return histogram(getPrimaryVector(inst), 1);
    }
    function evalHistogramAxis(inst, arg) {
        if (inst.length > 1) {
            return mapColumns(inst, (col) => histogram(col));
        }
        const binCnt = typeof arg === 'number' ? arg : undefined;
        return histogram(getPrimaryVector(inst), binCnt);
    }
    function histogramProto(argOrCb, cb) {
        const self = this;
        const fullboolOrBinCnt = typeof argOrCb === 'function' ? false : argOrCb;
        const callback = typeof argOrCb === 'function' ? argOrCb : cb;
        if (typeof callback === 'function') {
            if (fullboolOrBinCnt === true) {
                const fullCallback = callback;
                return scheduleDeferred(self, fullCallback, () => evalHistogramFull(self));
            }
            const axisCallback = callback;
            return scheduleDeferred(self, axisCallback, () => evalHistogramAxis(self, fullboolOrBinCnt));
        }
        return fullboolOrBinCnt === true
            ? evalHistogramFull(self)
            : evalHistogramAxis(self, fullboolOrBinCnt);
    }
    function evalQuantiles(inst, quantilesArray, alphap, betap) {
        if (inst.length > 1) {
            return mapColumns(inst, (col) => quantiles(col, quantilesArray, alphap, betap));
        }
        return quantiles(getPrimaryVector(inst), quantilesArray, alphap, betap);
    }
    function quantilesProto(quantilesArray, alphapOrCb, betapOrCb, cb) {
        const self = this;
        if (typeof cb === 'function') {
            const alphap = typeof alphapOrCb === 'number' ? alphapOrCb : undefined;
            const betap = typeof betapOrCb === 'number' ? betapOrCb : undefined;
            return scheduleDeferred(self, cb, () => evalQuantiles(self, quantilesArray, alphap, betap));
        }
        if (typeof betapOrCb === 'function') {
            const alphap = typeof alphapOrCb === 'number' ? alphapOrCb : undefined;
            return scheduleDeferred(self, betapOrCb, () => evalQuantiles(self, quantilesArray, alphap, undefined));
        }
        if (typeof alphapOrCb === 'function') {
            return scheduleDeferred(self, alphapOrCb, () => evalQuantiles(self, quantilesArray, undefined, undefined));
        }
        return evalQuantiles(self, quantilesArray, alphapOrCb, betapOrCb);
    }
    function evalPercentileOfScore(inst, score, kind) {
        if (inst.length > 1) {
            return mapColumns(inst, (col) => percentileOfScore(col, score, kind));
        }
        return percentileOfScore(getPrimaryVector(inst), score, kind);
    }
    function percentileOfScoreProto(score, kindOrCb, cb) {
        const self = this;
        if (typeof cb === 'function') {
            const kind = typeof kindOrCb === 'string' ? kindOrCb : undefined;
            return scheduleDeferred(self, cb, () => evalPercentileOfScore(self, score, kind));
        }
        if (typeof kindOrCb === 'function') {
            return scheduleDeferred(self, kindOrCb, () => evalPercentileOfScore(self, score, undefined));
        }
        return evalPercentileOfScore(self, score, kindOrCb);
    }

    /**
     * Attaches all 30 vector prototype wrappers (exact 1.x surface + `ADR-003` full-matrix flattening)
     * onto `jStat.prototype` using explicit static delegation.
     */
    function attachVectorPrototype(proto) {
        // Cumulative pair (2): row-wise on `fullbool === true`, never flattened.
        proto.cumsum = createCumulativeMethod(cumsum);
        proto.cumprod = createCumulativeMethod(cumprod);
        // Generic argument-free vector stats (23): flatten on `fullbool === true`, column-wise
        // otherwise (except `sumrow`, which iterates rows when `fullbool !== true`).
        proto.sum = createArgFreeVectorMethod(sum);
        proto.sumsqrd = createArgFreeVectorMethod(sumsqrd);
        proto.sumsqerr = createArgFreeVectorMethod(sumsqerr);
        proto.sumrow = createArgFreeVectorMethod(sumrow, true);
        proto.product = createArgFreeVectorMethod(product);
        proto.min = createArgFreeVectorMethod(min);
        proto.max = createArgFreeVectorMethod(max);
        proto.unique = createArgFreeVectorMethod(unique);
        proto.mean = createArgFreeVectorMethod(mean);
        proto.meansqerr = createArgFreeVectorMethod(meansqerr);
        proto.geomean = createArgFreeVectorMethod(geomean);
        proto.median = createArgFreeVectorMethod(median);
        proto.diff = createArgFreeVectorMethod(diff);
        proto.rank = createArgFreeVectorMethod(rank);
        proto.mode = createArgFreeVectorMethod(mode);
        proto.range = createArgFreeVectorMethod(range);
        proto.deviation = createArgFreeVectorMethod(deviation);
        proto.meandev = createArgFreeVectorMethod(meandev);
        proto.meddev = createArgFreeVectorMethod(meddev);
        proto.coeffvar = createArgFreeVectorMethod(coeffvar);
        proto.quartiles = createArgFreeVectorMethod(quartiles);
        proto.skewness = createArgFreeVectorMethod(skewness);
        proto.kurtosis = createArgFreeVectorMethod(kurtosis);
        // Flagged scalar stats (2): honor sample flag on 1D vectors; flatten population on matrices.
        proto.variance = createFlaggedScalarVectorMethod(variance);
        proto.stdev = createFlaggedScalarVectorMethod(stdev);
        // Specialized parameter/argument-taking stats (3).
        proto.histogram = histogramProto;
        proto.quantiles = quantilesProto;
        proto.percentileOfScore = percentileOfScoreProto;
    }

    /**
     * Attaches all 37 pure vector statistics directly onto `jStat` with explicit static delegation.
     */
    function attachVectorStatics(jStat) {
        jStat.sum = sum;
        jStat.sumsqrd = sumsqrd;
        jStat.sumsqerr = sumsqerr;
        jStat.sumrow = sumrow;
        jStat.product = product;
        jStat.min = min;
        jStat.max = max;
        jStat.unique = unique;
        jStat.mean = mean;
        jStat.meansqerr = meansqerr;
        jStat.geomean = geomean;
        jStat.median = median;
        jStat.cumsum = cumsum;
        jStat.cumprod = cumprod;
        jStat.diff = diff;
        jStat.rank = rank;
        jStat.mode = mode;
        jStat.range = range;
        jStat.variance = variance;
        jStat.pooledvariance = pooledvariance;
        jStat.deviation = deviation;
        jStat.stdev = stdev;
        jStat.pooledstdev = pooledstdev;
        jStat.meandev = meandev;
        jStat.meddev = meddev;
        jStat.coeffvar = coeffvar;
        jStat.quartiles = quartiles;
        jStat.quantiles = quantiles;
        jStat.percentile = percentile;
        jStat.percentileOfScore = percentileOfScore;
        jStat.histogram = histogram;
        jStat.covariance = covariance;
        jStat.corrcoeff = corrcoeff;
        jStat.spearmancoeff = spearmancoeff;
        jStat.stanMoment = stanMoment;
        jStat.skewness = skewness;
        jStat.kurtosis = kurtosis;
    }

    /**
     * Attaches all 37 vector statics onto `jStat` and all 30 vector prototype wrappers onto
     * `jStat.prototype` (`REQ-012`, `REQ-028`, `REQ-038`, `ADR-003`), returning `jStat`.
     */
    function attachVectorMethods(jStat) {
        attachVectorStatics(jStat);
        attachVectorPrototype(jStat.prototype);
        return jStat;
    }

    const HALF_LN_2PI$7 = 0.5 * Math.log(2 * Math.PI);
    function normalPdf(x, mean, std) {
        return Math.exp(-0.5 * Math.log(2 * Math.PI) - Math.log(std) - Math.pow(x - mean, 2) / (2 * std * std));
    }
    /**
     * Evaluates the normal CDF `Phi((x - mean) / std)`.
     * Exported directly for downstream pure-core callers (`noncentralt`, `tukey`, `hypothesis`).
     */
    function normalCdf(x, mean, std) {
        return 0.5 * erfc(-(x - mean) / Math.sqrt(2 * std * std));
    }
    function normalSf(x, mean, std) {
        if (!(std > 0) || Number.isNaN(x) || Number.isNaN(mean)) {
            return NaN;
        }
        const diff = x - mean;
        const z = Number.isFinite(x) && Number.isFinite(mean) && !Number.isFinite(diff)
            ? x / std - mean / std
            : diff / std;
        return 0.5 * erfc(z / Math.SQRT2);
    }
    function normalLogpdf(x, mean, std) {
        if (!(std > 0) || Number.isNaN(x) || Number.isNaN(mean)) {
            return NaN;
        }
        const diff = x - mean;
        const z = Number.isFinite(x) && Number.isFinite(mean) && !Number.isFinite(diff)
            ? x / std - mean / std
            : diff / std;
        return -HALF_LN_2PI$7 - Math.log(std) - 0.5 * z * z;
    }
    /**
     * Evaluates the normal quantile function `mean + std * Phi^-1(p)`.
     * Exported directly for downstream pure-core callers (`hypothesis`).
     */
    function normalInv(p, mean, std) {
        return -1.4142135623730951 * std * erfcinv(2 * p) + mean;
    }
    function normalMean(mean) {
        return mean;
    }
    function normalMedian(mean) {
        return mean;
    }
    function normalMode(mean) {
        return mean;
    }
    function normalSample(mean, std, rng) {
        return randn(rng) * std + mean;
    }
    function normalVariance(mean, std) {
        return std * std;
    }
    function lognormalPdf(x, mu, sigma) {
        if (x <= 0) {
            return 0;
        }
        return Math.exp(-Math.log(x) -
            0.5 * Math.log(2 * Math.PI) -
            Math.log(sigma) -
            Math.pow(Math.log(x) - mu, 2) / (2 * sigma * sigma));
    }
    function lognormalCdf(x, mu, sigma) {
        if (x <= 0) {
            return 0;
        }
        return 0.5 * erfc(-(Math.log(x) - mu) / Math.sqrt(2 * sigma * sigma));
    }
    function lognormalSf(x, mu, sigma) {
        if (!(sigma > 0) || Number.isNaN(x) || Number.isNaN(mu)) {
            return NaN;
        }
        if (x <= 0) {
            return 1;
        }
        const z = (Math.log(x) - mu) / sigma;
        return 0.5 * erfc(z / Math.SQRT2);
    }
    function lognormalLogpdf(x, mu, sigma) {
        if (!(sigma > 0) || Number.isNaN(x) || Number.isNaN(mu)) {
            return NaN;
        }
        if (x <= 0) {
            return -Infinity;
        }
        if (x === Infinity && Number.isFinite(mu) && Number.isFinite(sigma)) {
            return -Infinity;
        }
        const lx = Math.log(x);
        const z = (lx - mu) / sigma;
        return -lx - HALF_LN_2PI$7 - Math.log(sigma) - 0.5 * z * z;
    }
    function lognormalInv(p, mu, sigma) {
        return Math.exp(-1.4142135623730951 * sigma * erfcinv(2 * p) + mu);
    }
    function lognormalMean(mu, sigma) {
        return Math.exp(mu + (sigma * sigma) / 2);
    }
    function lognormalMedian(mu) {
        return Math.exp(mu);
    }
    function lognormalMode(mu, sigma) {
        return Math.exp(mu - sigma * sigma);
    }
    function lognormalSample(mu, sigma, rng) {
        return Math.exp(randn(rng) * sigma + mu);
    }
    function lognormalVariance(mu, sigma) {
        return (Math.exp(sigma * sigma) - 1) * Math.exp(2 * mu + sigma * sigma);
    }
    function cauchyPdf(x, local, scale) {
        if (scale < 0) {
            return 0;
        }
        return scale / (Math.pow(x - local, 2) + Math.pow(scale, 2)) / Math.PI;
    }
    function cauchyCdf(x, local, scale) {
        const z = (x - local) / scale;
        if (z < -1) {
            return Math.atan(-1 / z) / Math.PI;
        }
        if (z > 1) {
            return 1 - Math.atan(1 / z) / Math.PI;
        }
        return Math.atan(z) / Math.PI + 0.5;
    }
    function cauchySf(x, local, scale) {
        if (!(scale > 0) || Number.isNaN(x) || Number.isNaN(local)) {
            return NaN;
        }
        const diff = x - local;
        const z = Number.isFinite(x) && Number.isFinite(local) && !Number.isFinite(diff)
            ? x / scale - local / scale
            : diff / scale;
        if (z > 1) {
            if (!Number.isFinite(z)) {
                if (!Number.isFinite(x)) {
                    return 0;
                }
                const invZ = Number.isFinite(diff) ? scale / diff : (scale / (0.5 * x - 0.5 * local)) * 0.5;
                return Math.atan(invZ) / Math.PI;
            }
            return Math.atan(1 / z) / Math.PI;
        }
        if (z < -1) {
            return 1 - Math.atan(-1 / z) / Math.PI;
        }
        return 0.5 - Math.atan(z) / Math.PI;
    }
    function cauchyLogpdf(x, local, scale) {
        if (!(scale > 0) || Number.isNaN(x) || Number.isNaN(local)) {
            return NaN;
        }
        const diff = x - local;
        const z = Number.isFinite(x) && Number.isFinite(local) && !Number.isFinite(diff)
            ? Math.abs(x / scale - local / scale)
            : Math.abs(diff) / scale;
        if (Number.isNaN(z)) {
            return NaN;
        }
        const logNorm = -Math.log(Math.PI) - Math.log(scale);
        if (!Number.isFinite(z)) {
            if (!Number.isFinite(x)) {
                return -Infinity;
            }
            const logZ = Number.isFinite(diff)
                ? Math.log(Math.abs(diff)) - Math.log(scale)
                : Math.log(Math.abs(0.5 * x - 0.5 * local)) + Math.LN2 - Math.log(scale);
            return logNorm - 2 * logZ;
        }
        if (z > 1e8) {
            const invZ = 1 / z;
            return logNorm - 2 * Math.log(z) - Math.log1p(invZ * invZ);
        }
        return logNorm - Math.log1p(z * z);
    }
    function cauchyInv(p, local, scale) {
        if (p === 0.5) {
            return local;
        }
        if (p < 0.25) {
            return local - scale / Math.tan(Math.PI * p);
        }
        if (p > 0.75) {
            return local + scale / Math.tan(Math.PI * (1 - p));
        }
        return local + scale * Math.tan(Math.PI * (p - 0.5));
    }
    function cauchyMedian(local) {
        return local;
    }
    function cauchyMode(local) {
        return local;
    }
    function cauchySample(local, scale, rng) {
        return randn(rng) * Math.sqrt(1 / (2 * randg(0.5, rng))) * scale + local;
    }
    /**
     * Pure normal continuous distribution
     * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
     */
    const normal = {
        pdf: normalPdf,
        cdf: normalCdf,
        sf: normalSf,
        logpdf: normalLogpdf,
        inv: normalInv,
        mean: normalMean,
        median: normalMedian,
        mode: normalMode,
        sample: normalSample,
        variance: normalVariance,
    };
    /**
     * Pure lognormal continuous distribution
     * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
     */
    const lognormal = {
        pdf: lognormalPdf,
        cdf: lognormalCdf,
        sf: lognormalSf,
        logpdf: lognormalLogpdf,
        inv: lognormalInv,
        mean: lognormalMean,
        median: lognormalMedian,
        mode: lognormalMode,
        sample: lognormalSample,
        variance: lognormalVariance,
    };
    /**
     * Pure Cauchy continuous distribution
     * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `median`, `mode`, `sample`).
     */
    const cauchy = {
        pdf: cauchyPdf,
        cdf: cauchyCdf,
        sf: cauchySf,
        logpdf: cauchyLogpdf,
        inv: cauchyInv,
        median: cauchyMedian,
        mode: cauchyMode,
        sample: cauchySample,
    };

    const HALF_LN_2PI$6 = 0.5 * Math.log(2 * Math.PI);
    const HALF_LN_2 = 0.5 * Math.LN2;
    const SQRT_PI = Math.sqrt(Math.PI);
    const INV_SQRT2$1 = 1 / Math.SQRT2;
    const SERIES_MAX_STEPS$1 = 100000;
    const SERIES_LAMBDA_LIMIT = 1e6;
    /** Positive half-abscissae of 16-point Gauss-Legendre quadrature on `[-1, 1]`. */
    const GL16_X$2 = [
        0.09501250983763744, 0.2816035507792589, 0.4580167776572274, 0.6178762444026438,
        0.755404408355003, 0.8656312023878318, 0.9445750230732326, 0.9894009349916499,
    ];
    /** Matching half-weights of 16-point Gauss-Legendre quadrature on `[-1, 1]`. */
    const GL16_W$2 = [
        0.1894506104550685, 0.1826034150449236, 0.16915651939500254, 0.14959598881657674,
        0.12462897125553388, 0.09515851168249279, 0.06225352393864789, 0.027152459411754096,
    ];
    function stirlerr$2(z) {
        if (z < 15) {
            return gammaln(z) - ((z - 0.5) * Math.log(z) - z + HALF_LN_2PI$6);
        }
        const inv = 1 / z;
        const inv2 = inv * inv;
        return inv * (1 / 12 - inv2 * (1 / 360 - inv2 * (1 / 1260 - inv2 * (1 / 1680 - inv2 / 1188))));
    }
    function bd0Exact$1(u, mu, diff) {
        if (Math.abs(diff) < 0.2 * (0.5 * u + 0.5 * mu)) {
            const s = u + mu;
            const v = diff / s;
            const v2 = v * v;
            let sum = (diff * diff) / s;
            let ej = 2 * u * v;
            for (let j = 1; j <= 30; j += 1) {
                ej *= v2;
                const contrib = ej / (2 * j + 1);
                sum += contrib;
                if (Math.abs(contrib) <= Math.abs(sum) * 1e-16) {
                    break;
                }
            }
            return sum;
        }
        return u * Math.log(u / mu) - diff;
    }
    function logPoissonWeight$1(k, lambda) {
        if (k === 0) {
            return -lambda;
        }
        if (k < 15) {
            return -lambda + k * Math.log(lambda) - gammaln(k + 1);
        }
        return -HALF_LN_2PI$6 - 0.5 * Math.log(k) - stirlerr$2(k) - bd0Exact$1(k, lambda, k - lambda);
    }
    function expm1MinusX(t) {
        if (Math.abs(t) < 1e-4) {
            return t * t * (0.5 + t * (1 / 6 + t * (1 / 24 + t * (1 / 120 + t * (1 / 720 + t / 5040)))));
        }
        return t < -50 ? -1 - t : Math.expm1(t) - t;
    }
    function chi2LogPref(dof) {
        const a = 0.5 * dof;
        return a >= 15
            ? 0.5 * Math.log(dof / Math.PI) - stirlerr$2(a)
            : Math.LN2 + a * Math.log(a) - a - gammaln(a);
    }
    function overflowSafeY(absX, dof) {
        if (absX > 1e100 || dof > 1e150) {
            const sqrtDof = Math.sqrt(dof);
            const largeX = absX >= sqrtDof;
            const r = largeX ? sqrtDof / absX : absX / sqrtDof;
            const r2 = r * r;
            const denom = 1 + r2;
            return largeX
                ? { y: 1 / denom, oneMinusY: r2 / denom }
                : { y: r2 / denom, oneMinusY: 1 / denom };
        }
        const x2 = absX * absX;
        const denom = x2 + dof;
        return { y: x2 / denom, oneMinusY: dof / denom };
    }
    function logBetaTerm(k, ctx) {
        const a = k + 0.5;
        const b = ctx.halfDof;
        const s = a + b;
        if (b < 15) {
            return (-0.5 * Math.log(ctx.dof) +
                (k === 0 ? 0 : k * ctx.logY) +
                (b + 0.5) * ctx.logOmy -
                betaln(a, b));
        }
        if (a >= 15 && ctx.y > 0 && ctx.oneMinusY > 0) {
            const diffB = b * ctx.y - a * ctx.oneMinusY;
            return (-Math.log(ctx.u) +
                0.5 * (Math.log(Math.min(a, b)) + Math.log(Math.max(a, b) / s)) -
                HALF_LN_2PI$6 -
                bd0Exact$1(a, s * ctx.y, -diffB) -
                bd0Exact$1(b, s * ctx.oneMinusY, diffB) +
                stirlerr$2(s) -
                stirlerr$2(a) -
                stirlerr$2(b));
        }
        return (-HALF_LN_2 +
            (k === 0 ? 0 : k * (Math.log(s) + ctx.logY)) +
            (b + 0.5) * ctx.logOmy -
            bd0Exact$1(b, s, -a) +
            stirlerr$2(s) -
            stirlerr$2(b) -
            gammaln(a));
    }
    function erfcHalfScaled(arg, logF) {
        if (arg <= -27) {
            return logF < -745 ? 0 : Math.exp(logF);
        }
        if (arg >= 25) {
            const logVal = logF - arg * arg;
            if (logVal < -745) {
                return 0;
            }
            const inv2 = 0.5 / (arg * arg);
            const poly = 1 - inv2 * (1 - inv2 * (3 - inv2 * (15 - inv2 * (105 - 945 * inv2))));
            return (0.5 * poly * Math.exp(logVal)) / (SQRT_PI * arg);
        }
        if (logF < -745) {
            return 0;
        }
        const e = erfc(arg);
        return e === 0 ? 0 : 0.5 * e * Math.exp(logF);
    }
    function nctPeakQuad(absX, dof, dSigned, extraDof) {
        const sqrtDof = Math.sqrt(dof);
        const logAbsX = Math.log(absX);
        if (absX >= sqrtDof) {
            const r = sqrtDof / absX;
            const aT = 1 + r * r;
            const cT = dof + extraDof;
            const disc = Math.hypot(dSigned, 2 * Math.sqrt(aT * cT));
            const tStar = dSigned >= 0 ? (dSigned + disc) / (2 * aT) : (2 * cT) / (disc - dSigned);
            const vStar = Math.log(tStar) - logAbsX;
            let tShift = 0;
            if (dSigned > 0) {
                const qB = (1 + 2 * r * r) * dSigned;
                const rd = r * dSigned;
                const qC = cT - rd * rd;
                const rad = qB * qB + 4 * aT * qC;
                tShift =
                    rad >= 0 && Math.abs(qC) < 0.25 * qB * qB
                        ? Math.log1p((2 * qC) / ((qB + Math.sqrt(rad)) * dSigned))
                        : Math.log(tStar) - Math.log(dSigned);
            }
            return {
                vStar,
                sigma: 1 / Math.sqrt(tStar * tStar * aT + cT),
                tShift,
                sStar: tStar / absX,
                ux0: tStar,
            };
        }
        const r = absX / sqrtDof;
        const aS = 1 + r * r;
        const bS = r * (dSigned / sqrtDof);
        const cS = 1 + extraDof / dof;
        const disc = Math.hypot(bS, 2 * Math.sqrt(aS * cS));
        const sStar = bS >= 0 ? (bS + disc) / (2 * aS) : (2 * cS) / (disc - bS);
        const vStar = Math.log(sStar);
        const ux0 = absX * sStar;
        let tShift = 0;
        if (dSigned > 0) {
            tShift =
                Math.abs(ux0 - dSigned) < 0.5 * dSigned
                    ? Math.log1p((ux0 - dSigned) / dSigned)
                    : logAbsX + vStar - Math.log(dSigned);
        }
        return { vStar, sigma: 1 / Math.sqrt(dof * (aS * sStar * sStar + cS)), tShift, sStar, ux0 };
    }
    function makeQuadCtx(absX, dof, dSigned, signArg) {
        const logAbsX = Math.log(absX);
        const sameSign = dSigned > 0;
        const v0 = sameSign
            ? Math.abs(dSigned - absX) < 0.5 * Math.max(dSigned, absX)
                ? Math.log1p((dSigned - absX) / absX)
                : Math.log(dSigned) - logAbsX
            : 0;
        return {
            sameSign,
            useShiftedT: sameSign && (Math.abs(v0) <= 1e-3 || dSigned * dSigned >= dof),
            signArg,
            absX,
            logAbsX,
            dSigned,
            v0,
            halfDof: 0.5 * dof,
            logPref: chi2LogPref(dof),
            maxLeft: dof < 1 ? 4 / dof : 4,
        };
    }
    function evalQuadTail(coord, ctx) {
        let arg;
        let vOrig;
        if (ctx.sameSign) {
            const t = ctx.useShiftedT ? coord : coord - ctx.v0;
            vOrig = ctx.useShiftedT ? ctx.v0 + coord : coord;
            arg =
                t > 50
                    ? ctx.signArg * Infinity
                    : t < -50
                        ? -ctx.signArg * ctx.dSigned * INV_SQRT2$1
                        : ctx.signArg * ctx.dSigned * Math.expm1(t) * INV_SQRT2$1;
        }
        else {
            vOrig = coord;
            const ux = ctx.absX > 1e100 || ctx.absX < 1e-100
                ? Math.exp(ctx.logAbsX + vOrig)
                : ctx.absX * Math.exp(vOrig);
            arg = (ux - ctx.dSigned) * INV_SQRT2$1;
        }
        return erfcHalfScaled(arg, ctx.logPref - ctx.halfDof * expm1MinusX(2 * vOrig));
    }
    function integrateTailRay(ctx, start, dir, initStep, limit) {
        const hasLimit = Number.isFinite(limit);
        let total = 0;
        let pos = start;
        let step = initStep;
        for (let i = 0; i < 128; i += 1) {
            const vNow = ctx.sameSign && ctx.useShiftedT ? ctx.v0 + pos : pos;
            const maxStep = dir > 0 ? (vNow < -1 ? Math.min(ctx.maxLeft, Math.max(1, -0.5 * vNow)) : 1) : ctx.maxLeft;
            if (step > maxStep) {
                step = maxStep;
            }
            let hitLimit = false;
            if (hasLimit) {
                const rem = (limit - pos) * dir;
                if (rem <= 0) {
                    break;
                }
                if (step >= rem) {
                    step = rem;
                    hitLimit = true;
                }
            }
            const nxt = hitLimit ? limit : pos + dir * step;
            const mid = 0.5 * (pos + nxt);
            const half = 0.5 * Math.abs(nxt - pos);
            let sum = 0;
            for (let k = 0; k < 8; k += 1) {
                const dx = half * GL16_X$2[k];
                sum += GL16_W$2[k] * (evalQuadTail(mid - dx, ctx) + evalQuadTail(mid + dx, ctx));
            }
            const panelVal = half * sum;
            total += panelVal;
            pos = nxt;
            if (hitLimit || (i >= 3 && total > 0 && panelVal <= total * 1e-16)) {
                break;
            }
            step *= 1.35;
        }
        return total;
    }
    function integrateTailSegment(ctx, left, right, stepLeft, stepRight) {
        const mid = 0.5 * (left + right);
        const halfSpan = mid - left;
        return halfSpan > 0
            ? integrateTailRay(ctx, left, 1, Math.min(stepLeft, halfSpan), mid) +
                integrateTailRay(ctx, right, -1, Math.min(stepRight, halfSpan), mid)
            : 0;
    }
    function nctQuadTail(x, dof, ncp) {
        const absX = Math.abs(x);
        const d = Math.abs(ncp);
        const ctx = makeQuadCtx(absX, dof, -d, 1);
        const peak = nctPeakQuad(absX, dof, -d, 0);
        const total = integrateTailRay(ctx, peak.vStar, -1, 1.5 * peak.sigma, -Infinity) +
            integrateTailRay(ctx, peak.vStar, 1, 1.5 * peak.sigma, Infinity);
        return total > 1 ? 1 : total;
    }
    function nctQuadSameSignSplit(u, dof, d, isSf) {
        const ctx = makeQuadCtx(u, dof, d, isSf ? 1 : -1);
        const sigmaChi2 = 1 / Math.sqrt(2 * dof);
        const stepV0 = Math.min(1 / Math.max(1, d), sigmaChi2);
        const peak = nctPeakQuad(u, dof, d, 0);
        const pV0 = ctx.useShiftedT ? 0 : ctx.v0;
        const pZero = ctx.useShiftedT ? -ctx.v0 : 0;
        const leftIsV0 = pV0 <= pZero;
        const p0 = leftIsV0 ? pV0 : pZero;
        const rawS0 = leftIsV0 ? stepV0 : sigmaChi2;
        const p2 = leftIsV0 ? pZero : pV0;
        const rawS2 = leftIsV0 ? sigmaChi2 : stepV0;
        const p1 = Math.min(p2, Math.max(p0, ctx.useShiftedT ? peak.tShift : peak.vStar));
        const rawS1 = Math.min(peak.sigma, 1);
        const s0 = Math.min(rawS0, rawS1 + (p1 - p0), rawS2 + (p2 - p0));
        const s1 = Math.min(rawS1, rawS0 + (p1 - p0), rawS2 + (p2 - p1));
        const s2 = Math.min(rawS2, rawS1 + (p2 - p1), rawS0 + (p2 - p0));
        let total = integrateTailRay(ctx, p0, -1, s0, -Infinity);
        if (p1 > p0) {
            total += integrateTailSegment(ctx, p0, p1, s0, s1);
        }
        if (p2 > p1) {
            total += integrateTailSegment(ctx, p1, p2, s1, s2);
        }
        total += integrateTailRay(ctx, p2, 1, s2, Infinity);
        return total > 1 ? 1 : total;
    }
    function evalBetaPair(j, pW, qW, ctx) {
        if (ctx.isSf) {
            if (ctx.u > 1e100 && ctx.oneMinusY < 1e-300) {
                const logBase = ctx.halfDof * (Math.log(ctx.dof) - 2 * Math.log(ctx.u)) - Math.log(ctx.halfDof);
                return (pW * Math.exp(logBase - betaln(ctx.halfDof, j + 0.5)) +
                    qW * Math.exp(logBase - betaln(ctx.halfDof, j + 1)));
            }
            const bP = ibeta(ctx.oneMinusY, ctx.halfDof, j + 0.5);
            const bQ = ibeta(ctx.oneMinusY, ctx.halfDof, j + 1);
            return bP === false || bQ === false ? NaN : pW * bP + qW * bQ;
        }
        const bP = ibeta(ctx.y, j + 0.5, ctx.halfDof);
        const bQ = ibeta(ctx.y, j + 1, ctx.halfDof);
        return bP === false || bQ === false ? NaN : pW * bP + qW * bQ;
    }
    function runBetaSeries(jStart, lambda, ctx) {
        const p0 = Math.exp(logPoissonWeight$1(jStart, lambda));
        const q0 = Math.exp(logPoissonWeight$1(jStart + 0.5, lambda));
        const term0 = evalBetaPair(jStart, p0, q0, ctx);
        if (!Number.isFinite(term0)) {
            return NaN;
        }
        let sum = term0;
        for (let dirIdx = 0; dirIdx < 2; dirIdx += 1) {
            const dir = dirIdx === 0 ? 1 : -1;
            let pCur = p0;
            let qCur = q0;
            let prev = term0;
            for (let step = 1; step <= SERIES_MAX_STEPS$1; step += 1) {
                const j = jStart + dir * step;
                if (j < 0) {
                    break;
                }
                pCur *= dir > 0 ? lambda / j : (j + 1) / lambda;
                qCur *= dir > 0 ? lambda / (j + 0.5) : (j + 1.5) / lambda;
                if (pCur === 0 && qCur === 0) {
                    break;
                }
                const term = evalBetaPair(j, pCur, qCur, ctx);
                if (!Number.isFinite(term)) {
                    return NaN;
                }
                sum += term;
                if (step >= 4 &&
                    term <= prev &&
                    (term === 0 || (sum > 0 && term <= sum * 1e-16 * (1 - term / prev)))) {
                    break;
                }
                prev = term;
            }
        }
        return sum;
    }
    function nctSameSignDirect(u, dof, d, isSf) {
        const lambda = 0.5 * d * d;
        const { y, oneMinusY } = overflowSafeY(u, dof);
        if (lambda > SERIES_LAMBDA_LIMIT || dof >= 1e4 || (!isSf && oneMinusY < 0.01)) {
            return nctQuadSameSignSplit(u, dof, d, isSf);
        }
        const halfDof = 0.5 * dof;
        const j0 = Math.floor(lambda);
        const lamY = lambda * y;
        const jPeak = Math.floor(0.5 * (lamY + Math.hypot(lamY, Math.sqrt(4 * lamY * halfDof))));
        const jStart = isSf ? (u > d ? Math.max(j0, jPeak) : j0) : Math.min(j0, jPeak);
        const sum = runBetaSeries(jStart, lambda, { isSf, y, oneMinusY, halfDof, u, dof });
        if (!Number.isFinite(sum)) {
            return NaN;
        }
        const prob = isSf ? 0.5 * sum : 0.5 * erfc(d * INV_SQRT2$1) + 0.5 * sum;
        return prob > 1 ? 1 : prob;
    }
    function logpdfZero(dof, ncp) {
        const halfNcp2 = 0.5 * ncp * ncp;
        if (dof > 1000) {
            const invDof = 1 / dof;
            const invDof2 = invDof * invDof;
            return -HALF_LN_2PI$6 - invDof * (0.25 - invDof2 * (1 / 24 - invDof2 / 20)) - halfNcp2;
        }
        return gammaln(0.5 * (dof + 1)) - halfNcp2 - 0.5 * Math.log(Math.PI * dof) - gammaln(0.5 * dof);
    }
    function logpdfQuad(x, dof, ncp) {
        const absX = Math.abs(x);
        const dSigned = x >= 0 ? ncp : -ncp;
        const peak = nctPeakQuad(absX, dof, dSigned, 1);
        const halfDof = 0.5 * dof;
        const diff0 = dSigned > 0 && Math.abs(peak.tShift) < 0.5
            ? dSigned * Math.expm1(peak.tShift)
            : peak.ux0 - dSigned;
        const gMax = chi2LogPref(dof) -
            HALF_LN_2PI$6 +
            peak.vStar -
            0.5 * diff0 * diff0 -
            halfDof * expm1MinusX(2 * peak.vStar);
        if (!Number.isFinite(gMax)) {
            return gMax;
        }
        const uxDiff = peak.ux0 * diff0;
        const aS2 = halfDof * peak.sStar * peak.sStar;
        const maxLeft = dof < 1 ? 4 / dof : 4;
        let total = 0;
        for (let dirIdx = 0; dirIdx < 2; dirIdx += 1) {
            const dir = dirIdx === 0 ? -1 : 1;
            const maxStep = dir > 0 ? 1 : maxLeft;
            let wingTotal = 0;
            let pos = 0;
            let step = Math.min(1.5 * peak.sigma, maxStep);
            for (let i = 0; i < 128; i += 1) {
                const nxt = pos + dir * step;
                const mid = 0.5 * (pos + nxt);
                const half = 0.5 * Math.abs(nxt - pos);
                let s = 0;
                for (let k = 0; k < 8; k += 1) {
                    const dx = half * GL16_X$2[k];
                    const dvL = mid - dx;
                    const dvR = mid + dx;
                    const uL = peak.ux0 * Math.expm1(dvL);
                    const uR = peak.ux0 * Math.expm1(dvR);
                    const dL = -uxDiff * expm1MinusX(dvL) - 0.5 * uL * uL - aS2 * expm1MinusX(2 * dvL);
                    const dR = -uxDiff * expm1MinusX(dvR) - 0.5 * uR * uR - aS2 * expm1MinusX(2 * dvR);
                    s += GL16_W$2[k] * ((dL < -745 ? 0 : Math.exp(dL)) + (dR < -745 ? 0 : Math.exp(dR)));
                }
                const pv = half * s;
                wingTotal += pv;
                pos = nxt;
                if (i >= 3 && wingTotal > 0 && pv <= wingTotal * 1e-16) {
                    break;
                }
                step = Math.min(step * 1.35, maxStep);
            }
            total += wingTotal;
        }
        return gMax + Math.log(total);
    }
    function logpdfSeriesSameSign(u, dof, d) {
        const lambda = 0.5 * d * d;
        if (lambda > SERIES_LAMBDA_LIMIT) {
            return logpdfQuad(u, dof, d);
        }
        const { y, oneMinusY } = overflowSafeY(u, dof);
        const halfDof = 0.5 * dof;
        const lamY = lambda * y;
        const j0 = Math.floor(0.5 * (lamY + Math.hypot(lamY, Math.sqrt(4 * lamY * halfDof))));
        if (!Number.isFinite(j0) || j0 > SERIES_LAMBDA_LIMIT) {
            return logpdfQuad(u, dof, d);
        }
        const sqrtDof = Math.sqrt(dof);
        const r = u / sqrtDof;
        let logY;
        let logOmy;
        if (r < 1e-8) {
            const r2 = r * r;
            logY = 2 * Math.log(u) - Math.log(dof) - Math.log1p(r2);
            logOmy = -Math.log1p(r2);
        }
        else if (r > 1e8) {
            const invR = sqrtDof / u;
            const invR2 = invR * invR;
            logY = -Math.log1p(invR2);
            logOmy = Math.log(dof) - 2 * Math.log(u) - Math.log1p(invR2);
        }
        else {
            logY = oneMinusY < 0.5 ? Math.log1p(-oneMinusY) : Math.log(y);
            logOmy = y < 0.5 ? Math.log1p(-y) : Math.log(oneMinusY);
        }
        const ctx = { dof, halfDof, u, y, oneMinusY, logY, logOmy };
        const lp0 = logPoissonWeight$1(j0, lambda) + logBetaTerm(j0, ctx);
        const lq0 = logPoissonWeight$1(j0 + 0.5, lambda) + logBetaTerm(j0 + 0.5, ctx);
        const logMax = Math.max(lp0, lq0);
        if (!Number.isFinite(logMax)) {
            return logMax;
        }
        const term0 = Math.exp(lp0 - logMax) + Math.exp(lq0 - logMax);
        let sum = term0;
        for (let dirIdx = 0; dirIdx < 2; dirIdx += 1) {
            const dir = dirIdx === 0 ? 1 : -1;
            let prev = term0;
            for (let step = 1; step <= SERIES_MAX_STEPS$1; step += 1) {
                const j = j0 + dir * step;
                if (j < 0) {
                    break;
                }
                const lp = logPoissonWeight$1(j, lambda) + logBetaTerm(j, ctx) - logMax;
                const lq = logPoissonWeight$1(j + 0.5, lambda) + logBetaTerm(j + 0.5, ctx) - logMax;
                const term = (lp < -745 ? 0 : Math.exp(lp)) + (lq < -745 ? 0 : Math.exp(lq));
                sum += term;
                if (step >= 4 && term <= prev && (term === 0 || term <= sum * 1e-16 * (1 - term / prev))) {
                    break;
                }
                prev = term;
            }
        }
        return logMax + Math.log(sum);
    }
    /**
     * Evaluates the cancellation-free noncentral t CDF `P(T_{dof, ncp} <= x)` for finite non-zero `ncp`.
     */
    function noncentraltCdfCore(x, dof, ncp) {
        if (x === 0) {
            return 0.5 * erfc(ncp * INV_SQRT2$1);
        }
        const lambda = 0.5 * ncp * ncp;
        if (!Number.isFinite(lambda) || Math.floor(lambda) >= Number.MAX_SAFE_INTEGER) {
            return NaN;
        }
        if (x < 0 && ncp > 0) {
            return nctQuadTail(x, dof, ncp);
        }
        if (x > 0 && ncp < 0) {
            return Math.max(0, 1 - nctQuadTail(-x, dof, -ncp));
        }
        if (x < 0 && ncp < 0) {
            const u = -x;
            const d = -ncp;
            const { oneMinusY } = overflowSafeY(u, dof);
            if (oneMinusY >= 1e-12 && (u <= d || (u < 0.5 && u * u < dof))) {
                return Math.max(0, 1 - nctSameSignDirect(u, dof, d, false));
            }
            return nctSameSignDirect(u, dof, d, true);
        }
        if (x > ncp && !(x < 0.5 && x * x < dof)) {
            const sf = nctSameSignDirect(x, dof, ncp, true);
            if (sf <= 0.5) {
                return Math.max(0, 1 - sf);
            }
        }
        return nctSameSignDirect(x, dof, ncp, false);
    }
    /**
     * Evaluates the cancellation-free noncentral t survival function `P(T_{dof, ncp} > x)`
     * with exact sign-flip symmetry `noncentraltSfCore(x, dof, ncp) === noncentraltCdfCore(-x, dof, -ncp)`.
     */
    function noncentraltSfCore(x, dof, ncp) {
        return noncentraltCdfCore(-x, dof, -ncp);
    }
    /**
     * Evaluates the direct log-space noncentral t density `ln f(x; dof, ncp)` for finite non-zero `ncp`.
     */
    function noncentraltLogpdfCore(x, dof, ncp) {
        if (x === 0 || (Math.abs(x) < 1e-14 && Math.abs(x * ncp) < 1e-13)) {
            return logpdfZero(dof, ncp);
        }
        const lambda = 0.5 * ncp * ncp;
        if (!Number.isFinite(lambda) || Math.floor(lambda) >= Number.MAX_SAFE_INTEGER) {
            return NaN;
        }
        return x * ncp > 0
            ? logpdfSeriesSameSign(Math.abs(x), dof, Math.abs(ncp))
            : logpdfQuad(x, dof, ncp);
    }
    function nctInvResidual(x, p, qTail, dof, ncp) {
        return p > 0.5 ? qTail - noncentraltSfCore(x, dof, ncp) : noncentraltCdfCore(x, dof, ncp) - p;
    }
    function nctInvInitialGuess(z, dof, ncp) {
        if (dof > 1) {
            const aJw = 1 - (z * z) / (2 * dof);
            const rad = 1 + (ncp * ncp - z * z) / (2 * dof);
            if (aJw > 0.1 && rad >= 0) {
                return (ncp + z * Math.sqrt(rad)) / aJw;
            }
        }
        const logS = 0.5 * Math.log(2 / dof) + (Math.log(0.5) + gammaln(0.5 * dof + 1)) / dof;
        const raw = (ncp + z) * (logS > 345 ? 1e150 : Math.exp(logS));
        return Number.isFinite(raw) ? raw : ncp + z;
    }
    function nctInvBracket(x0, p, qTail, dof, ncp) {
        const r0 = nctInvResidual(x0, p, qTail, dof, ncp);
        if (Number.isNaN(r0)) {
            return { exact: NaN, lo: NaN, hi: NaN };
        }
        if (r0 === 0) {
            return { exact: x0, lo: x0, hi: x0 };
        }
        const dir = r0 < 0 ? 1 : -1;
        let prevX = x0;
        let step = Math.max(1, Math.abs(x0) * 0.25);
        for (let i = 0; i < 600; i += 1) {
            const nextX = prevX + dir * step;
            if (!Number.isFinite(nextX)) {
                return { exact: dir > 0 ? Infinity : -Infinity, lo: NaN, hi: NaN };
            }
            const r = nctInvResidual(nextX, p, qTail, dof, ncp);
            if (Number.isNaN(r)) {
                return { exact: NaN, lo: NaN, hi: NaN };
            }
            if (r === 0) {
                return { exact: nextX, lo: nextX, hi: nextX };
            }
            if ((dir > 0 && r > 0) || (dir < 0 && r < 0)) {
                return dir > 0 ? { exact: NaN, lo: prevX, hi: nextX } : { exact: NaN, lo: nextX, hi: prevX };
            }
            prevX = nextX;
            step *= Math.abs(nextX) > 1e6 ? 4 : 2;
        }
        return { exact: NaN, lo: NaN, hi: NaN };
    }
    /**
     * Evaluates the continuous noncentral t quantile `F^{-1}(p; dof, ncp)` for `0 < p < 1`
     * and finite non-zero `ncp` using upper-tail-safe residuals and safeguarded log-Newton/bisection.
     */
    function noncentraltInvCore(p, dof, ncp) {
        const lambda = 0.5 * ncp * ncp;
        if (!Number.isFinite(lambda) || Math.floor(lambda) >= Number.MAX_SAFE_INTEGER) {
            return NaN;
        }
        const qTail = 1 - p;
        const z = p <= 0.5 ? -Math.SQRT2 * erfcinv(2 * p) : Math.SQRT2 * erfcinv(2 * qTail);
        const bracket = nctInvBracket(nctInvInitialGuess(z, dof, ncp), p, qTail, dof, ncp);
        if (!Number.isNaN(bracket.exact)) {
            return bracket.exact;
        }
        if (Number.isNaN(bracket.lo) || Number.isNaN(bracket.hi)) {
            return NaN;
        }
        let lo = bracket.lo;
        let hi = bracket.hi;
        let x = 0.5 * (lo + hi);
        let prevWidth = hi - lo;
        for (let iter = 0; iter < 100; iter += 1) {
            const err = nctInvResidual(x, p, qTail, dof, ncp);
            if (Number.isNaN(err)) {
                return NaN;
            }
            if (err === 0) {
                return x;
            }
            if (err < 0) {
                lo = x;
            }
            else {
                hi = x;
            }
            const width = hi - lo;
            const tol = 1e-13 * Math.max(1, Math.abs(x));
            if (width <= tol) {
                return 0.5 * (lo + hi);
            }
            const logPdf = noncentraltLogpdfCore(x, dof, ncp);
            const step = Number.isFinite(logPdf)
                ? (err > 0 ? 1 : -1) * Math.exp(Math.log(Math.abs(err)) - logPdf)
                : NaN;
            const cand = x - step;
            const useNewton = Number.isFinite(cand) && cand > lo && cand < hi && (iter <= 4 || width <= 0.75 * prevWidth);
            const nextX = useNewton
                ? cand
                : lo > 0 && hi / lo > 10
                    ? Math.sqrt(lo * hi)
                    : hi < 0 && lo / hi > 10
                        ? -Math.sqrt(lo * hi)
                        : 0.5 * (lo + hi);
            if (Math.abs(nextX - x) <= tol) {
                return nextX;
            }
            prevWidth = width;
            x = nextX;
        }
        return 0.5 * (lo + hi);
    }

    const HALF_LN_2PI$5 = 0.5 * Math.log(2 * Math.PI);
    const SQRT_2PI$2 = Math.sqrt(2 * Math.PI);
    function laplaceSign(x) {
        return x / Math.abs(x);
    }
    function laplacePdf(x, mu, b) {
        return b <= 0 ? 0 : Math.exp(-Math.abs(x - mu) / b) / (2 * b);
    }
    function laplaceCdf(x, mu, b) {
        if (b <= 0) {
            return 0;
        }
        return x < mu ? 0.5 * Math.exp((x - mu) / b) : 1 - 0.5 * Math.exp(-(x - mu) / b);
    }
    function laplaceSf(x, mu, b) {
        if (Number.isNaN(x) || Number.isNaN(mu) || Number.isNaN(b)) {
            return NaN;
        }
        if (b <= 0) {
            return 0;
        }
        const diff = x - mu;
        const z = Number.isFinite(x) && Number.isFinite(mu) && !Number.isFinite(diff) ? x / b - mu / b : diff / b;
        return x > mu ? 0.5 * Math.exp(-z) : 1 - 0.5 * Math.exp(z);
    }
    function laplaceLogpdf(x, mu, b) {
        if (Number.isNaN(x) || Number.isNaN(mu) || Number.isNaN(b)) {
            return NaN;
        }
        if (b <= 0) {
            return -Infinity;
        }
        const diff = x - mu;
        const absZ = Number.isFinite(x) && Number.isFinite(mu) && !Number.isFinite(diff)
            ? Math.abs(x / b - mu / b)
            : Math.abs(diff) / b;
        return -Math.LN2 - Math.log(b) - absZ;
    }
    function laplaceInv(p, mu, b) {
        if (!(b > 0) ||
            !Number.isFinite(mu) ||
            !Number.isFinite(b) ||
            Number.isNaN(p) ||
            p < 0 ||
            p > 1) {
            return NaN;
        }
        if (p === 0) {
            return -Infinity;
        }
        if (p === 1) {
            return Infinity;
        }
        if (p === 0.5) {
            return mu;
        }
        const z = p < 0.5 ? Math.log(2 * p) : -Math.log(2 * (1 - p));
        const delta = b * z;
        return Number.isFinite(delta) ? mu + delta : b * (mu / b + z);
    }
    function laplaceMean(mu) {
        return mu;
    }
    function laplaceMedian(mu) {
        return mu;
    }
    function laplaceMode(mu) {
        return mu;
    }
    function laplaceSample(mu, b, rng) {
        const u = invokeRng(rng) - 0.5;
        return mu - b * laplaceSign(u) * Math.log(1 - 2 * Math.abs(u));
    }
    function laplaceVariance(mu, b) {
        return 2 * b * b;
    }
    /**
     * Evaluates the Student's t probability density function `f(x; dof)`.
     * Exported directly for downstream pure-core callers (`noncentralt`, `hypothesis`, `models`).
     */
    function studenttPdf(x, dof) {
        const effDof = dof > 1e100 ? 1e100 : dof;
        if (effDof > 1000) {
            const invDof = 1 / effDof;
            const invDof2 = invDof * invDof;
            const logNorm = -0.5 * Math.log(2 * Math.PI) - invDof * (0.25 - invDof2 * (1 / 24 - invDof2 / 20));
            return Math.exp(logNorm - 0.5 * (effDof + 1) * Math.log1p((x * x) / effDof));
        }
        const b = betafn(0.5, effDof / 2);
        if (b === undefined) {
            return NaN;
        }
        return (1 / (Math.sqrt(effDof) * b)) * Math.pow(1 + (x * x) / effDof, -((effDof + 1) / 2));
    }
    /**
     * Evaluates the cancellation-free Student's t survival function `P(T_dof > x)`.
     * Exported directly as a leaf helper for downstream pure-core callers (`hypothesis`).
     */
    function studenttSf(x, dof) {
        if (!(dof > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x === Infinity) {
            return 0;
        }
        if (x === -Infinity) {
            return 1;
        }
        const absX = Math.abs(x);
        let halfTail;
        if (!Number.isFinite(dof)) {
            halfTail = 0.5 * erfc(absX / Math.SQRT2);
        }
        else if (dof >= 1e10 && absX < 1e3 && absX * absX < 1e-4 * dof) {
            const x2 = absX * absX;
            const phi = Math.exp(-0.5 * x2) / SQRT_2PI$2;
            const c1 = (absX * (x2 + 1)) / (4 * dof);
            const c2 = (absX * (((3 * x2 - 7) * x2 - 5) * x2 - 3)) / (96 * dof * dof);
            halfTail = 0.5 * erfc(absX / Math.SQRT2) + phi * (c1 + c2);
        }
        else if (absX < 0.5 && absX * absX < dof) {
            const x2 = absX * absX;
            const res = ibeta(x2 / (x2 + dof), 0.5, dof / 2);
            halfTail = res === false ? NaN : 0.5 - 0.5 * res;
        }
        else {
            const t = absX > 1e100 ? dof / absX / (absX + dof / absX) : dof / (absX * absX + dof);
            if (absX > 1e100 && t < 1e-300) {
                const a = 0.5 * dof;
                halfTail = Math.exp(a * (Math.log(dof) - 2 * Math.log(absX)) - betaln(a, 0.5) - Math.log(2 * a));
            }
            else {
                const res = ibeta(t, dof / 2, 0.5);
                halfTail = res === false ? NaN : 0.5 * res;
            }
        }
        return x >= 0 ? halfTail : 1 - halfTail;
    }
    /**
     * Evaluates the Student's t cumulative distribution function `P(T_dof <= x)`.
     * Preserves legacy `NaN` for non-finite `x` and shares cancellation-free `studenttSf` for all finite `x`.
     * Exported directly for downstream pure-core callers (`noncentralt`, `hypothesis`, `models`).
     */
    function studenttCdf(x, dof) {
        if (!(dof > 0) || !Number.isFinite(x)) {
            return NaN;
        }
        return x < 0 ? studenttSf(-x, dof) : 1 - studenttSf(x, dof);
    }
    function studenttLogpdf(x, dof) {
        if (!(dof > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (!Number.isFinite(x)) {
            return -Infinity;
        }
        const effDof = dof > 1e100 ? 1e100 : dof;
        let logNorm;
        if (effDof > 1000) {
            const invDof = 1 / effDof;
            const invDof2 = invDof * invDof;
            logNorm = -HALF_LN_2PI$5 - invDof * (0.25 - invDof2 * (1 / 24 - invDof2 / 20));
        }
        else {
            logNorm = -0.5 * Math.log(effDof) - betaln(0.5, effDof / 2);
        }
        const absX = Math.abs(x);
        const sqrtDof = Math.sqrt(effDof);
        const u = absX / sqrtDof;
        const log1pTerm = u > 1e8
            ? 2 * Math.log(absX) - Math.log(effDof) + Math.log1p((sqrtDof / absX) * (sqrtDof / absX))
            : Math.log1p(u * u);
        return logNorm - 0.5 * (effDof + 1) * log1pTerm;
    }
    /**
     * Evaluates the Student's t quantile function `F^{-1}(p; dof)`.
     * Exported directly for downstream pure-core callers (`hypothesis`, `models`).
     */
    function studenttInv(p, dof) {
        let x = ibetainv(2 * Math.min(p, 1 - p), 0.5 * dof, 0.5);
        x = Math.sqrt((dof * (1 - x)) / x);
        return p > 0.5 ? x : -x;
    }
    function studenttMean(dof) {
        return dof > 1 ? 0 : undefined;
    }
    function studenttMedian() {
        return 0;
    }
    function studenttMode() {
        return 0;
    }
    function studenttSample(dof, rng) {
        return randn(rng) * Math.sqrt(dof / (2 * randg(dof / 2, rng)));
    }
    function studenttVariance(dof) {
        return dof > 2 ? dof / (dof - 2) : dof > 1 ? Infinity : undefined;
    }
    function noncentraltCdf(x, dof, ncp) {
        if (!(dof > 0) || !Number.isFinite(dof) || !Number.isFinite(ncp) || !Number.isFinite(x)) {
            return NaN;
        }
        if (Math.abs(ncp) < 1e-14) {
            return studenttCdf(x, dof);
        }
        return noncentraltCdfCore(x, dof, ncp);
    }
    function noncentraltSf(x, dof, ncp) {
        if (!(dof > 0) || !Number.isFinite(dof) || !Number.isFinite(ncp) || Number.isNaN(x)) {
            return NaN;
        }
        if (x === Infinity) {
            return 0;
        }
        if (x === -Infinity) {
            return 1;
        }
        if (Math.abs(ncp) < 1e-14) {
            return studenttSf(x, dof);
        }
        return noncentraltSfCore(x, dof, ncp);
    }
    function noncentraltLogpdf(x, dof, ncp) {
        if (!(dof > 0) || !Number.isFinite(dof) || !Number.isFinite(ncp) || Number.isNaN(x)) {
            return NaN;
        }
        if (!Number.isFinite(x)) {
            return -Infinity;
        }
        if (Math.abs(ncp) < 1e-14) {
            return studenttLogpdf(x, dof);
        }
        return noncentraltLogpdfCore(x, dof, ncp);
    }
    function noncentraltPdf(x, dof, ncp) {
        if (!(dof > 0) || !Number.isFinite(dof) || !Number.isFinite(ncp) || Number.isNaN(x)) {
            return NaN;
        }
        if (!Number.isFinite(x)) {
            return 0;
        }
        if (Math.abs(ncp) < 1e-14) {
            return studenttPdf(x, dof);
        }
        return Math.exp(noncentraltLogpdfCore(x, dof, ncp));
    }
    function noncentraltInv(p, dof, ncp) {
        if (!(dof > 0) ||
            !Number.isFinite(dof) ||
            !Number.isFinite(ncp) ||
            Number.isNaN(p) ||
            p < 0 ||
            p > 1) {
            return NaN;
        }
        if (p === 0) {
            return -Infinity;
        }
        if (p === 1) {
            return Infinity;
        }
        if (Math.abs(ncp) < 1e-14) {
            return studenttInv(p, dof);
        }
        return noncentraltInvCore(p, dof, ncp);
    }
    /**
     * Pure Laplace continuous distribution
     * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
     */
    const laplace = {
        pdf: laplacePdf,
        cdf: laplaceCdf,
        sf: laplaceSf,
        logpdf: laplaceLogpdf,
        inv: laplaceInv,
        mean: laplaceMean,
        median: laplaceMedian,
        mode: laplaceMode,
        sample: laplaceSample,
        variance: laplaceVariance,
    };
    /**
     * Pure Student's t continuous distribution
     * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
     */
    const studentt = {
        pdf: studenttPdf,
        cdf: studenttCdf,
        sf: studenttSf,
        logpdf: studenttLogpdf,
        inv: studenttInv,
        mean: studenttMean,
        median: studenttMedian,
        mode: studenttMode,
        sample: studenttSample,
        variance: studenttVariance,
    };
    /**
     * Pure noncentral t continuous distribution (`pdf`, `cdf`, `sf`, `logpdf`, `inv`).
     */
    const noncentralt = {
        pdf: noncentraltPdf,
        cdf: noncentraltCdf,
        sf: noncentraltSf,
        logpdf: noncentraltLogpdf,
        inv: noncentraltInv,
    };

    const TWO_PI = 2 * Math.PI;
    const INV_2PI = 1 / TWO_PI;
    const INV_PI = 1 / Math.PI;
    const HALF_LN_2PI$4 = 0.5 * Math.log(TWO_PI);
    const LOG_PI = Math.log(Math.PI);
    /** Positive half-abscissae of 16-point Gauss-Legendre quadrature on `[-1, 1]`. */
    const GL16_X$1 = [
        0.09501250983763744, 0.2816035507792589, 0.4580167776572274, 0.6178762444026438,
        0.755404408355003, 0.8656312023878318, 0.9445750230732326, 0.9894009349916499,
    ];
    /** Matching half-weights of 16-point Gauss-Legendre quadrature on `[-1, 1]`. */
    const GL16_W$1 = [
        0.1894506104550685, 0.1826034150449236, 0.16915651939500254, 0.14959598881657674,
        0.12462897125553388, 0.09515851168249279, 0.06225352393864789, 0.027152459411754096,
    ];
    function gl16Unit(lo, hi, h) {
        const half = 0.5 * (hi - lo);
        const mid = 0.5 * (lo + hi);
        const halfH2 = 0.5 * h * h;
        let sum = 0;
        for (let i = 0; i < 8; i += 1) {
            const dx = half * GL16_X$1[i];
            const t1 = mid - dx;
            const t2 = mid + dx;
            const t1Sq = t1 * t1;
            const t2Sq = t2 * t2;
            sum +=
                GL16_W$1[i] * (Math.exp(-halfH2 * t1Sq) / (1 + t1Sq) + Math.exp(-halfH2 * t2Sq) / (1 + t2Sq));
        }
        return half * sum;
    }
    function owensTUnit(h, a) {
        const b = Math.min(a, 9.5 / h);
        const mid = 0.5 * b;
        const integral = gl16Unit(0, mid, h) + gl16Unit(mid, b, h);
        if (integral <= 0) {
            return 0;
        }
        const halfH2 = 0.5 * h * h;
        if (halfH2 > 650) {
            return Math.exp(-halfH2 + Math.log(integral * INV_2PI));
        }
        return Math.exp(-halfH2) * integral * INV_2PI;
    }
    function gl16TailScaled(lo, hi, ctx) {
        const half = 0.5 * (hi - lo);
        const mid = 0.5 * (lo + hi);
        let sum = 0;
        for (let i = 0; i < 8; i += 1) {
            const dx = half * GL16_X$1[i];
            const u1 = mid - dx;
            const u2 = mid + dx;
            const w1 = ctx.hs * u1;
            const w2 = ctx.hs * u2;
            const d1 = ctx.b + u1;
            const d2 = ctx.b + u2;
            const v1 = Math.exp(-0.5 * w1 * (2 * ctx.ha + w1)) / (ctx.r2 + d1 * d1);
            const v2 = Math.exp(-0.5 * w2 * (2 * ctx.ha + w2)) / (ctx.r2 + d2 * d2);
            sum += GL16_W$1[i] * (v1 + v2);
        }
        return half * sum;
    }
    function quad4TailScaled(uMax, ctx) {
        const p1 = 0.08 * uMax;
        const p2 = 0.25 * uMax;
        const p3 = 0.55 * uMax;
        return (gl16TailScaled(0, p1, ctx) +
            gl16TailScaled(p1, p2, ctx) +
            gl16TailScaled(p2, p3, ctx) +
            gl16TailScaled(p3, uMax, ctx));
    }
    function gl16TailPhi(lo, hi, h) {
        const half = 0.5 * (hi - lo);
        const mid = 0.5 * (lo + hi);
        let sum = 0;
        for (let i = 0; i < 8; i += 1) {
            const dx = half * GL16_X$1[i];
            const z1 = h / Math.sin(mid - dx);
            const z2 = h / Math.sin(mid + dx);
            sum += GL16_W$1[i] * (Math.exp(-0.5 * z1 * z1) + Math.exp(-0.5 * z2 * z2));
        }
        return half * sum;
    }
    function integrateTailPhi(h, a, rad) {
        const phiMax = Math.atan(1 / a);
        const phiMin = Math.atan(h / rad);
        if (phiMin <= 0) {
            return a > 1 ? phiMax / Math.PI : 0.5 - Math.atan(a) / Math.PI;
        }
        if (phiMin >= phiMax) {
            return 0;
        }
        const phiFlat = h < 1e-8 ? Math.min(phiMax, h * 1e8) : phiMax;
        let lo = phiMin;
        let total = 0;
        for (let iter = 0; iter < 32 && lo < phiFlat; iter += 1) {
            const next = lo * 2.5;
            const hi = iter < 31 && next > lo && next < phiFlat ? next : phiFlat;
            total += gl16TailPhi(lo, hi, h);
            lo = hi;
        }
        return (total + (phiMax - phiFlat)) * INV_PI;
    }
    /**
     * Evaluates Owen's T function `T(h, a) = (1 / (2*pi)) * integral_0^a exp(-0.5*h^2*(1+t^2)) / (1+t^2) dt`
     * to `<= 1e-14` absolute accuracy across the entire `(h, a)` plane.
     */
    function owensT(h, a) {
        if (Number.isNaN(h) || Number.isNaN(a)) {
            return NaN;
        }
        if (a === 0 || !Number.isFinite(h)) {
            return 0;
        }
        if (!Number.isFinite(a)) {
            const lim = 0.25 * erfc(Math.abs(h) / Math.SQRT2);
            return a < 0 ? (lim === 0 ? 0 : -lim) : lim;
        }
        if (h === 0) {
            return Math.atan(a) / TWO_PI;
        }
        const absH = Math.abs(h);
        const absA = Math.abs(a);
        const sign = a < 0 ? -1 : 1;
        if (absH >= 40) {
            return 0;
        }
        if (absA === 1) {
            const q = 0.5 * erfc(absH / Math.SQRT2);
            const val = 0.5 * q * (1 - q);
            return val === 0 ? 0 : sign * val;
        }
        if (absA > 1) {
            const ah = absA * absH;
            const q1 = 0.5 * erfc(absH / Math.SQRT2);
            const q2 = !Number.isFinite(ah) ? 0 : 0.5 * erfc(ah / Math.SQRT2);
            const p1 = normalCdf(absH, 0, 1);
            const p2 = !Number.isFinite(ah) ? 1 : normalCdf(ah, 0, 1);
            const base = 0.5 * q1 * p2 + 0.5 * q2 * p1;
            const sub = !Number.isFinite(ah) || ah >= 40 ? 0 : owensTUnit(ah, 1 / absA);
            const val = base - sub;
            return val <= 0 ? 0 : sign * val;
        }
        const val = owensTUnit(absH, absA);
        return val === 0 ? 0 : sign * val;
    }
    /**
     * Evaluates the cancellation-free opposite-skew tail `Phi(-h) - 2 * T(h, a)` for `h >= 0, a >= 0`
     * directly via strictly positive quadrature over `[a, Infinity)`.
     */
    function skewnormalLowerTail(h, a) {
        if (Number.isNaN(h) || Number.isNaN(a) || h < 0 || a < 0) {
            return NaN;
        }
        if (!Number.isFinite(h) || !Number.isFinite(a)) {
            return 0;
        }
        if (a === 0) {
            return 0.5 * erfc(h / Math.SQRT2);
        }
        if (h === 0) {
            return a > 1 ? Math.atan(1 / a) / Math.PI : 0.5 - Math.atan(a) / Math.PI;
        }
        const q = 0.5 * erfc(h / Math.SQRT2);
        const atOne = q * q;
        if (a === 1) {
            return atOne;
        }
        const ha = h * a;
        if (h >= 39 || ha >= 39) {
            return 0;
        }
        const e0 = 0.5 * (h * h + ha * ha);
        if (e0 > 746) {
            return 0;
        }
        const rad = Math.sqrt(ha * ha + 90);
        if (a < 1) {
            const xMax = Math.min(1 - a, 90 / (h * (rad + ha)));
            const integral = quad4TailScaled(xMax, { hs: h, ha, b: a, r2: 1 });
            const delta = integral <= 0
                ? 0
                : e0 > 650
                    ? Math.exp(-e0 - LOG_PI + Math.log(integral))
                    : Math.exp(-e0) * integral * INV_PI;
            const val = atOne + delta;
            return val > q ? q : val;
        }
        const hs = h + ha;
        const uMax = hs > 0 ? 90 / (hs * (rad + ha)) : Infinity;
        let val;
        if (uMax <= 4) {
            const s = 1 + a;
            const r = 1 / s;
            const integral = quad4TailScaled(uMax, { hs, ha, b: a / s, r2: r * r });
            if (integral <= 0) {
                return 0;
            }
            val =
                e0 > 650 || s > 1e100
                    ? Math.exp(-e0 - LOG_PI - Math.log(s) + Math.log(integral))
                    : (Math.exp(-e0) * integral * INV_PI) / s;
        }
        else {
            val = integrateTailPhi(h, a, rad);
        }
        return val > atOne ? atOne : val;
    }
    /**
     * Evaluates `ln(Phi(u))` accurately across all real `u` without floating-point underflow in deep
     * lower tails (`u << -38`) or cancellation near `Phi(u) -> 1`.
     */
    function logNormalCdf(u) {
        if (Number.isNaN(u)) {
            return NaN;
        }
        if (u === Infinity) {
            return 0;
        }
        if (u === -Infinity) {
            return -Infinity;
        }
        if (u > 0) {
            const q = 0.5 * erfc(u / Math.SQRT2);
            return q === 0 ? 0 : Math.log1p(-q);
        }
        if (u >= -5) {
            return Math.log(0.5 * erfc(-u / Math.SQRT2));
        }
        const x = -u;
        const halfX2 = 0.5 * x * x;
        if (!Number.isFinite(halfX2)) {
            return -Infinity;
        }
        let f = x;
        let c = x;
        let d = 0;
        for (let k = 1; k <= 200; k += 1) {
            d = 1 / (x + k * d);
            c = x + k / c;
            const delta = c * d;
            f *= delta;
            if (Math.abs(delta - 1) <= 1e-16) {
                break;
            }
        }
        return -halfX2 - HALF_LN_2PI$4 - Math.log(f);
    }

    const HALF_LN_2PI$3 = 0.5 * Math.log(2 * Math.PI);
    const LN2_MINUS_HALF_LN_2PI = Math.LN2 - HALF_LN_2PI$3;
    const SQRT_2_OVER_PI = Math.sqrt(2 / Math.PI);
    const TWO_OVER_SQRT_PI = 2 / Math.sqrt(Math.PI);
    const INV_SQRT2 = 1 / Math.SQRT2;
    const MIN_NORMAL$1 = 2.2250738585072014e-308;
    function isInvalidParams$1(location, scale, alpha) {
        return (!(scale > 0) || !Number.isFinite(scale) || !Number.isFinite(location) || !Number.isFinite(alpha));
    }
    function standardizedZ(x, location, scale) {
        const diff = x - location;
        return Number.isFinite(diff) ? diff / scale : x / scale - location / scale;
    }
    function affineLocationScale(location, scale, z) {
        const scaled = scale * z;
        if (Number.isFinite(scaled)) {
            return location + scaled;
        }
        if (!Number.isFinite(z)) {
            return scaled;
        }
        const ratio = location / scale;
        if (!Number.isFinite(ratio)) {
            return scaled;
        }
        return scale * (ratio + z);
    }
    function skewDelta(alpha) {
        return alpha / Math.hypot(1, alpha);
    }
    function erfPos(u) {
        if (u < 0.5) {
            const negU2 = -(u * u);
            let term = u;
            let sum = u;
            for (let k = 1; k <= 20; k += 1) {
                term = (term * negU2) / k;
                const contrib = term / (2 * k + 1);
                sum += contrib;
                if (Math.abs(contrib) <= Math.abs(sum) * 1e-16) {
                    break;
                }
            }
            return TWO_OVER_SQRT_PI * sum;
        }
        return erf(u);
    }
    function stdLogpdf(z, alpha) {
        return LN2_MINUS_HALF_LN_2PI - 0.5 * z * z + logNormalCdf(alpha * z);
    }
    function stdCdf(z, alpha) {
        if (z === -Infinity) {
            return 0;
        }
        if (z === Infinity) {
            return 1;
        }
        if (z <= 0 && alpha > 0) {
            return skewnormalLowerTail(z === 0 ? 0 : -z, alpha);
        }
        if (z >= 0 && alpha < 0) {
            return 1 - skewnormalLowerTail(z === 0 ? 0 : z, -alpha);
        }
        if (z > 0 && alpha > 1) {
            const az = alpha * z;
            const erfTerm = erfPos(z * INV_SQRT2);
            if (!Number.isFinite(az)) {
                return erfTerm;
            }
            const val = erfTerm * normalCdf(az, 0, 1) + 2 * owensT(az, 1 / alpha);
            return val > 1 ? 1 : val;
        }
        const val = normalCdf(z, 0, 1) - 2 * owensT(z, alpha);
        return val < 0 ? 0 : val > 1 ? 1 : val;
    }
    function stdSf(z, alpha) {
        return stdCdf(-z, -alpha);
    }
    function evalTailResidual(z, q, alpha, isUpper) {
        if (alpha <= 1 && q >= 0.25 && Math.abs(z) <= 1) {
            const erfSigned = z >= 0 ? erfPos(z * INV_SQRT2) : -erfPos(-z * INV_SQRT2);
            const cdfMinusHalf = 0.5 * erfSigned - 2 * owensT(z, alpha);
            const prob = isUpper ? 0.5 - cdfMinusHalf : 0.5 + cdfMinusHalf;
            const err = isUpper ? q - 0.5 + cdfMinusHalf : 0.5 - q + cdfMinusHalf;
            return { prob, err };
        }
        const prob = isUpper ? stdSf(z, alpha) : stdCdf(z, alpha);
        const err = isUpper ? q - prob : prob - q;
        return { prob, err };
    }
    function solveBracketedTail(spec) {
        const q = spec.q;
        const alpha = spec.alpha;
        const isUpper = spec.isUpper;
        const logQ = Math.log(q);
        let lo = spec.lo;
        let hi = spec.hi;
        let z = 0.5 * (lo + hi);
        let prevWidth = hi - lo;
        for (let iter = 0; iter < 120; iter += 1) {
            const res = evalTailResidual(z, q, alpha, isUpper);
            const prob = res.prob;
            const err = res.err;
            if (err === 0) {
                return z;
            }
            if (err < 0) {
                lo = z;
            }
            else {
                hi = z;
            }
            const width = hi - lo;
            const tol = 1e-14 * Math.max(1e-300, Math.abs(z));
            if (width <= tol) {
                return 0.5 * (lo + hi);
            }
            let nextZ = 0.5 * (lo + hi);
            const lp = stdLogpdf(z, alpha);
            if (prob > 0 && Number.isFinite(lp) && (iter <= 4 || width <= 0.75 * prevWidth)) {
                const probMinusQ = isUpper ? -err : err;
                const logDiff = Math.abs(probMinusQ) <= 0.5 * q ? Math.log1p(probMinusQ / q) : Math.log(prob) - logQ;
                const step = logDiff * Math.exp(Math.log(prob) - lp);
                const cand = isUpper ? z + step : z - step;
                if (cand > lo && cand < hi) {
                    if (Math.abs(cand - z) <= tol && Math.abs(err) <= 1e-13 * q) {
                        return cand;
                    }
                    nextZ = cand;
                }
            }
            prevWidth = width;
            z = nextZ;
        }
        return 0.5 * (lo + hi);
    }
    function stdInvPosAlpha(q, alpha, isUpper) {
        if (isUpper) {
            let lo = Math.SQRT2 * erfcinv(2 * q);
            let hi = Math.SQRT2 * erfcinv(q);
            if (evalTailResidual(lo, q, alpha, true).err > 0) {
                lo -= 1e-12 * (1 + Math.abs(lo));
            }
            if (evalTailResidual(hi, q, alpha, true).err < 0) {
                hi += 1e-12 * (1 + Math.abs(hi));
            }
            return solveBracketedTail({ q, alpha, isUpper: true, lo, hi });
        }
        const p0 = skewnormalLowerTail(0, alpha);
        const p0Diff = alpha <= 1 && q >= 0.25 ? q - 0.5 + Math.atan(alpha) / Math.PI : q - p0;
        if (p0Diff === 0) {
            return 0;
        }
        if (p0Diff > 0) {
            let hi = q < 1e-6 ? 1.5 * q : Math.SQRT2 * erfcinv(1 - q);
            if (q === 0.5 && alpha < 1 && alpha < hi) {
                hi = alpha;
            }
            if (evalTailResidual(hi, q, alpha, false).err < 0) {
                hi *= 1 + 1e-9;
            }
            return solveBracketedTail({ q, alpha, isUpper: false, lo: 0, hi });
        }
        const logRatio = q > 0.5 * p0 ? -Math.log1p(p0Diff / p0) : Math.log(p0) - Math.log(q);
        let hMax = (Math.sqrt(2 * Math.max(0, logRatio)) / Math.hypot(1, alpha)) * (1 + 1e-12);
        if (hMax === 0) {
            hMax = Number.MIN_VALUE;
        }
        while (evalTailResidual(-hMax, q, alpha, false).err > 0 && Number.isFinite(hMax)) {
            hMax *= 2;
        }
        return solveBracketedTail({ q, alpha, isUpper: false, lo: -hMax, hi: 0 });
    }
    function azzaliniM0(a) {
        const delta = skewDelta(a);
        const muZ = SQRT_2_OVER_PI * delta;
        const sigmaZ = Math.sqrt(1 - muZ * muZ);
        const ratio = muZ / sigmaZ;
        const gamma1 = ((4 - Math.PI) / 2) * ratio * ratio * ratio;
        return muZ - (gamma1 * sigmaZ) / 2 - 0.5 * Math.exp((-2 * Math.PI) / a);
    }
    function evalModeLogEq(u, twoLnA) {
        return Math.log(u) + logNormalCdf(u) + HALF_LN_2PI$3 + 0.5 * u * u - twoLnA;
    }
    function evalModeLogDeriv(u) {
        const millsInv = Math.exp(-HALF_LN_2PI$3 - 0.5 * u * u - logNormalCdf(u));
        return 1 / u + millsInv + u;
    }
    function skewnormalModeZ(alpha) {
        const sign = alpha < 0 ? -1 : 1;
        const a = Math.abs(alpha);
        if (a <= 1e-8) {
            return sign * SQRT_2_OVER_PI * a;
        }
        const twoLnA = 2 * Math.log(a);
        let uLo = 0;
        let uHi = a > 1e8 ? Math.sqrt(2 * twoLnA) : a;
        const m0 = azzaliniM0(a);
        let u = a * m0;
        if (!(u > uLo && u < uHi)) {
            const s = 2 * twoLnA;
            const asym = s > 1 ? Math.sqrt(Math.max(1e-12, s - Math.log(2 * Math.PI * s))) : 0.5 * uHi;
            u = asym > uLo && asym < uHi ? asym : 0.5 * uHi;
        }
        let prevWidth = uHi - uLo;
        for (let iter = 0; iter < 80; iter += 1) {
            const val = evalModeLogEq(u, twoLnA);
            if (val === 0) {
                return sign * (u / a);
            }
            if (val < 0) {
                uLo = u;
            }
            else {
                uHi = u;
            }
            const width = uHi - uLo;
            const tol = 1e-14 * Math.max(1e-300, u);
            if (width <= tol) {
                return sign * ((0.5 * (uLo + uHi)) / a);
            }
            let nextU = 0.5 * (uLo + uHi);
            if (iter <= 4 || width <= 0.75 * prevWidth) {
                const deriv = evalModeLogDeriv(u);
                const cand = u - val / deriv;
                if (cand > uLo && cand < uHi) {
                    if (Math.abs(cand - u) <= tol && Math.abs(val) <= 1e-13) {
                        return sign * (cand / a);
                    }
                    nextU = cand;
                }
            }
            prevWidth = width;
            u = nextU;
        }
        return sign * ((0.5 * (uLo + uHi)) / a);
    }
    function skewnormalLogpdf(x, location, scale, alpha) {
        if (isInvalidParams$1(location, scale, alpha) || Number.isNaN(x)) {
            return NaN;
        }
        if (!Number.isFinite(x)) {
            return -Infinity;
        }
        const z = standardizedZ(x, location, scale);
        if (!Number.isFinite(z)) {
            return -Infinity;
        }
        if (alpha === 0) {
            return -HALF_LN_2PI$3 - Math.log(scale) - 0.5 * z * z;
        }
        return stdLogpdf(z, alpha) - Math.log(scale);
    }
    function skewnormalPdf(x, location, scale, alpha) {
        return Math.exp(skewnormalLogpdf(x, location, scale, alpha));
    }
    function skewnormalCdf(x, location, scale, alpha) {
        if (isInvalidParams$1(location, scale, alpha) || Number.isNaN(x)) {
            return NaN;
        }
        if (x === -Infinity) {
            return 0;
        }
        if (x === Infinity) {
            return 1;
        }
        if (alpha === 0) {
            const twoScaleSq = 2 * scale * scale;
            if (twoScaleSq >= MIN_NORMAL$1 && Number.isFinite(twoScaleSq)) {
                return normalCdf(x, location, scale);
            }
            return normalCdf(standardizedZ(x, location, scale), 0, 1);
        }
        return stdCdf(standardizedZ(x, location, scale), alpha);
    }
    function skewnormalSf(x, location, scale, alpha) {
        return skewnormalCdf(-x, -location, scale, -alpha);
    }
    function skewnormalInv(p, location, scale, alpha) {
        if (isInvalidParams$1(location, scale, alpha) || Number.isNaN(p) || p < 0 || p > 1) {
            return NaN;
        }
        if (p === 0) {
            return -Infinity;
        }
        if (p === 1) {
            return Infinity;
        }
        if (alpha === 0) {
            return normalInv(p, location, scale);
        }
        if (p === 0.5) {
            const z = alpha > 0 ? stdInvPosAlpha(0.5, alpha, false) : -stdInvPosAlpha(0.5, -alpha, false);
            return affineLocationScale(location, scale, z);
        }
        const isUpperOrig = p > 0.5;
        const q = isUpperOrig ? 1 - p : p;
        const z = alpha > 0 ? stdInvPosAlpha(q, alpha, isUpperOrig) : -stdInvPosAlpha(q, -alpha, !isUpperOrig);
        return affineLocationScale(location, scale, z);
    }
    function skewnormalMean(location, scale, alpha) {
        if (isInvalidParams$1(location, scale, alpha)) {
            return NaN;
        }
        if (alpha === 0) {
            return location;
        }
        return affineLocationScale(location, scale, skewDelta(alpha) * SQRT_2_OVER_PI);
    }
    function skewnormalVariance(location, scale, alpha) {
        if (isInvalidParams$1(location, scale, alpha)) {
            return NaN;
        }
        const delta = skewDelta(alpha);
        const factor = 1 - (2 * delta * delta) / Math.PI;
        return scale * factor * scale;
    }
    function skewnormalMedian(location, scale, alpha) {
        if (isInvalidParams$1(location, scale, alpha)) {
            return NaN;
        }
        if (alpha === 0) {
            return location;
        }
        return skewnormalInv(0.5, location, scale, alpha);
    }
    function skewnormalMode(location, scale, alpha) {
        if (isInvalidParams$1(location, scale, alpha)) {
            return NaN;
        }
        if (alpha === 0) {
            return location;
        }
        return affineLocationScale(location, scale, skewnormalModeZ(alpha));
    }
    function skewnormalSample(location, scale, alpha, rng) {
        if (typeof rng !== 'function') {
            throw new TypeError('rng must be a function');
        }
        if (isInvalidParams$1(location, scale, alpha)) {
            return NaN;
        }
        const u0 = randn(rng);
        const v = randn(rng);
        const norm = Math.hypot(1, alpha);
        const delta = alpha / norm;
        const sqrtOneMinusDelta2 = 1 / norm;
        const u1 = delta * u0 + sqrtOneMinusDelta2 * v;
        const z = u0 >= 0 ? u1 : -u1;
        return affineLocationScale(location, scale, z);
    }
    /**
     * Pure skew-normal continuous distribution
     * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
     */
    const skewnormal = {
        pdf: skewnormalPdf,
        cdf: skewnormalCdf,
        sf: skewnormalSf,
        logpdf: skewnormalLogpdf,
        inv: skewnormalInv,
        mean: skewnormalMean,
        median: skewnormalMedian,
        mode: skewnormalMode,
        sample: skewnormalSample,
        variance: skewnormalVariance,
    };

    // Exact Taylor coefficients (-1)^k * zeta(k) / k (k = 1..16, with c_1 = -gamma)
    // for ln(Gamma(1 + a)) = sum_{k=1..16} c_k * a^k on 0 < a <= 0.1 (truncation < 1e-18).
    const GAMMA_LN1P_COEFFS = [
        -0.5772156649015329, 0.8224670334241132, -0.40068563438653143, 0.27058080842778454,
        -0.20738555102867398, 0.1695571769974082, -0.1440498967688461, 0.12550966952474304,
        -0.11133426586956469, 0.1000994575127818, -0.09095401714582904, 0.083353840546109,
        -0.0769325164113522, 0.07143294629536133, -0.06666870588242046, 0.06250095514121304,
    ];
    function uppRegGammaTail(a, x) {
        if (a > 0.1 || !(x > 0) || x >= a + 1) {
            return uppRegGamma(a, x);
        }
        let lnG1p = GAMMA_LN1P_COEFFS[GAMMA_LN1P_COEFFS.length - 1];
        for (let i = GAMMA_LN1P_COEFFS.length - 2; i >= 0; i -= 1) {
            lnG1p = lnG1p * a + GAMMA_LN1P_COEFFS[i];
        }
        lnG1p *= a;
        const logXaOverG1p = a * Math.log(x) - lnG1p;
        const termA = -Math.expm1(logXaOverG1p);
        let fac = x;
        let sum = fac / (a + 1);
        for (let n = 2; n <= 60; n += 1) {
            fac = (-fac * x) / n;
            const term = fac / (a + n);
            sum += term;
            if (Math.abs(term) <= Math.abs(sum) * 1e-16) {
                break;
            }
        }
        const res = termA + a * Math.exp(logXaOverG1p) * sum;
        return res < 0 ? 0 : res > 1 ? 1 : res;
    }
    function gammaPdf(x, shape, scale) {
        if (x < 0) {
            return 0;
        }
        return x === 0 && shape === 1
            ? 1 / scale
            : Math.exp((shape - 1) * Math.log(x) - x / scale - gammaln(shape) - shape * Math.log(scale));
    }
    function gammaCdf(x, shape, scale) {
        if (x < 0) {
            return 0;
        }
        return lowRegGamma(shape, x / scale);
    }
    function gammaSf(x, shape, scale) {
        if (!(shape > 0 && scale > 0) || Number.isNaN(x)) {
            return NaN;
        }
        return x < 0 ? 1 : uppRegGammaTail(shape, x / scale);
    }
    function gammaLogpdf(x, shape, scale) {
        if (!(shape > 0 && scale > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x < 0 || x === Infinity) {
            return -Infinity;
        }
        if (x === 0) {
            return shape === 1 ? 0 - Math.log(scale) : shape < 1 ? Infinity : -Infinity;
        }
        return (shape - 1) * Math.log(x) - x / scale - gammaln(shape) - shape * Math.log(scale);
    }
    function gammaInv(p, shape, scale) {
        return gammapinv(p, shape) * scale;
    }
    function gammaMean(shape, scale) {
        return shape * scale;
    }
    function gammaMode(shape, scale) {
        return shape > 1 ? (shape - 1) * scale : undefined;
    }
    function gammaSample(shape, scale, rng) {
        return randg(shape, rng) * scale;
    }
    function gammaVariance(shape, scale) {
        return shape * scale * scale;
    }
    function invgammaPdf(x, shape, scale) {
        if (x <= 0) {
            return 0;
        }
        return Math.exp(-(shape + 1) * Math.log(x) - scale / x - gammaln(shape) + shape * Math.log(scale));
    }
    function invgammaCdf(x, shape, scale) {
        if (x <= 0) {
            return 0;
        }
        return uppRegGamma(shape, scale / x);
    }
    function invgammaSf(x, shape, scale) {
        if (!(shape > 0 && scale > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x <= 0) {
            return 1;
        }
        const z = scale / x;
        if (Number.isFinite(x) && Number.isFinite(shape) && Number.isFinite(scale)) {
            if (z < 2.2250738585072014e-308) {
                return Math.min(1, Math.exp(shape * (Math.log(scale) - Math.log(x)) - gammaln(shape + 1)));
            }
            if (shape <= 0.1 && z < shape + 1) {
                const q = uppRegGammaTail(shape, z);
                if (q < 0.5) {
                    return 1 - q;
                }
            }
        }
        return lowRegGamma(shape, z);
    }
    function invgammaLogpdf(x, shape, scale) {
        if (!(shape > 0 && scale > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x <= 0 || x === Infinity) {
            return -Infinity;
        }
        return -(shape + 1) * Math.log(x) - scale / x - gammaln(shape) + shape * Math.log(scale);
    }
    function invgammaInv(p, shape, scale) {
        return scale / gammapinv(1 - p, shape);
    }
    function invgammaMean(shape, scale) {
        return shape > 1 ? scale / (shape - 1) : undefined;
    }
    function invgammaMode(shape, scale) {
        return scale / (shape + 1);
    }
    function invgammaSample(shape, scale, rng) {
        return scale / randg(shape, rng);
    }
    function invgammaVariance(shape, scale) {
        if (shape <= 2) {
            return undefined;
        }
        return (scale * scale) / ((shape - 1) * (shape - 1) * (shape - 2));
    }
    function chisquarePdf(x, dof) {
        if (x < 0) {
            return 0;
        }
        return x === 0 && dof === 2
            ? 0.5
            : Math.exp((dof / 2 - 1) * Math.log(x) - x / 2 - (dof / 2) * Math.log(2) - gammaln(dof / 2));
    }
    function chisquareCdf(x, dof) {
        if (x < 0) {
            return 0;
        }
        return lowRegGamma(dof / 2, x / 2);
    }
    function chisquareSf(x, dof) {
        if (!(dof > 0) || Number.isNaN(x)) {
            return NaN;
        }
        return x < 0 ? 1 : uppRegGammaTail(dof / 2, x / 2);
    }
    function chisquareLogpdf(x, dof) {
        if (!(dof > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x < 0 || x === Infinity) {
            return -Infinity;
        }
        if (x === 0) {
            return dof === 2 ? -Math.LN2 : dof < 2 ? Infinity : -Infinity;
        }
        const halfDof = dof / 2;
        return (halfDof - 1) * Math.log(x) - x / 2 - halfDof * Math.LN2 - gammaln(halfDof);
    }
    function chisquareInv(p, dof) {
        return 2 * gammapinv(p, 0.5 * dof);
    }
    function chisquareMean(dof) {
        return dof;
    }
    function chisquareMedian(dof) {
        return dof * Math.pow(1 - 2 / (9 * dof), 3);
    }
    function chisquareMode(dof) {
        return dof - 2 > 0 ? dof - 2 : 0;
    }
    function chisquareSample(dof, rng) {
        return randg(dof / 2, rng) * 2;
    }
    function chisquareVariance(dof) {
        return 2 * dof;
    }
    /** Pure gamma continuous distribution (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `mode`, `sample`, `variance`). */
    const gamma = {
        pdf: gammaPdf,
        cdf: gammaCdf,
        sf: gammaSf,
        logpdf: gammaLogpdf,
        inv: gammaInv,
        mean: gammaMean,
        mode: gammaMode,
        sample: gammaSample,
        variance: gammaVariance,
    };
    /**
     * Pure inverse-gamma continuous distribution
     * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `mode`, `sample`, `variance`).
     */
    const invgamma = {
        pdf: invgammaPdf,
        cdf: invgammaCdf,
        sf: invgammaSf,
        logpdf: invgammaLogpdf,
        inv: invgammaInv,
        mean: invgammaMean,
        mode: invgammaMode,
        sample: invgammaSample,
        variance: invgammaVariance,
    };
    /**
     * Pure chi-square continuous distribution
     * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
     */
    const chisquare = {
        pdf: chisquarePdf,
        cdf: chisquareCdf,
        sf: chisquareSf,
        logpdf: chisquareLogpdf,
        inv: chisquareInv,
        mean: chisquareMean,
        median: chisquareMedian,
        mode: chisquareMode,
        sample: chisquareSample,
        variance: chisquareVariance,
    };

    const HALF_LN_2PI$2 = 0.5 * Math.log(2 * Math.PI);
    const STIRLERR_C0$1 = 1 / 12;
    const STIRLERR_C1$1 = -1 / 360;
    const STIRLERR_C2$1 = 1 / 1260;
    const STIRLERR_C3$1 = -1 / 1680;
    const STIRLERR_C4$1 = 1 / 1188;
    const BINOMIAL_INV_TOL = 1e-12;
    function betinc(x, a, b, eps) {
        let a0 = 0;
        let b0 = 1;
        let a1 = 1;
        let b1 = 1;
        let m9 = 0;
        let a2 = 0;
        while (Math.abs((a1 - a2) / a1) > eps) {
            a2 = a1;
            let c9 = (-(a + m9) * (a + b + m9) * x) / (a + 2 * m9) / (a + 2 * m9 + 1);
            a0 = a1 + c9 * a0;
            b0 = b1 + c9 * b0;
            m9 += 1;
            c9 = (m9 * (b - m9) * x) / (a + 2 * m9 - 1) / (a + 2 * m9);
            a1 = a0 + c9 * a1;
            b1 = b0 + c9 * b1;
            a0 /= b1;
            b0 /= b1;
            a1 /= b1;
            b1 = 1;
        }
        return a1 / a;
    }
    /**
     * Evaluates the binomial PMF `C(n, k) * p^k * (1 - p)^(n - k)`.
     * Supports non-integer `k` and `n` via `combination` (used directly by `centralF.pdf`).
     */
    function binomialPdf(k, n, p) {
        if (p < 0 || p > 1 || n < 0 || Number.isNaN(k) || Number.isNaN(n) || Number.isNaN(p)) {
            return NaN;
        }
        if (k < 0 || k > n) {
            return 0;
        }
        if (p === 0 || p === 1) {
            return n * p === k ? 1 : 0;
        }
        const coeff = combination(n, k);
        const pk = Math.pow(p, k);
        const qnk = Math.pow(1 - p, n - k);
        if (Number.isFinite(coeff) &&
            Number.isFinite(pk) &&
            Number.isFinite(qnk) &&
            pk > 1e-300 &&
            qnk > 1e-300) {
            return coeff * pk * qnk;
        }
        return Math.exp(combinationln(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
    }
    function binomialCdf(x, n, p) {
        const eps = 1e-10;
        if (x < 0) {
            return 0;
        }
        if (x >= n) {
            return 1;
        }
        if (p < 0 || p > 1 || n <= 0) {
            return NaN;
        }
        const floored = Math.floor(x);
        const z = p;
        const a = floored + 1;
        const b = n - floored;
        const s = a + b;
        const bt = Math.exp(gammaln(s) - gammaln(b) - gammaln(a) + a * Math.log(z) + b * Math.log(1 - z));
        const betacdf = z < (a + 1) / (s + 2) ? bt * betinc(z, a, b, eps) : 1 - bt * betinc(1 - z, b, a, eps);
        return Math.round((1 - betacdf) * (1 / eps)) / (1 / eps);
    }
    function negbinPdf(k, r, p) {
        if (k !== k >>> 0) {
            return false;
        }
        const coeff = combination(k + r - 1, r - 1);
        const qk = Math.pow(1 - p, k);
        const pr = Math.pow(p, r);
        if (Number.isFinite(coeff) &&
            Number.isFinite(qk) &&
            Number.isFinite(pr) &&
            (p === 1 || qk > 1e-300) &&
            (p === 0 || pr > 1e-300)) {
            return coeff * qk * pr;
        }
        if (p < 0 || p > 1 || r < 1 || !Number.isFinite(r)) {
            return coeff * qk * pr;
        }
        if (p === 0 || p === 1) {
            return 0;
        }
        return Math.exp(combinationln(k + r - 1, r - 1) + k * Math.log(1 - p) + r * Math.log(p));
    }
    function negbinCdf(x, r, p) {
        if (x < 0) {
            return 0;
        }
        let total = 0;
        for (let k = 0; k <= x; k += 1) {
            const term = negbinPdf(k, r, p);
            if (term !== false) {
                total += term;
            }
        }
        return total;
    }
    function hypgeomPdf(k, N, m, n) {
        if (Number.isNaN(k)) {
            return false;
        }
        if (k < 0 || k < m - (N - n) || k > n || k > m) {
            return 0;
        }
        if (m * 2 > N) {
            if (n * 2 > N) {
                return hypgeomPdf(N - m - n + k, N, N - m, N - n);
            }
            return hypgeomPdf(n - k, N, N - m, n);
        }
        if (n * 2 > N) {
            return hypgeomPdf(m - k, N, m, N - n);
        }
        if (m < n) {
            return hypgeomPdf(k, N, n, m);
        }
        let scaledPdf = 1;
        let samplesDone = 0;
        for (let i = 0; i < k; i += 1) {
            while (scaledPdf > 1 && samplesDone < n) {
                scaledPdf *= 1 - m / (N - samplesDone);
                samplesDone += 1;
            }
            scaledPdf *= ((n - i) * (m - i)) / ((i + 1) * (N - m - n + i + 1));
        }
        for (; samplesDone < n; samplesDone += 1) {
            scaledPdf *= 1 - m / (N - samplesDone);
        }
        return Math.min(1, Math.max(0, scaledPdf));
    }
    function hypgeomCdf(x, N, m, n) {
        const floored = Math.floor(x);
        if (floored < 0 || floored < m - (N - n)) {
            return 0;
        }
        if (floored >= n || floored >= m) {
            return 1;
        }
        if (m * 2 > N) {
            if (n * 2 > N) {
                return hypgeomCdf(N - m - n + floored, N, N - m, N - n);
            }
            return 1 - hypgeomCdf(n - floored - 1, N, N - m, n);
        }
        if (n * 2 > N) {
            return 1 - hypgeomCdf(m - floored - 1, N, m, N - n);
        }
        if (m < n) {
            return hypgeomCdf(floored, N, n, m);
        }
        let scaledCdf = 1;
        let scaledPdf = 1;
        let samplesDone = 0;
        for (let i = 0; i < floored; i += 1) {
            while (scaledCdf > 1 && samplesDone < n) {
                const factor = 1 - m / (N - samplesDone);
                scaledPdf *= factor;
                scaledCdf *= factor;
                samplesDone += 1;
            }
            scaledPdf *= ((n - i) * (m - i)) / ((i + 1) * (N - m - n + i + 1));
            scaledCdf += scaledPdf;
        }
        for (; samplesDone < n; samplesDone += 1) {
            scaledCdf *= 1 - m / (N - samplesDone);
        }
        return Math.min(1, Math.max(0, scaledCdf));
    }
    function stirlerr$1(z) {
        if (z >= 15) {
            const inv = 1 / z;
            const inv2 = inv * inv;
            return (inv *
                (STIRLERR_C0$1 +
                    inv2 * (STIRLERR_C1$1 + inv2 * (STIRLERR_C2$1 + inv2 * (STIRLERR_C3$1 + inv2 * STIRLERR_C4$1)))));
        }
        return gammaln(z) - ((z - 0.5) * Math.log(z) - z + HALF_LN_2PI$2);
    }
    function bd0Exact(u, mu, diff) {
        const halfSum = 0.5 * u + 0.5 * mu;
        if (Math.abs(diff) < 0.2 * halfSum) {
            const v = (0.5 * diff) / halfSum;
            let s = diff * v;
            let ej = 2 * u * v;
            const v2 = v * v;
            for (let j = 1; j <= 100; j += 1) {
                ej *= v2;
                const s1 = s + ej / (2 * j + 1);
                if (s1 === s) {
                    return s1;
                }
                s = s1;
            }
            return s;
        }
        const ratio = u / mu;
        const logRatio = Number.isFinite(ratio) && ratio > 0 ? Math.log(ratio) : Math.log(u) - Math.log(mu);
        return u * logRatio - diff;
    }
    function logGamma1p(b) {
        if (b <= 0.01) {
            return (b *
                (-0.5772156649015329 +
                    b *
                        (0.8224670334241132 +
                            b *
                                (-0.4006856343865314 +
                                    b *
                                        (0.2705808084277845 +
                                            b *
                                                (-0.20738555102867398 +
                                                    b *
                                                        (0.1695571769974082 +
                                                            b * (-0.1440498967688461 + b * 0.12550966952474304))))))));
        }
        return gammaln(1 + b);
    }
    function logGammaRatioSmallB(a, b, scale) {
        let shift = 0;
        let shiftedA = a;
        while (shiftedA < 15) {
            shift -= Math.log1p(b / shiftedA);
            shiftedA += 1;
        }
        const w = b / shiftedA;
        const u = Math.log1p(w);
        let term = -w * w;
        let log1pMinusW = term * 0.5;
        for (let k = 3; k <= 16; k += 1) {
            term *= -w;
            const next = log1pMinusW + term / k;
            if (next === log1pMinusW) {
                break;
            }
            log1pMinusW = next;
        }
        const inv = 1 / shiftedA;
        const inv2 = inv * inv;
        const dDelta = -inv *
            (STIRLERR_C0$1 * -Math.expm1(-u) +
                inv2 *
                    (STIRLERR_C1$1 * -Math.expm1(-3 * u) +
                        inv2 *
                            (STIRLERR_C2$1 * -Math.expm1(-5 * u) +
                                inv2 *
                                    (STIRLERR_C3$1 * -Math.expm1(-7 * u) + inv2 * STIRLERR_C4$1 * -Math.expm1(-9 * u)))));
        const scaled = shiftedA * scale;
        const logScaled = scaled > 1e-300 && Number.isFinite(scaled)
            ? Math.log(scaled)
            : Math.log(shiftedA) + (scale > 0.5 ? Math.log1p(scale - 1) : Math.log(scale));
        return shift + b * logScaled + shiftedA * log1pMinusW + (b - 0.5) * u + dDelta;
    }
    function logBinomMass(k, M, p, q, diff) {
        if (M === 0) {
            return 0;
        }
        if (k === 0) {
            return M * (p <= 0.5 ? Math.log1p(-p) : Math.log(q));
        }
        if (k === M) {
            return M * (q <= 0.5 ? Math.log1p(-q) : Math.log(p));
        }
        const lo = Math.min(k, M - k);
        const hi = Math.max(k, M - k);
        return (-0.5 * (Math.log(lo) + Math.log(hi / M)) -
            HALF_LN_2PI$2 +
            stirlerr$1(M) -
            stirlerr$1(k) -
            stirlerr$1(M - k) -
            bd0Exact(k, M * p, diff) -
            bd0Exact(M - k, M * q, -diff));
    }
    function hypgeomLogMass(k, N, m, n) {
        let kk = k;
        let mm = m;
        let nn = n;
        if (mm > N - mm) {
            kk = nn - kk;
            mm = N - mm;
        }
        if (nn > N - nn) {
            kk = mm - kk;
            nn = N - nn;
        }
        if (mm > nn) {
            const tmp = mm;
            mm = nn;
            nn = tmp;
        }
        if (N === 0 || mm === 0 || nn === 0) {
            return 0;
        }
        if (mm <= 16 && (kk === 0 || kk === mm)) {
            let total = 0;
            for (let j = 0; j < mm; j += 1) {
                total += kk === 0 ? Math.log1p(-nn / (N - j)) : Math.log((nn - j) / (N - j));
            }
            return total;
        }
        const p = nn / N;
        const q = (N - nn) / N;
        const diff = kk - mm * p;
        return Math.min(0, logBinomMass(kk, mm, p, q, diff) +
            logBinomMass(nn - kk, N - mm, p, q, -diff) -
            logBinomMass(nn, N, p, q, 0));
    }
    function exactBetaCf(x, a, b) {
        const fpmin = 1e-30;
        const qab = a + b;
        const qap = a + 1;
        const qam = a - 1;
        let c = 1;
        let d = 1 - (qab * x) / qap;
        if (Math.abs(d) < fpmin) {
            d = fpmin;
        }
        d = 1 / d;
        let h = d;
        const isLargeShape = a >= 5000 && b >= 5000;
        const maxIter = isLargeShape ? 1000 : 2000;
        const tol = isLargeShape ? 1e-13 : 1e-14;
        for (let m = 1; m <= maxIter; m += 1) {
            const m2 = 2 * m;
            let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
            d = 1 + aa * d;
            if (Math.abs(d) < fpmin) {
                d = fpmin;
            }
            c = 1 + aa / c;
            if (Math.abs(c) < fpmin) {
                c = fpmin;
            }
            d = 1 / d;
            h *= d * c;
            aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
            d = 1 + aa * d;
            if (Math.abs(d) < fpmin) {
                d = fpmin;
            }
            c = 1 + aa / c;
            if (Math.abs(c) < fpmin) {
                c = fpmin;
            }
            d = 1 / d;
            const del = d * c;
            h *= del;
            if (Math.abs(del - 1) < tol) {
                return h;
            }
        }
        return NaN;
    }
    function exactIbetaSmallBComplement(y, a, b) {
        let term = 1;
        let sum = 0;
        for (let k = 1; k <= 64; k += 1) {
            term *= ((k - a) / k) * y;
            const add = term / (b + k);
            sum += add;
            if (term === 0 || Math.abs(add) <= Math.abs(sum) * 1e-16) {
                break;
            }
        }
        const logIy = logGammaRatioSmallB(a, b, y) - logGamma1p(b) + Math.log1p(b * sum);
        return Math.max(0, Math.min(1, -Math.expm1(logIy)));
    }
    function exactIbetaPair(x, y, a, b) {
        if (x <= 0 || y <= 0) {
            return x <= 0 ? 0 : 1;
        }
        if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) {
            return NaN;
        }
        const s = a + b;
        if (!Number.isFinite(s)) {
            return NaN;
        }
        if (x === 0.5 && y === 0.5 && a === b) {
            return 0.5;
        }
        const useLower = y <= 0.5 ? y > (b + 1) / (s + 2) : x < (a + 1) / (s + 2);
        if (!useLower && b < 1 && a >= 1) {
            return exactIbetaSmallBComplement(y, a, b);
        }
        if (a < 15 && b < 15) {
            const raw = useLower ? ibeta(x, a, b) : ibeta(y, b, a);
            if (raw === false) {
                return NaN;
            }
            return useLower ? raw : Math.max(0, Math.min(1, 1 - raw));
        }
        const diffA = y <= 0.5 ? s * y - b : a - s * x;
        const muA = y <= 0.5 ? a - diffA : s * x;
        const muB = y <= 0.5 ? s * y : b + diffA;
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        const logBt = 0.5 * (Math.log(lo) + Math.log(hi / s)) -
            HALF_LN_2PI$2 -
            bd0Exact(a, muA, diffA) -
            bd0Exact(b, muB, -diffA) +
            stirlerr$1(s) -
            stirlerr$1(a) -
            stirlerr$1(b);
        const cf = useLower ? exactBetaCf(x, a, b) : exactBetaCf(y, b, a);
        if (Number.isNaN(cf)) {
            const raw = useLower ? ibeta(x, a, b) : ibeta(y, b, a);
            if (raw === false) {
                return NaN;
            }
            return useLower ? raw : Math.max(0, Math.min(1, 1 - raw));
        }
        const denom = useLower ? a : b;
        const term = logBt < -700 || logBt > 700
            ? Math.exp(logBt + Math.log(cf / denom))
            : (Math.exp(logBt) * cf) / denom;
        return Math.max(0, Math.min(1, useLower ? term : 1 - term));
    }
    function exactBinomialCdf(k, n, prob) {
        if (k < 0 || k >= n) {
            return k < 0 ? 0 : 1;
        }
        if (prob === 0 || prob === 1) {
            return prob === 0 ? 1 : 0;
        }
        if (k === 0) {
            return prob < 0.5 ? Math.exp(n * Math.log1p(-prob)) : Math.pow(1 - prob, n);
        }
        return exactIbetaPair(1 - prob, prob, n - k, k + 1);
    }
    function exactBinomialSf(k, n, prob) {
        if (k < 0 || k >= n) {
            return k < 0 ? 1 : 0;
        }
        if (prob === 0 || prob === 1) {
            return prob === 0 ? 0 : 1;
        }
        if (k === n - 1) {
            if (n === 1) {
                return prob;
            }
            return prob > 0.5 ? Math.exp(n * Math.log1p(prob - 1)) : Math.pow(prob, n);
        }
        if (k === 0) {
            return -Math.expm1(n * Math.log1p(-prob));
        }
        return exactIbetaPair(prob, 1 - prob, k + 1, n - k);
    }
    function binomialInvMeetsTarget(k, n, prob, useUpper, target) {
        return useUpper ? exactBinomialSf(k, n, prob) <= target : exactBinomialCdf(k, n, prob) >= target;
    }
    function binomialSf(x, n, p) {
        if (p < 0 || p > 1 || n <= 0 || !Number.isFinite(n) || Number.isNaN(x) || Number.isNaN(p)) {
            return NaN;
        }
        return exactBinomialSf(Math.floor(x), n, p);
    }
    function binomialLogpdf(k, n, p) {
        if (p < 0 || p > 1 || n < 0 || Number.isNaN(k) || Number.isNaN(n) || Number.isNaN(p)) {
            return NaN;
        }
        if (!Number.isInteger(k) || !Number.isInteger(n) || k < 0 || k > n) {
            return -Infinity;
        }
        if (p === 0 || p === 1) {
            return (p === 0 ? k === 0 : k === n) ? 0 : -Infinity;
        }
        if (k === 0) {
            return n === 0 ? 0 : n * Math.log1p(-p);
        }
        if (k === n) {
            return n * (p > 0.5 ? Math.log1p(p - 1) : Math.log(p));
        }
        if (p <= 0.5) {
            return Math.min(0, logBinomMass(k, n, p, 1 - p, k - n * p));
        }
        const q = 1 - p;
        return Math.min(0, logBinomMass(n - k, n, q, p, n - k - n * q));
    }
    function binomialInv(p, n, prob) {
        if (Number.isNaN(p) ||
            Number.isNaN(n) ||
            Number.isNaN(prob) ||
            p < 0 ||
            p > 1 ||
            prob < 0 ||
            prob > 1 ||
            !Number.isInteger(n) ||
            n < 0) {
            return NaN;
        }
        if (p === 0 || prob === 0 || n === 0) {
            return 0;
        }
        if (prob === 1 || p === 1) {
            return n;
        }
        const useUpper = p > 0.5;
        const target = useUpper ? (1 - p) * (1 + BINOMIAL_INV_TOL) : p * (1 - BINOMIAL_INV_TOL);
        const z = useUpper ? Math.SQRT2 * erfcinv(2 * (1 - p)) : -Math.SQRT2 * erfcinv(2 * p);
        const mu = n * prob;
        const sigma = Math.sqrt(n * prob * (1 - prob));
        const gamma = (1 - 2 * prob) / sigma;
        const cfRaw = mu + sigma * (z + ((z * z - 1) * gamma) / 6);
        const rawGuess = Number.isFinite(cfRaw) ? Math.round(cfRaw) : Math.round(mu);
        const guess = Math.max(0, Math.min(n, rawGuess));
        let lo = 0;
        let hi = n;
        if (binomialInvMeetsTarget(guess, n, prob, useUpper, target)) {
            hi = guess;
        }
        else {
            lo = guess + 1;
        }
        while (lo < hi) {
            const mid = lo + Math.floor((hi - lo) / 2);
            if (binomialInvMeetsTarget(mid, n, prob, useUpper, target)) {
                if (mid >= hi) {
                    return binomialInvMeetsTarget(lo, n, prob, useUpper, target) ? lo : hi;
                }
                hi = mid;
            }
            else {
                const nextLo = mid + 1;
                if (nextLo <= lo) {
                    return hi;
                }
                lo = nextLo;
            }
        }
        return lo;
    }
    function negbinSf(x, r, p) {
        if (p < 0 || p > 1 || r <= 0 || !Number.isFinite(r) || Number.isNaN(x) || Number.isNaN(p)) {
            return NaN;
        }
        if (x < 0 || x === Infinity) {
            return x < 0 ? 1 : 0;
        }
        if (p === 0 || p === 1) {
            return p === 0 ? 1 : 0;
        }
        const floored = Math.floor(x);
        if (floored === 0) {
            const logP = p > 0.5 ? Math.log1p(p - 1) : Math.log(p);
            return -Math.expm1(r * logP);
        }
        if (r === 1) {
            return p < 0.5 ? Math.exp((floored + 1) * Math.log1p(-p)) : Math.pow(1 - p, floored + 1);
        }
        return exactIbetaPair(1 - p, p, floored + 1, r);
    }
    function negbinLogpdf(k, r, p) {
        if (p < 0 || p > 1 || r <= 0 || !Number.isFinite(r) || Number.isNaN(k) || Number.isNaN(p)) {
            return NaN;
        }
        if (!Number.isInteger(k) || k < 0) {
            return -Infinity;
        }
        if (p === 0 || p === 1) {
            return p === 1 && k === 0 ? 0 : -Infinity;
        }
        const logP = p > 0.5 ? Math.log1p(p - 1) : Math.log(p);
        if (k === 0) {
            return r * logP;
        }
        if (r < 1) {
            return Math.min(0, logGammaRatioSmallB(k, r, 1) -
                Math.log(k) +
                Math.log(r) -
                logGamma1p(r) +
                k * Math.log1p(-p) +
                r * logP);
        }
        const s = k + r;
        const q = 1 - p;
        const logRScale = k <= r ? -Math.log1p(k / r) : Math.log(r / s);
        return Math.min(0, p > 0.5
            ? logRScale + logBinomMass(k, s, q, p, k - s * q)
            : logRScale + logBinomMass(r, s, p, q, r - s * p));
    }
    function isInvalidHypgeomParams(N, m, n) {
        return (Number.isNaN(N) ||
            Number.isNaN(m) ||
            Number.isNaN(n) ||
            N < 0 ||
            m < 0 ||
            n < 0 ||
            m > N ||
            n > N ||
            !Number.isInteger(N) ||
            !Number.isInteger(m) ||
            !Number.isInteger(n));
    }
    function hypgeomSf(x, N, m, n) {
        if (Number.isNaN(x) || isInvalidHypgeomParams(N, m, n)) {
            return NaN;
        }
        if (x < 0) {
            return 1;
        }
        const k = Math.floor(x);
        const lo = Math.max(0, m - (N - n));
        const hi = Math.min(m, n);
        if (k < lo || k >= hi) {
            return k < lo ? 1 : 0;
        }
        const mode = Math.floor(((m + 1) / (N + 2)) * (n + 1));
        if (k >= mode) {
            const startK = k + 1;
            let term = 1;
            let relSum = 1;
            for (let j = startK; j < hi; j += 1) {
                const ratio = ((m - j) / (j + 1)) * ((n - j) / (N - m - (n - j) + 1));
                term *= ratio;
                relSum += term;
                if (term === 0 || (ratio < 1 && term <= relSum * (1 - ratio) * 1e-16)) {
                    break;
                }
            }
            return Math.min(1, Math.exp(hypgeomLogMass(startK, N, m, n) + Math.log(relSum)));
        }
        let term = 1;
        let relSum = 1;
        for (let j = k; j > lo; j -= 1) {
            const ratio = (j / (m - j + 1)) * ((N - m - (n - j)) / (n - j + 1));
            term *= ratio;
            relSum += term;
            if (term === 0 || (ratio < 1 && term <= relSum * (1 - ratio) * 1e-16)) {
                break;
            }
        }
        const lower = Math.min(1, Math.exp(hypgeomLogMass(k, N, m, n) + Math.log(relSum)));
        return Math.max(0, 1 - lower);
    }
    function hypgeomLogpdf(k, N, m, n) {
        if (Number.isNaN(k) || isInvalidHypgeomParams(N, m, n)) {
            return NaN;
        }
        if (!Number.isInteger(k) || k < 0 || k < m - (N - n) || k > n || k > m) {
            return -Infinity;
        }
        return hypgeomLogMass(k, N, m, n);
    }
    /** Pure binomial discrete distribution (`pdf`, `cdf`, `sf`, `logpdf`, `inv`). */
    const binomial = {
        pdf: binomialPdf,
        cdf: binomialCdf,
        sf: binomialSf,
        logpdf: binomialLogpdf,
        inv: binomialInv,
    };
    /** Pure negative binomial discrete distribution (`pdf`, `cdf`, `sf`, `logpdf`). */
    const negbin = {
        pdf: negbinPdf,
        cdf: negbinCdf,
        sf: negbinSf,
        logpdf: negbinLogpdf,
    };
    /** Pure hypergeometric discrete distribution (`pdf`, `cdf`, `sf`, `logpdf`). */
    const hypgeom = {
        pdf: hypgeomPdf,
        cdf: hypgeomCdf,
        sf: hypgeomSf,
        logpdf: hypgeomLogpdf,
    };

    function exponentialPdf(x, rate) {
        return x < 0 ? 0 : rate * Math.exp(-rate * x);
    }
    function exponentialCdf(x, rate) {
        return x < 0 ? 0 : -Math.expm1(-rate * x);
    }
    function exponentialSf(x, rate) {
        if (!(rate > 0) || Number.isNaN(x)) {
            return NaN;
        }
        return x < 0 ? 1 : Math.exp(-rate * x);
    }
    function exponentialLogpdf(x, rate) {
        if (!(rate > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x < 0 || x === Infinity) {
            return -Infinity;
        }
        return Math.log(rate) - rate * x;
    }
    function exponentialInv(p, rate) {
        return p === 0 ? 0 : -Math.log1p(-p) / rate;
    }
    function exponentialMean(rate) {
        return 1 / rate;
    }
    function exponentialMedian(rate) {
        return (1 / rate) * Math.log(2);
    }
    function exponentialMode() {
        return 0;
    }
    function exponentialSample(rate, rng) {
        return (-1 / rate) * Math.log(invokeRng(rng));
    }
    function exponentialVariance(rate) {
        return Math.pow(rate, -2);
    }
    function weibullPdf(x, scale, shape) {
        if (x < 0 || scale < 0 || shape < 0) {
            return 0;
        }
        return (shape / scale) * Math.pow(x / scale, shape - 1) * Math.exp(-Math.pow(x / scale, shape));
    }
    function weibullCdf(x, scale, shape) {
        return x < 0 ? 0 : -Math.expm1(-Math.pow(x / scale, shape));
    }
    function weibullSf(x, scale, shape) {
        if (!(scale > 0 && shape > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x < 0) {
            return 1;
        }
        const ratio = x / scale;
        const z = x > 0 &&
            Number.isFinite(x) &&
            Number.isFinite(scale) &&
            Number.isFinite(shape) &&
            (ratio < 2.2250738585072014e-308 || !Number.isFinite(ratio))
            ? Math.exp(shape * (Math.log(x) - Math.log(scale)))
            : Math.pow(ratio, shape);
        return Math.exp(-z);
    }
    function weibullLogpdf(x, scale, shape) {
        if (!(scale > 0 && shape > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x < 0 || x === Infinity) {
            return -Infinity;
        }
        if (x === 0) {
            return shape === 1 ? 0 - Math.log(scale) : shape < 1 ? Infinity : -Infinity;
        }
        const logRatio = Math.log(x) - Math.log(scale);
        const ratio = x / scale;
        const powTerm = Number.isFinite(scale) &&
            Number.isFinite(shape) &&
            (ratio < 2.2250738585072014e-308 || !Number.isFinite(ratio))
            ? Math.exp(shape * logRatio)
            : Math.pow(ratio, shape);
        return Math.log(shape) - Math.log(scale) + (shape - 1) * logRatio - powTerm;
    }
    function weibullInv(p, scale, shape) {
        return p === 0 ? 0 : scale * Math.pow(-Math.log1p(-p), 1 / shape);
    }
    function weibullMean(scale, shape) {
        return scale * gammafn(1 + 1 / shape);
    }
    function weibullMedian(scale, shape) {
        return scale * Math.pow(Math.log(2), 1 / shape);
    }
    function weibullMode(scale, shape) {
        if (shape <= 1) {
            return 0;
        }
        return scale * Math.pow((shape - 1) / shape, 1 / shape);
    }
    function weibullSample(scale, shape, rng) {
        return scale * Math.pow(-Math.log(invokeRng(rng)), 1 / shape);
    }
    function weibullVariance(scale, shape) {
        return scale * scale * gammafn(1 + 2 / shape) - Math.pow(weibullMean(scale, shape), 2);
    }
    function centralFPdf(x, df1, df2) {
        if (x < 0) {
            return 0;
        }
        if (df1 <= 2) {
            if (x === 0 && df1 < 2) {
                return Infinity;
            }
            if (x === 0 && df1 === 2) {
                return 1;
            }
            const betaVal = betafn(df1 / 2, df2 / 2);
            if (betaVal === undefined) {
                return NaN;
            }
            return ((1 / betaVal) *
                Math.pow(df1 / df2, df1 / 2) *
                Math.pow(x, df1 / 2 - 1) *
                Math.pow(1 + (df1 / df2) * x, -(df1 + df2) / 2));
        }
        const p = (df1 * x) / (df2 + x * df1);
        const q = df2 / (df2 + x * df1);
        const f = (df1 * q) / 2;
        return f * binomialPdf((df1 - 2) / 2, (df1 + df2 - 2) / 2, p);
    }
    /**
     * Evaluates the central F cumulative distribution function `P(F_{df1, df2} <= x)`.
     * Exported directly as a leaf helper for downstream hypothesis testing (`ftest`, `anovaftest`).
     */
    function centralFCdf(x, df1, df2) {
        if (x < 0) {
            return 0;
        }
        if (x === Infinity && df1 > 0 && df2 > 0 && Number.isFinite(df1) && Number.isFinite(df2)) {
            return 1;
        }
        const res = ibeta((df1 * x) / (df1 * x + df2), df1 / 2, df2 / 2);
        return res === false ? NaN : res;
    }
    function centralFSf(x, df1, df2) {
        if (!(df1 > 0 && df2 > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x <= 0) {
            return 1;
        }
        if (x === Infinity) {
            return 0;
        }
        const a = df1 / 2;
        const b = df2 / 2;
        const prod = df1 * x;
        const sum = prod + df2;
        let w;
        let z;
        if (prod > 0 && Number.isFinite(sum)) {
            w = prod / sum;
            z = df2 / sum;
        }
        else {
            const r = df2 / df1;
            const denom = x + r;
            if (r > 0 && Number.isFinite(denom)) {
                w = x / denom;
                z = r / denom;
            }
            else {
                const logRatio = Math.log(df1) + Math.log(x) - Math.log(df2);
                if (logRatio <= 0) {
                    const u = Math.exp(logRatio);
                    w = u / (1 + u);
                    z = 1 / (1 + u);
                }
                else {
                    const v = Math.exp(-logRatio);
                    z = v / (1 + v);
                    w = 1 / (1 + v);
                }
            }
        }
        if (z < 2.2250738585072014e-308 && Number.isFinite(df1) && Number.isFinite(df2)) {
            if (b >= 300) {
                return 0;
            }
            const logGammaB1 = b <= 1e-4
                ? b * (-0.5772156649015329 + b * (0.8224670334241132 - b * 0.4006856343865314))
                : gammaln(b + 1);
            if (a >= 1e20) {
                const logY = Math.log(b) - Math.log(x);
                if (logY >= -708.3964) {
                    return Math.min(1, lowRegGamma(b, Math.exp(logY)));
                }
                return Math.min(1, Math.exp(b * logY - logGammaB1));
            }
            const logZ = Math.log(df2) - Math.log(df1) - Math.log(x);
            const deltaGamma = a >= 1e4 && b < 1e-4 * a
                ? b * Math.log(a) + (b * (b - 1)) / (2 * a) - (b * (2 * b * b - 3 * b + 1)) / (12 * a * a)
                : a === 1
                    ? logGammaB1
                    : gammaln(a + b) - gammaln(a);
            return Math.min(1, Math.exp(b * logZ + deltaGamma - logGammaB1));
        }
        const abSum = a + b + 2;
        const thresh = Number.isFinite(abSum) ? (a + 1) / abSum : 0;
        if (w < thresh) {
            const cdf = ibeta(w, a, b);
            return cdf === false ? NaN : Math.max(0, 1 - cdf);
        }
        const sf = ibeta(z, b, a);
        return sf === false ? NaN : sf;
    }
    function centralFLogpdf(x, df1, df2) {
        if (!(df1 > 0 && df2 > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x < 0 || x === Infinity) {
            return -Infinity;
        }
        if (x === 0) {
            return df1 < 2 ? Infinity : df1 === 2 ? 0 : -Infinity;
        }
        const a = df1 / 2;
        const b = df2 / 2;
        const logDf1 = Math.log(df1);
        const logDf2 = Math.log(df2);
        const logX = Math.log(x);
        const logRatio = logDf1 + logX - logDf2;
        if (logRatio >= 0) {
            const t = Math.log1p(Math.exp(-logRatio));
            return b * (logDf2 - logDf1) - (b + 1) * logX - (a + b) * t - betaln(a, b);
        }
        const t = Math.log1p(Math.exp(logRatio));
        return a * (logDf1 - logDf2) + (a - 1) * logX - (a + b) * t - betaln(a, b);
    }
    function centralFInv(p, df1, df2) {
        if (p <= 0.5) {
            const x = ibetainv(p, df1 / 2, df2 / 2);
            return (df2 * x) / (df1 * (1 - x));
        }
        const y = ibetainv(1 - p, df2 / 2, df1 / 2);
        return (df2 * (1 - y)) / (df1 * y);
    }
    function centralFMean(df1, df2) {
        return df2 > 2 ? df2 / (df2 - 2) : undefined;
    }
    function centralFMode(df1, df2) {
        return df1 > 2 ? (df2 * (df1 - 2)) / (df1 * (df2 + 2)) : undefined;
    }
    function centralFSample(df1, df2, rng) {
        const x1 = randg(df1 / 2, rng) * 2;
        const x2 = randg(df2 / 2, rng) * 2;
        return x1 / df1 / (x2 / df2);
    }
    function centralFVariance(df1, df2) {
        if (df2 <= 4) {
            return undefined;
        }
        return (2 * df2 * df2 * (df1 + df2 - 2)) / (df1 * (df2 - 2) * (df2 - 2) * (df2 - 4));
    }
    /**
     * Pure exponential continuous distribution
     * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
     */
    const exponential = {
        pdf: exponentialPdf,
        cdf: exponentialCdf,
        sf: exponentialSf,
        logpdf: exponentialLogpdf,
        inv: exponentialInv,
        mean: exponentialMean,
        median: exponentialMedian,
        mode: exponentialMode,
        sample: exponentialSample,
        variance: exponentialVariance,
    };
    /**
     * Pure Weibull continuous distribution (scale-first `(scale, shape)`)
     * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
     */
    const weibull = {
        pdf: weibullPdf,
        cdf: weibullCdf,
        sf: weibullSf,
        logpdf: weibullLogpdf,
        inv: weibullInv,
        mean: weibullMean,
        median: weibullMedian,
        mode: weibullMode,
        sample: weibullSample,
        variance: weibullVariance,
    };
    /**
     * Pure central F continuous distribution
     * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `mode`, `sample`, `variance`).
     */
    const centralF = {
        pdf: centralFPdf,
        cdf: centralFCdf,
        sf: centralFSf,
        logpdf: centralFLogpdf,
        inv: centralFInv,
        mean: centralFMean,
        mode: centralFMode,
        sample: centralFSample,
        variance: centralFVariance,
    };

    const HALF_LN_2PI$1 = 0.5 * Math.log(2 * Math.PI);
    const MIN_NORMAL = 2.2250738585072014e-308;
    const LOG_MIN_SUBNORMAL = -745.1332191019412;
    const SQRT_2PI$1 = Math.sqrt(2 * Math.PI);
    const TEMME_C0$1 = [
        -1 / 3,
        1 / 12,
        -2 / 135,
        1 / 864,
        1 / 2835,
        -139 / 777600,
        3.919263178522438e-5,
        -2185448510679992e-21,
        -1885721917556791e-21,
        7.275957614183426e-7,
    ];
    const TEMME_C1$1 = [
        -1 / 540,
        -1 / 288,
        1 / 378,
        -77 / 77760,
        1 / 4860,
        -1 / 2488320,
        -18098550334489977e-21,
        7.64916091608111e-6,
    ];
    const TEMME_C2$1 = [
        25 / 6048,
        -139 / 51840,
        1 / 1296,
        1 / 497664,
        -6199 / 57736800,
        5531 / 104509440,
    ];
    const TEMME_C3$1 = [
        101 / 155520,
        571 / 2488320,
        -54179 / 115473600,
        41969 / 156764160,
    ];
    /** `1 / (2k + 1)!` for `k = 0..16`, used by DiDonato-Morris `bgrat`. */
    const SINH_COEFFS = [
        1,
        1 / 6,
        1 / 120,
        1 / 5040,
        1 / 362880,
        1 / 39916800,
        1 / 6227020800,
        1 / 1307674368000,
        1 / 355687428096000,
        1 / 121645100408832000,
        1 / 5.109094217170944e19,
        1 / 2.585201673888498e22,
        1 / 1.5511210043330986e25,
        1 / 1.0888869450418352e28,
        1 / 8.841761993739702e30,
        1 / 8.222838654177922e33,
        1 / 8.683317618811886e36,
    ];
    function stirlerr(z) {
        if (z < 15) {
            return gammaln(z) - ((z - 0.5) * Math.log(z) - z + HALF_LN_2PI$1);
        }
        const inv = 1 / z;
        const inv2 = inv * inv;
        return inv * (1 / 12 - inv2 * (1 / 360 - inv2 * (1 / 1260 - inv2 * (1 / 1680 - inv2 / 1188))));
    }
    /** Evaluates `w - log(1 + w)` without cancellation near `w = 0`. */
    function klTerm(w) {
        if (Math.abs(w) < 1e-4) {
            return w * w * (0.5 - w * (1 / 3 - w * (0.25 - w * (0.2 - w * (1 / 6 - w / 7)))));
        }
        return w - Math.log1p(w);
    }
    /** Evaluates Loader's Poisson deviance `u * ln(u / mu) - (u - mu)`. */
    function bd0(u, mu) {
        const diff = u - mu;
        if (Math.abs(diff) < 0.2 * (0.5 * u + 0.5 * mu)) {
            const s = u + mu;
            const v = diff / s;
            const v2 = v * v;
            let sum = (diff * diff) / s;
            let ej = 2 * u * v;
            for (let j = 1; j <= 30; j += 1) {
                ej *= v2;
                const contrib = ej / (2 * j + 1);
                sum += contrib;
                if (Math.abs(contrib) <= Math.abs(sum) * 1e-16) {
                    break;
                }
            }
            return sum;
        }
        return u * (Math.log(u) - Math.log(mu)) - diff;
    }
    function logPoissonWeight(k, lambda) {
        if (k === 0) {
            return -lambda;
        }
        if (k < 15) {
            return -lambda + k * Math.log(lambda) - loggam(k + 1);
        }
        return -HALF_LN_2PI$1 - 0.5 * Math.log(k) - stirlerr(k) - bd0(k, lambda);
    }
    function computeBetaArgs(x, df1, df2) {
        const logRatio = Math.log(df1) + Math.log(x) - Math.log(df2);
        let logY;
        let logOneMinusY;
        if (logRatio >= 0) {
            const t = Math.log1p(Math.exp(-logRatio));
            logY = -t;
            logOneMinusY = -logRatio - t;
        }
        else {
            const t = Math.log1p(Math.exp(logRatio));
            logY = logRatio - t;
            logOneMinusY = -t;
        }
        const prod = df1 * x;
        const sum = prod + df2;
        let y;
        let oneMinusY;
        if (prod > 0 && Number.isFinite(sum)) {
            y = prod / sum;
            oneMinusY = df2 / sum;
        }
        else {
            const ratio = df2 / df1;
            const denom = x + ratio;
            if (ratio > 0 && Number.isFinite(denom)) {
                y = x / denom;
                oneMinusY = ratio / denom;
            }
            else if (logRatio <= 0) {
                const u = Math.exp(logRatio);
                y = u / (1 + u);
                oneMinusY = 1 / (1 + u);
            }
            else {
                const v = Math.exp(-logRatio);
                oneMinusY = v / (1 + v);
                y = 1 / (1 + v);
            }
        }
        return { x, df1, df2, y, oneMinusY, logY, logOneMinusY, logRatio };
    }
    function findSeriesPeak(a0, b, lamY) {
        if (!(lamY > 0)) {
            return 0;
        }
        const cNeg = lamY * (a0 + b) - a0;
        if (!(cNeg > 0)) {
            return 0;
        }
        const bq = a0 + 1 - lamY;
        const disc = Math.hypot(a0 - 1 + lamY, 2 * Math.sqrt(lamY) * Math.sqrt(b));
        const jRoot = bq <= 0 ? 0.5 * (-bq + disc) : (2 * cNeg) / (bq + disc);
        return Number.isFinite(jRoot) ? Math.ceil(jRoot) : 0;
    }
    function logGamma1pSmall(u) {
        return u <= 1e-4
            ? u * (-0.5772156649015329 + u * (0.8224670334241132 - u * 0.4006856343865314))
            : gammaln(u + 1);
    }
    /** Evaluates `ln(Gamma(v + u)) - ln(Gamma(v))` for `v >= 15, u > 0` without cancellation. */
    function deltaGammalnLarge(v, u) {
        if (u === 1) {
            return Math.log(v);
        }
        const r = u / v;
        const stirlDiff = stirlerr(v + u) - stirlerr(v);
        return u * Math.log(v) + (u - 0.5) * Math.log1p(r) - v * klTerm(r) + stirlDiff;
    }
    /** Evaluates `ln(B(p, q))` without cancellation for arbitrarily unequal positive shapes. */
    function stableBetaln(p, q) {
        const u = Math.min(p, q);
        const v = Math.max(p, q);
        if (u === 1) {
            return -Math.log(v);
        }
        if (v < 15) {
            return gammaln(u) + gammaln(v) - gammaln(u + v);
        }
        if (u >= 15) {
            const s = u + v;
            return (HALF_LN_2PI$1 +
                0.5 * (Math.log(u) + Math.log(v / s)) +
                stirlerr(u) +
                stirlerr(v) -
                stirlerr(s) +
                u * Math.log(u / s) -
                v * Math.log1p(u / v));
        }
        return gammaln(u) - deltaGammalnLarge(v, u);
    }
    /** Evaluates `p * logZ + q * logCompZ - ln(B(p, q))` without cancellation across all regimes. */
    function logBetaPrefix(z, compZ, logZ, logCompZ, p, q) {
        const s = p + q;
        if (p >= 15 && q >= 15) {
            const sz = s * z;
            const scomp = s * compZ;
            if (z >= MIN_NORMAL &&
                compZ >= MIN_NORMAL &&
                Number.isFinite(sz) &&
                Number.isFinite(scomp) &&
                sz > 0 &&
                scomp > 0) {
                return (0.5 * (Math.log(Math.min(p, q)) + Math.log(Math.max(p, q) / s)) -
                    HALF_LN_2PI$1 +
                    stirlerr(s) -
                    stirlerr(p) -
                    stirlerr(q) -
                    bd0(p, sz) -
                    bd0(q, scomp));
            }
        }
        if (p < 15 && q >= 15) {
            const qz = z >= MIN_NORMAL ? q * z : 0;
            const logQZ = qz > 0 && Number.isFinite(qz) ? Math.log(qz) : Math.log(q) + logZ;
            const r = p / q;
            return (p * logQZ +
                q * logCompZ +
                (p - 0.5) * Math.log1p(r) -
                q * klTerm(r) +
                stirlerr(q + p) -
                stirlerr(q) -
                gammaln(p));
        }
        if (q < 15 && p >= 15) {
            const pComp = compZ >= MIN_NORMAL ? p * compZ : 0;
            const hasPComp = pComp > 0 && Number.isFinite(pComp);
            const logPComp = hasPComp ? Math.log(pComp) : Math.log(p) + logCompZ;
            const r = q / p;
            return (q * logPComp +
                p * logZ +
                (q - 0.5) * Math.log1p(r) -
                p * klTerm(r) +
                stirlerr(p + q) -
                stirlerr(p) -
                gammaln(q));
        }
        return p * logZ + q * logCompZ - stableBetaln(p, q);
    }
    function logBetaDensityTerm(a, b, args) {
        return (logBetaPrefix(args.y, args.oneMinusY, args.logY, args.logOneMinusY, a, b) - Math.log(args.x));
    }
    function evalPoly$1(coeffs, x) {
        let acc = coeffs[coeffs.length - 1];
        for (let i = coeffs.length - 2; i >= 0; i -= 1) {
            acc = acc * x + coeffs[i];
        }
        return acc;
    }
    /**
     * Evaluates regularized incomplete gamma `Q(a, w)` (`!isSf`) or `P(a, w)` (`isSf`)
     * without cancellation or slow iteration counts across all `a > 0` and `w >= 0`.
     */
    function regGammaTail(a, w, logW, isSf) {
        if (w === Infinity || logW === Infinity) {
            return isSf ? 1 : 0;
        }
        if (logW < -700) {
            const logGammaA1 = logGamma1pSmall(a);
            const logP = a * logW - logGammaA1;
            const pVal = logP < LOG_MIN_SUBNORMAL ? 0 : Math.min(1, Math.exp(logP));
            return isSf ? pVal : Math.max(0, 1 - pVal);
        }
        if (a === 1) {
            return isSf ? -Math.expm1(-w) : Math.exp(-w);
        }
        if (a < 500) {
            return isSf ? lowRegGamma(a, w) : uppRegGamma(a, w);
        }
        const ratio = w / a;
        if (ratio >= 0.75 && ratio <= 1.25) {
            const d = bd0(a, w);
            const eta = (w < a ? -1 : 1) * Math.sqrt((2 * d) / a);
            const invA = 1 / a;
            const series = evalPoly$1(TEMME_C0$1, eta) +
                invA *
                    (evalPoly$1(TEMME_C1$1, eta) +
                        invA * (evalPoly$1(TEMME_C2$1, eta) + invA * evalPoly$1(TEMME_C3$1, eta)));
            const ra = (Math.exp(-d) / (SQRT_2PI$1 * Math.sqrt(a))) * series;
            const z = eta * Math.sqrt(0.5 * a);
            const val = isSf ? 0.5 * erfc(-z) - ra : 0.5 * erfc(z) + ra;
            return val < 0 ? 0 : val > 1 ? 1 : val;
        }
        const logPref = 0.5 * Math.log(a / (2 * Math.PI)) - stirlerr(a) - bd0(a, w);
        if (w < a) {
            let ap = a;
            let total = 1 / a;
            let del = total;
            for (let i = 1; i <= 500; i += 1) {
                ap += 1;
                del *= w / ap;
                total += del;
                if (Math.abs(del) <= Math.abs(total) * 1e-16) {
                    break;
                }
            }
            const pVal = Math.min(1, Math.exp(logPref + Math.log(total)));
            return isSf ? pVal : Math.max(0, 1 - pVal);
        }
        const fpmin = 1e-300;
        let b = w + 1 - a;
        let c = 1 / fpmin;
        let d = 1 / (Math.abs(b) >= fpmin ? b : fpmin);
        let h = d;
        for (let i = 1; i <= 500; i += 1) {
            const an = -i * (i - a);
            b += 2;
            d = an * d + b;
            if (Math.abs(d) < fpmin) {
                d = fpmin;
            }
            c = b + an / c;
            if (Math.abs(c) < fpmin) {
                c = fpmin;
            }
            d = 1 / d;
            const del = d * c;
            h *= del;
            if (Math.abs(del - 1) <= 1e-15) {
                break;
            }
        }
        const qVal = Math.min(1, Math.exp(logPref + Math.log(h)));
        return isSf ? Math.max(0, 1 - qVal) : qVal;
    }
    /** DiDonato-Morris `bgrat` expansion of `I_z(p, q)` for large `p >> q` and `z` near `1`. */
    function betaBgrat(logZ, p, q) {
        const t = p + 0.5 * (q - 1);
        const twoT = 2 * t;
        const u = -t * logZ;
        if (!(u > 0) || !Number.isFinite(u)) {
            return NaN;
        }
        const r = q / p;
        const logL = (q - 0.5) * Math.log1p(r) -
            p * klTerm(r) -
            q * Math.log1p((q - 1) / (2 * p)) +
            stirlerr(p + q) -
            stirlerr(p);
        const logGammaQ1 = logGamma1pSmall(q);
        const logU = Math.log(u);
        let qScaled = regGammaTail(q, u, logU, false);
        const logE0 = q * logU - u - logGammaQ1;
        let eScaled = logE0 < LOG_MIN_SUBNORMAL ? 0 : Math.exp(logE0);
        if (qScaled === 0 && eScaled === 0) {
            return 0;
        }
        const coeffs = [1];
        let sum = qScaled;
        for (let n = 1; n <= 16; n += 1) {
            let cn = 0;
            for (let k = 1; k <= n; k += 1) {
                cn += (k * q - n) * SINH_COEFFS[k] * coeffs[n - k];
            }
            cn /= n;
            coeffs.push(cn);
            const a = q + 2 * (n - 1);
            const q1 = qScaled + eScaled;
            const e1 = eScaled * (u / (a + 1));
            const q2 = q1 + e1;
            const e2 = e1 * (u / (a + 2));
            const fac = (a / twoT) * ((a + 1) / twoT);
            qScaled = q2 * fac;
            eScaled = e2 * fac;
            const term = cn * qScaled;
            sum += term;
            if (Math.abs(term) <= Math.abs(sum) * 1e-16) {
                const val = Math.exp(logL) * sum;
                return val < 0 ? 0 : val > 1 ? 1 : val;
            }
        }
        return NaN;
    }
    function stableBetacf(z, compZ, p, q) {
        const fpmin = 1e-30;
        const qab = p + q;
        const qap = p + 1;
        const qam = p - 1;
        let c = 1;
        let d = z > 0.5 ? (1 - q + qab * compZ) / qap : 1 - (qab * z) / qap;
        if (Math.abs(d) < fpmin) {
            d = fpmin;
        }
        d = 1 / d;
        let h = d;
        const isLarge = p >= 5000 && q >= 5000;
        const maxIter = isLarge ? 500 : 2000;
        const tol = isLarge ? 1e-12 : 1e-14;
        for (let m = 1; m <= maxIter; m += 1) {
            const m2 = 2 * m;
            let aa = (m * (q - m) * z) / ((qam + m2) * (p + m2));
            d = 1 + aa * d;
            if (Math.abs(d) < fpmin) {
                d = fpmin;
            }
            c = 1 + aa / c;
            if (Math.abs(c) < fpmin) {
                c = fpmin;
            }
            d = 1 / d;
            h *= d * c;
            aa = (-(p + m) * (qab + m) * z) / ((p + m2) * (qap + m2));
            d = 1 + aa * d;
            if (Math.abs(d) < fpmin) {
                d = fpmin;
            }
            c = 1 + aa / c;
            if (Math.abs(c) < fpmin) {
                c = fpmin;
            }
            d = 1 / d;
            const del = d * c;
            h *= del;
            if (Math.abs(del - 1) < tol) {
                return { value: h, converged: true };
            }
        }
        return { value: h, converged: false };
    }
    function betaSmallTail(logZ, p, q) {
        const logGammaP1 = logGamma1pSmall(p);
        if (q >= 1e20) {
            const logU = Math.log(q) + logZ;
            return regGammaTail(p, logU >= -708.3964 ? Math.exp(logU) : 0, logU, true);
        }
        if (p >= 300) {
            return 0;
        }
        const deltaGamma = p === 1
            ? Math.log(q)
            : q >= 15
                ? deltaGammalnLarge(q, p)
                : q === 1
                    ? logGammaP1
                    : gammaln(p + q) - gammaln(q);
        return Math.min(1, Math.exp(p * logZ + deltaGamma - logGammaP1));
    }
    function stableIbetaLower(z, compZ, logZ, logCompZ, p, q) {
        if (q === 1) {
            const lp = p * logZ;
            return lp < LOG_MIN_SUBNORMAL ? 0 : Math.min(1, Math.exp(lp));
        }
        if (p === 1) {
            const lc = q * logCompZ;
            return lc < LOG_MIN_SUBNORMAL ? 1 : Math.min(1, -Math.expm1(lc));
        }
        if (z < MIN_NORMAL) {
            return betaSmallTail(logZ, p, q);
        }
        if (p >= 15 && p >= 20 * q && q <= 100 && -logZ < 0.5) {
            const t = p + 0.5 * (q - 1);
            const u = -t * logZ;
            if (q + u < 0.7 * t) {
                const bgratVal = betaBgrat(logZ, p, q);
                if (!Number.isNaN(bgratVal)) {
                    return bgratVal;
                }
            }
        }
        if (!Number.isFinite(p + q)) {
            const logU = Math.log(q) + logZ;
            return regGammaTail(p, logU >= -708.3964 ? Math.exp(logU) : 0, logU, true);
        }
        const cf = stableBetacf(z, compZ, p, q);
        if (cf.converged && cf.value > 0 && Number.isFinite(cf.value)) {
            const prefix = logBetaPrefix(z, compZ, logZ, logCompZ, p, q);
            const logVal = prefix + Math.log(cf.value) - Math.log(p);
            return logVal < LOG_MIN_SUBNORMAL ? 0 : Math.min(1, Math.exp(logVal));
        }
        const fallback = ibeta(z, p, q);
        return fallback === false ? NaN : fallback;
    }
    function evalBetaCdf(args, a, b, isSf) {
        const z = isSf ? args.oneMinusY : args.y;
        const compZ = isSf ? args.y : args.oneMinusY;
        const logZ = isSf ? args.logOneMinusY : args.logY;
        const logCompZ = isSf ? args.logY : args.logOneMinusY;
        const p = isSf ? b : a;
        const q = isSf ? a : b;
        const pqSum = p + q + 2;
        const thresh = Number.isFinite(pqSum) ? (p + 1) / pqSum : 0;
        if (z < thresh) {
            return stableIbetaLower(z, compZ, logZ, logCompZ, p, q);
        }
        const comp = stableIbetaLower(compZ, z, logCompZ, logZ, q, p);
        return Number.isNaN(comp) ? NaN : Math.max(0, 1 - comp);
    }

    /**
     * Direct pure-core central F PDF matching `centralF.pdf` for Setsumei-analyzable
     * monomorphic delegation when `ncp === 0`.
     */
    function centralFPdfDirect(x, df1, df2) {
        if (x < 0) {
            return 0;
        }
        if (df1 <= 2) {
            if (x === 0 && df1 < 2) {
                return Infinity;
            }
            if (x === 0 && df1 === 2) {
                return 1;
            }
            const betaVal = betafn(df1 / 2, df2 / 2);
            if (betaVal === undefined) {
                return NaN;
            }
            return ((1 / betaVal) *
                Math.pow(df1 / df2, df1 / 2) *
                Math.pow(x, df1 / 2 - 1) *
                Math.pow(1 + (df1 / df2) * x, -(df1 + df2) / 2));
        }
        const p = (df1 * x) / (df2 + x * df1);
        const q = df2 / (df2 + x * df1);
        const f = (df1 * q) / 2;
        return f * binomialPdf((df1 - 2) / 2, (df1 + df2 - 2) / 2, p);
    }
    /**
     * Direct pure-core central F log-PDF matching `centralF.logpdf` for `ncp === 0`.
     */
    function centralFLogpdfDirect(x, df1, df2) {
        if (!(df1 > 0 && df2 > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x < 0 || x === Infinity) {
            return -Infinity;
        }
        if (x === 0) {
            return df1 < 2 ? Infinity : df1 === 2 ? 0 : -Infinity;
        }
        const a = df1 / 2;
        const b = df2 / 2;
        const logDf1 = Math.log(df1);
        const logDf2 = Math.log(df2);
        const logX = Math.log(x);
        const logRatio = logDf1 + logX - logDf2;
        if (logRatio >= 0) {
            const t = Math.log1p(Math.exp(-logRatio));
            return b * (logDf2 - logDf1) - (b + 1) * logX - (a + b) * t - betaln(a, b);
        }
        const t = Math.log1p(Math.exp(logRatio));
        return a * (logDf1 - logDf2) + (a - 1) * logX - (a + b) * t - betaln(a, b);
    }
    /**
     * Direct pure-core central F survival function matching `centralF.sf` for `ncp === 0`.
     */
    function centralFSfDirect(x, df1, df2) {
        if (!(df1 > 0 && df2 > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x <= 0) {
            return 1;
        }
        if (x === Infinity) {
            return 0;
        }
        const a = df1 / 2;
        const b = df2 / 2;
        const prod = df1 * x;
        const sum = prod + df2;
        let w;
        let z;
        if (prod > 0 && Number.isFinite(sum)) {
            w = prod / sum;
            z = df2 / sum;
        }
        else {
            const r = df2 / df1;
            const denom = x + r;
            if (r > 0 && Number.isFinite(denom)) {
                w = x / denom;
                z = r / denom;
            }
            else {
                const logRatio = Math.log(df1) + Math.log(x) - Math.log(df2);
                if (logRatio <= 0) {
                    const u = Math.exp(logRatio);
                    w = u / (1 + u);
                    z = 1 / (1 + u);
                }
                else {
                    const v = Math.exp(-logRatio);
                    z = v / (1 + v);
                    w = 1 / (1 + v);
                }
            }
        }
        if (z < 2.2250738585072014e-308 && Number.isFinite(df1) && Number.isFinite(df2)) {
            if (b >= 300) {
                return 0;
            }
            const logGammaB1 = b <= 1e-4
                ? b * (-0.5772156649015329 + b * (0.8224670334241132 - b * 0.4006856343865314))
                : gammaln(b + 1);
            if (a >= 1e20) {
                const logY = Math.log(b) - Math.log(x);
                if (logY >= -708.3964) {
                    return Math.min(1, lowRegGamma(b, Math.exp(logY)));
                }
                return Math.min(1, Math.exp(b * logY - logGammaB1));
            }
            const logZ = Math.log(df2) - Math.log(df1) - Math.log(x);
            const deltaGamma = a >= 1e4 && b < 1e-4 * a
                ? b * Math.log(a) + (b * (b - 1)) / (2 * a) - (b * (2 * b * b - 3 * b + 1)) / (12 * a * a)
                : a === 1
                    ? logGammaB1
                    : gammaln(a + b) - gammaln(a);
            return Math.min(1, Math.exp(b * logZ + deltaGamma - logGammaB1));
        }
        const abSum = a + b + 2;
        const thresh = Number.isFinite(abSum) ? (a + 1) / abSum : 0;
        if (w < thresh) {
            const cdf = ibeta(w, a, b);
            return cdf === false ? NaN : Math.max(0, 1 - cdf);
        }
        const sf = ibeta(z, b, a);
        return sf === false ? NaN : sf;
    }
    /**
     * Direct pure-core central F quantile matching `centralF.inv` for `ncp === 0` and Patnaik seeding.
     */
    function centralFInvDirect(p, df1, df2) {
        if (p <= 0.5) {
            const x = ibetainv(p, df1 / 2, df2 / 2);
            return (df2 * x) / (df1 * (1 - x));
        }
        const y = ibetainv(1 - p, df2 / 2, df1 / 2);
        return (df2 * (1 - y)) / (df1 * y);
    }
    /**
     * Direct pure-core central F sampler matching `centralF.sample` draw-for-draw when `ncp === 0`.
     */
    function centralFSampleDirect(df1, df2, rng) {
        const x1 = randg(df1 / 2, rng) * 2;
        const x2 = randg(df2 / 2, rng) * 2;
        return x1 / df1 / (x2 / df2);
    }
    function poissonSampleSmallDirect(l, rng) {
        const limit = Math.exp(-l);
        let p = 1;
        let k = 0;
        do {
            k += 1;
            p *= invokeRng(rng);
        } while (p > limit);
        return k - 1;
    }
    function poissonSampleLargeDirect(l, rng) {
        const lam = l;
        const slam = Math.sqrt(lam);
        const loglam = Math.log(lam);
        const b = 0.931 + 2.53 * slam;
        const a = -0.059 + 0.02483 * b;
        const invalpha = 1.1239 + 1.1328 / (b - 3.4);
        const vr = 0.9277 - 3.6224 / (b - 2);
        while (true) {
            const u = invokeRng(rng) - 0.5;
            const v = invokeRng(rng);
            const us = 0.5 - Math.abs(u);
            const k = Math.floor(((2 * a) / us + b) * u + lam + 0.43);
            if (us >= 0.07 && v <= vr) {
                return k;
            }
            if (k < 0 || (us < 0.013 && v > us)) {
                continue;
            }
            if (Math.log(v) + Math.log(invalpha) - Math.log(a / (us * us) + b) <=
                -lam + k * loglam - loggam(k + 1)) {
                return k;
            }
        }
    }
    /**
     * Direct pure-core Poisson sampler matching `poisson.sample` draw-for-draw for `df1 <= 1`.
     */
    function poissonSampleDirect(l, rng) {
        return l < 10 ? poissonSampleSmallDirect(l, rng) : poissonSampleLargeDirect(l, rng);
    }

    const HALF_LN_PI = 0.5 * Math.log(Math.PI);
    /** Positive half-abscissae of 16-point Gauss-Legendre quadrature on `[-1, 1]`. */
    const GL16_X = [
        0.09501250983763744, 0.2816035507792589, 0.4580167776572274, 0.6178762444026438,
        0.755404408355003, 0.8656312023878318, 0.9445750230732326, 0.9894009349916499,
    ];
    /** Matching half-weights of 16-point Gauss-Legendre quadrature on `[-1, 1]`. */
    const GL16_W = [
        0.1894506104550685, 0.1826034150449236, 0.16915651939500254, 0.14959598881657674,
        0.12462897125553388, 0.09515851168249279, 0.06225352393864789, 0.027152459411754096,
    ];
    const BASE_MESH = [
        -24, -20, -16, -12, -8, -5, -3, -1.5, 0, 1.5, 3, 5, 8, 12, 16, 20, 24,
    ];
    /** Evaluates `sqrt(2 * pi * u) * exp(-u) * I_nu(u)` via Hankel's asymptotic series. */
    function hankelScaledBessel(nu, u) {
        const mu4 = 4 * nu * nu;
        let sum = 1;
        let term = 1;
        for (let k = 1; k <= 20; k += 1) {
            const m = 2 * k - 1;
            const next = term * (-(mu4 - m * m) / (8 * k * u));
            if (Math.abs(next) > Math.abs(term)) {
                break;
            }
            term = next;
            sum += term;
            if (Math.abs(term) <= Math.abs(sum) * 1e-16) {
                break;
            }
        }
        return sum;
    }
    /** Evaluates `ln(1 + sum_{k=1..4} U_k(p) / nu^k)` from Olver's uniform Bessel expansion. */
    function olverLogSeries(nu, p) {
        const p2 = p * p;
        const invNu = 1 / nu;
        const u1 = (p * (3 - 5 * p2)) / 24;
        const u2 = (p2 * (81 + p2 * (-462 + 385 * p2))) / 1152;
        const u3 = (p * p2 * (30375 + p2 * (-369603 + p2 * (765765 - 425425 * p2)))) / 414720;
        const u4 = (p2 *
            p2 *
            (4465125 + p2 * (-94121676 + p2 * (349922430 + p2 * (-446185740 + 185910725 * p2))))) /
            39813120;
        const corr = invNu * (u1 + invNu * (u2 + invNu * (u3 + invNu * u4)));
        return Math.log1p(corr);
    }
    /** Evaluates `ln(w^b * exp(-w) / Gamma(b))` without cancellation for all `b > 0`. */
    function logGammaKernel(b, w, logW) {
        if (b >= 15 && w > 0 && Number.isFinite(w)) {
            return 0.5 * Math.log(b) - HALF_LN_2PI$1 - stirlerr(b) - bd0(b, w);
        }
        return b * logW - w - gammaln(b);
    }
    function evalHankelLogDensityZ(tau, ctx) {
        const ratio = tau / ctx.c;
        if (ratio <= -1) {
            return -Infinity;
        }
        const u = 2 * ctx.lambda * (1 + ratio);
        const h = hankelScaledBessel(ctx.nu, u);
        if (!(h > 0)) {
            return -Infinity;
        }
        return -HALF_LN_PI - tau * tau + (ctx.a0 - 0.5) * Math.log1p(ratio) + Math.log(h);
    }
    function evalHankelLogPdfIntegrand(tau, ctx) {
        const ratio = tau / ctx.c;
        if (ratio <= -1) {
            return -Infinity;
        }
        const logZ = evalHankelLogDensityZ(tau, ctx);
        if (!Number.isFinite(logZ)) {
            return -Infinity;
        }
        const logW = ctx.logW0 + 2 * Math.log1p(ratio);
        const w = logW < LOG_MIN_SUBNORMAL ? 0 : Math.exp(logW);
        return logZ + logGammaKernel(ctx.b, w, logW);
    }
    function evalOlverLogDensityZ(delta, ctx) {
        const ratio = delta / ctx.z0;
        if (ratio <= -1) {
            return -Infinity;
        }
        const qRel = 4 * (ctx.lambda / ctx.s0) * (delta / ctx.s0);
        if (qRel <= -1) {
            return -Infinity;
        }
        const sqrt1p = Math.sqrt(1 + qRel);
        const r = ctx.s0 * sqrt1p;
        const d = (4 * (ctx.lambda / ctx.s0) * delta) / (1 + sqrt1p);
        const denom = 2 * ctx.z0 + d;
        const twoDeltaMinusD = 2 * delta - d;
        const s = twoDeltaMinusD / denom;
        const phi = -(d * twoDeltaMinusD) / (2 * denom) - ctx.nu * klTerm(s);
        return phi - 0.5 * Math.log(r) - HALF_LN_2PI$1 + olverLogSeries(ctx.nu, ctx.nu / r);
    }
    function evalOlverLogPdfIntegrand(delta, ctx) {
        const ratio = delta / ctx.z0;
        if (ratio <= -1) {
            return -Infinity;
        }
        const logZ = evalOlverLogDensityZ(delta, ctx);
        if (!Number.isFinite(logZ)) {
            return -Infinity;
        }
        const logW = ctx.logW0 + Math.log1p(ratio);
        const w = logW < LOG_MIN_SUBNORMAL ? 0 : Math.exp(logW);
        return logZ + logGammaKernel(ctx.b, w, logW);
    }
    function buildSortedBreaks(loBound, hiBound, stepPos, stepWidth) {
        const pts = [];
        for (let i = 0; i < BASE_MESH.length; i += 1) {
            const p = BASE_MESH[i];
            if (p > loBound && p < hiBound) {
                pts.push(p);
            }
        }
        pts.push(loBound, hiBound);
        if (Number.isFinite(stepPos) && stepPos > loBound && stepPos < hiBound && stepWidth < 1) {
            const w = Math.max(stepWidth, 1e-12);
            const offsets = [-6, -3, -1, 0, 1, 3, 6];
            for (let i = 0; i < offsets.length; i += 1) {
                const p = stepPos + offsets[i] * w;
                if (p > loBound && p < hiBound) {
                    pts.push(p);
                }
            }
            if (Math.abs(stepPos) > 10) {
                const wingOffsets = [-2, -1, 1, 2];
                for (let i = 0; i < wingOffsets.length; i += 1) {
                    const p = stepPos + wingOffsets[i];
                    if (p > loBound && p < hiBound) {
                        pts.push(p);
                    }
                }
            }
        }
        pts.sort((a, b) => a - b);
        const unique = [pts[0]];
        for (let i = 1; i < pts.length; i += 1) {
            if (pts[i] - unique[unique.length - 1] > 1e-14) {
                unique.push(pts[i]);
            }
        }
        return unique;
    }
    function integrateHankelLogpdf(ctx, args) {
        const m = ctx.a0 - 0.5 + 2 * ctx.b;
        const rad = Math.sqrt(ctx.c * ctx.c + (2 * m) / args.y);
        const tauPeak = -ctx.c * args.oneMinusY + m / (ctx.c + rad);
        const tPeak = ctx.c + tauPeak;
        const curv = 2 / args.y + m / (tPeak * tPeak);
        const sigma = curv > 0 && Number.isFinite(curv) ? 1 / Math.sqrt(curv) : 0.7;
        const peakLog = evalHankelLogPdfIntegrand(tauPeak, ctx);
        if (!Number.isFinite(peakLog)) {
            return peakLog;
        }
        let total = 0;
        const panelWidth = 2 * sigma;
        for (let dirIdx = 0; dirIdx < 2; dirIdx += 1) {
            const dir = dirIdx === 0 ? 1 : -1;
            for (let pIdx = 0; pIdx < 20; pIdx += 1) {
                const aEdge = tauPeak + dir * pIdx * panelWidth;
                const bEdge = tauPeak + dir * (pIdx + 1) * panelWidth;
                const lo = Math.max(-ctx.c * (1 - 1e-15), Math.min(aEdge, bEdge));
                const hi = Math.max(aEdge, bEdge);
                if (!(hi > lo)) {
                    break;
                }
                const mid = 0.5 * (lo + hi);
                const half = 0.5 * (hi - lo);
                let panel = 0;
                for (let i = 0; i < GL16_X.length; i += 1) {
                    const off = half * GL16_X[i];
                    const l1 = evalHankelLogPdfIntegrand(mid - off, ctx) - peakLog;
                    const l2 = evalHankelLogPdfIntegrand(mid + off, ctx) - peakLog;
                    const v1 = l1 < LOG_MIN_SUBNORMAL ? 0 : Math.exp(l1);
                    const v2 = l2 < LOG_MIN_SUBNORMAL ? 0 : Math.exp(l2);
                    panel += GL16_W[i] * (v1 + v2);
                }
                panel *= half;
                total += panel;
                if (pIdx >= 2 && panel <= total * 1e-16) {
                    break;
                }
            }
        }
        return total > 0 ? peakLog + Math.log(total) - Math.log(args.x) : -Infinity;
    }
    function integrateOlverLogpdf(ctx, args) {
        const b1 = (ctx.lambda * (1 + args.y) + ctx.nu) * args.oneMinusY - 2 * ctx.b * args.y;
        const b1Rel = b1 / ctx.z0;
        const p1Rel = 1 + b1Rel;
        const bRel = ctx.b / ctx.z0;
        const lamRel = ctx.lambda / ctx.z0;
        const nuRel = ctx.nu / ctx.z0;
        const q1Rel = b1Rel + bRel * (nuRel + bRel) * args.y * args.y;
        const discRel = args.y * Math.hypot(lamRel * args.y + nuRel, 2 * Math.sqrt(bRel) * Math.sqrt(lamRel * args.y));
        const deltaPeak = p1Rel >= 0 ? ((-2 * q1Rel) / (p1Rel + discRel)) * ctx.z0 : 0.5 * (-p1Rel + discRel) * ctx.z0;
        const zPeak = ctx.z0 + deltaPeak;
        const qRelPeak = 4 * (ctx.lambda / ctx.s0) * (deltaPeak / ctx.s0);
        const rPeak = ctx.s0 * Math.sqrt(Math.max(1e-300, 1 + qRelPeak));
        const sqrtR = Math.sqrt(rPeak);
        const sigma = (2 * zPeak) / Math.hypot(sqrtR + ctx.nu / sqrtR, 2 * Math.sqrt(ctx.b));
        const peakLog = evalOlverLogPdfIntegrand(deltaPeak, ctx);
        if (!Number.isFinite(peakLog)) {
            return peakLog;
        }
        let total = 0;
        const panelWidth = 2 * sigma;
        for (let dirIdx = 0; dirIdx < 2; dirIdx += 1) {
            const dir = dirIdx === 0 ? 1 : -1;
            for (let pIdx = 0; pIdx < 20; pIdx += 1) {
                const aEdge = deltaPeak + dir * pIdx * panelWidth;
                const bEdge = deltaPeak + dir * (pIdx + 1) * panelWidth;
                const lo = Math.max(-ctx.z0 * (1 - 1e-15), Math.min(aEdge, bEdge));
                const hi = Math.max(aEdge, bEdge);
                if (!(hi > lo)) {
                    break;
                }
                const mid = 0.5 * (lo + hi);
                const half = 0.5 * (hi - lo);
                let panel = 0;
                for (let i = 0; i < GL16_X.length; i += 1) {
                    const off = half * GL16_X[i];
                    const l1 = evalOlverLogPdfIntegrand(mid - off, ctx) - peakLog;
                    const l2 = evalOlverLogPdfIntegrand(mid + off, ctx) - peakLog;
                    const v1 = l1 < LOG_MIN_SUBNORMAL ? 0 : Math.exp(l1);
                    const v2 = l2 < LOG_MIN_SUBNORMAL ? 0 : Math.exp(l2);
                    panel += GL16_W[i] * (v1 + v2);
                }
                panel *= half;
                total += panel;
                if (pIdx >= 2 && panel <= total * 1e-16) {
                    break;
                }
            }
        }
        return total > 0 ? peakLog + Math.log(total) - Math.log(args.x) : -Infinity;
    }
    function evalHankelTailIntegrand(tau, ctx, isSf) {
        const ratio = tau / ctx.c;
        if (ratio <= -1) {
            return 0;
        }
        const logZ = evalHankelLogDensityZ(tau, ctx);
        if (logZ < LOG_MIN_SUBNORMAL) {
            return 0;
        }
        const logW = ctx.logW0 + 2 * Math.log1p(ratio);
        const w = logW < LOG_MIN_SUBNORMAL ? 0 : Math.exp(logW);
        const tail = regGammaTail(ctx.b, w, logW, isSf);
        return tail > 0 ? Math.exp(logZ) * tail : 0;
    }
    function integrateHankelCdfSf(ctx, isSf) {
        const loBound = Math.max(-28, -ctx.c * (1 - 1e-12));
        const hiBound = 28;
        const halfLogStep = 0.5 * (Math.log(ctx.b) - ctx.logW0);
        const stepPos = Math.abs(halfLogStep) < 50 ? ctx.c * Math.expm1(halfLogStep) : NaN;
        const stepWidth = ctx.b > 1 ? ctx.c / (2 * Math.sqrt(ctx.b)) : Infinity;
        const breaks = buildSortedBreaks(loBound, hiBound, stepPos, stepWidth);
        let total = 0;
        for (let pIdx = 0; pIdx < breaks.length - 1; pIdx += 1) {
            const lo = breaks[pIdx];
            const hi = breaks[pIdx + 1];
            const mid = 0.5 * (lo + hi);
            const half = 0.5 * (hi - lo);
            let panel = 0;
            for (let i = 0; i < GL16_X.length; i += 1) {
                const off = half * GL16_X[i];
                panel +=
                    GL16_W[i] *
                        (evalHankelTailIntegrand(mid - off, ctx, isSf) +
                            evalHankelTailIntegrand(mid + off, ctx, isSf));
            }
            total += panel * half;
        }
        return total < 0 ? 0 : total > 1 ? 1 : total;
    }
    function evalOlverTailIntegrand(s, ctx, isSf) {
        const delta = s * ctx.sigma0;
        const ratio = delta / ctx.z0;
        if (ratio <= -1) {
            return 0;
        }
        const logZ = evalOlverLogDensityZ(delta, ctx) + Math.log(ctx.sigma0);
        if (logZ < LOG_MIN_SUBNORMAL) {
            return 0;
        }
        const logW = ctx.logW0 + Math.log1p(ratio);
        const w = logW < LOG_MIN_SUBNORMAL ? 0 : Math.exp(logW);
        const tail = regGammaTail(ctx.b, w, logW, isSf);
        return tail > 0 ? Math.exp(logZ) * tail : 0;
    }
    function integrateOlverCdfSf(ctx, isSf) {
        const loBound = Math.max(-28, (-ctx.z0 / ctx.sigma0) * (1 - 1e-12));
        const hiBound = 28;
        const logStep = Math.log(ctx.b) - ctx.logW0;
        const stepPos = Math.abs(logStep) < 50 ? (ctx.z0 / ctx.sigma0) * Math.expm1(logStep) : NaN;
        const stepWidth = ctx.b > 1 && Math.abs(logStep) < 50
            ? (ctx.z0 / ctx.sigma0) * Math.exp(logStep - 0.5 * Math.log(ctx.b))
            : Infinity;
        const breaks = buildSortedBreaks(loBound, hiBound, stepPos, stepWidth);
        let total = 0;
        for (let pIdx = 0; pIdx < breaks.length - 1; pIdx += 1) {
            const lo = breaks[pIdx];
            const hi = breaks[pIdx + 1];
            const mid = 0.5 * (lo + hi);
            const half = 0.5 * (hi - lo);
            let panel = 0;
            for (let i = 0; i < GL16_X.length; i += 1) {
                const off = half * GL16_X[i];
                panel +=
                    GL16_W[i] *
                        (evalOlverTailIntegrand(mid - off, ctx, isSf) +
                            evalOlverTailIntegrand(mid + off, ctx, isSf));
            }
            total += panel * half;
        }
        return total < 0 ? 0 : total > 1 ? 1 : total;
    }
    /** Converged 1D quadrature evaluator for large-parameter non-central F log-density. */
    function noncentralFLogpdfQuad(params, args) {
        const a0 = 0.5 * params.df1;
        const b = 0.5 * params.df2;
        const lambda = 0.5 * params.ncp;
        const nu = a0 - 1;
        if (nu < 100) {
            const ctx = {
                a0,
                b,
                nu,
                lambda,
                c: Math.sqrt(lambda),
                logW0: Math.log(lambda) - args.logRatio,
            };
            return integrateHankelLogpdf(ctx, args);
        }
        const z0 = lambda + nu;
        const s0 = 2 * lambda + nu;
        const ctx = {
            b,
            nu,
            lambda,
            z0,
            s0,
            logW0: Math.log(z0) - args.logRatio,
        };
        return integrateOlverLogpdf(ctx, args);
    }
    /** Converged 1D quadrature evaluator for large-parameter non-central F CDF and SF. */
    function noncentralFCdfSfQuad(params, args, isSf) {
        const a0 = 0.5 * params.df1;
        const b = 0.5 * params.df2;
        const lambda = 0.5 * params.ncp;
        const nu = a0 - 1;
        if (nu < 100) {
            const ctx = {
                a0,
                b,
                nu,
                lambda,
                c: Math.sqrt(lambda),
                logW0: Math.log(lambda) - args.logRatio,
            };
            return integrateHankelCdfSf(ctx, isSf);
        }
        const z0 = lambda + nu;
        const s0 = 2 * lambda + nu;
        const ctx = {
            b,
            nu,
            lambda,
            z0,
            s0,
            sigma0: Math.sqrt(s0),
            logW0: Math.log(z0) - args.logRatio,
        };
        return integrateOlverCdfSf(ctx, isSf);
    }

    const SERIES_MAX_STEPS = 100000;
    const QUAD_PEAK_THRESHOLD = 1e6;
    function isInvalidParams(df1, df2, ncp) {
        return (!(df1 > 0 && df2 > 0 && ncp >= 0) ||
            !Number.isFinite(df1) ||
            !Number.isFinite(df2) ||
            !Number.isFinite(ncp));
    }
    function safeMidpoint(lo, hi) {
        if (lo > 0 && hi > 10 * lo) {
            return Math.sqrt(lo) * Math.sqrt(hi);
        }
        return lo + 0.5 * (hi - lo);
    }
    function noncentralFLogpdfPositive(x, params) {
        const args = computeBetaArgs(x, params.df1, params.df2);
        const lambda = 0.5 * params.ncp;
        const a0 = 0.5 * params.df1;
        const b = 0.5 * params.df2;
        const lamY = lambda === 0 ? 0 : Math.exp(Math.log(lambda) + args.logY);
        const jStar = findSeriesPeak(a0, b, lamY);
        if (jStar >= QUAD_PEAK_THRESHOLD) {
            return noncentralFLogpdfQuad(params, args);
        }
        const lStar = logPoissonWeight(jStar, lambda) + logBetaDensityTerm(a0 + jStar, b, args);
        if (lamY === 0 || !Number.isFinite(lStar)) {
            return lStar;
        }
        let sum = 1;
        let sUp = 1;
        let upConverged = false;
        for (let step = 0; step < SERIES_MAX_STEPS; step += 1) {
            const j = jStar + step;
            const r = (lamY / (j + 1)) * (1 + b / (a0 + j));
            sUp *= r;
            sum += sUp;
            if (sUp === 0 || (r < 1 && sUp <= sum * 1e-16 * (1 - r))) {
                upConverged = true;
                break;
            }
        }
        let sDown = 1;
        let downConverged = jStar === 0;
        const downLimit = Math.min(jStar, SERIES_MAX_STEPS);
        for (let step = 1; step <= downLimit; step += 1) {
            const j = jStar - step;
            const r = (j + 1) / lamY / (1 + b / (a0 + j));
            sDown *= r;
            sum += sDown;
            if (sDown === 0 || (r < 1 && sDown <= sum * 1e-16 * (1 - r))) {
                downConverged = true;
                break;
            }
            if (j === 0) {
                downConverged = true;
            }
        }
        if (!upConverged || !downConverged) {
            return noncentralFLogpdfQuad(params, args);
        }
        return lStar + Math.log(sum);
    }
    function noncentralFCdfSfPositive(x, params, isSf) {
        const args = computeBetaArgs(x, params.df1, params.df2);
        const lambda = 0.5 * params.ncp;
        const a0 = 0.5 * params.df1;
        const b = 0.5 * params.df2;
        if (lambda === 0) {
            return evalBetaCdf(args, a0, b, isSf);
        }
        if (lambda >= QUAD_PEAK_THRESHOLD) {
            return noncentralFCdfSfQuad(params, args, isSf);
        }
        const lamY = Math.exp(Math.log(lambda) + args.logY);
        const j0 = Math.floor(lambda);
        const jStar = findSeriesPeak(a0, b, lamY);
        let jStart = isSf ? Math.max(j0, jStar) : Math.min(j0, jStar);
        let logW0 = logPoissonWeight(jStart, lambda);
        if (logW0 < LOG_MIN_SUBNORMAL && jStart !== j0) {
            jStart = j0;
            logW0 = logPoissonWeight(jStart, lambda);
        }
        const beta0 = evalBetaCdf(args, a0 + jStart, b, isSf);
        if (!Number.isFinite(beta0)) {
            return NaN;
        }
        if (!isSf && jStart === 0 && beta0 === 0) {
            return 0;
        }
        const useLogW = logW0 < -700;
        const w0 = logW0 < LOG_MIN_SUBNORMAL ? 0 : Math.exp(logW0);
        const t0 = beta0 === 0 ? 0 : useLogW ? Math.exp(logW0 + Math.log(beta0)) : w0 * beta0;
        let sum = t0;
        let converged = true;
        for (let dirIdx = 0; dirIdx < 2; dirIdx += 1) {
            const dir = dirIdx === 0 ? 1 : -1;
            if ((!isSf && dir > 0 && beta0 === 0) || (isSf && dir < 0 && beta0 === 0)) {
                continue;
            }
            let w = w0;
            let prev = t0;
            let dirDone = false;
            for (let step = 1; step <= SERIES_MAX_STEPS; step += 1) {
                const j = jStart + dir * step;
                if (j < 0) {
                    dirDone = true;
                    break;
                }
                const lw = useLogW ? logPoissonWeight(j, lambda) : 0;
                if (useLogW) {
                    w = lw < LOG_MIN_SUBNORMAL ? 0 : Math.exp(lw);
                }
                else {
                    w *= dir > 0 ? lambda / j : (j + 1) / lambda;
                }
                const movingTowardMode = (dir > 0 && j < j0) || (dir < 0 && j > j0);
                if (w === 0 && !movingTowardMode) {
                    dirDone = true;
                    break;
                }
                const betaVal = w === 0 ? 0 : evalBetaCdf(args, a0 + j, b, isSf);
                if (!Number.isFinite(betaVal)) {
                    return NaN;
                }
                if (w > 0 && ((!isSf && dir > 0 && betaVal === 0) || (isSf && dir < 0 && betaVal === 0))) {
                    dirDone = true;
                    break;
                }
                let term = 0;
                if (w > 0 && betaVal > 0) {
                    term = useLogW ? Math.exp(lw + Math.log(betaVal)) : w * betaVal;
                }
                sum += term;
                if (!movingTowardMode &&
                    step >= 4 &&
                    term <= prev &&
                    (term === 0 || (sum > 0 && term <= sum * 1e-16 * (1 - term / prev)))) {
                    dirDone = true;
                    break;
                }
                prev = term;
            }
            if (!dirDone) {
                converged = false;
            }
        }
        if (!converged) {
            return noncentralFCdfSfQuad(params, args, isSf);
        }
        return sum > 1 ? 1 : sum;
    }
    function evalInvResidual(x, p, params) {
        const useUpper = p > 0.5;
        const prob = noncentralFCdfSfPositive(x, params, useUpper);
        const err = useUpper ? 1 - p - prob : prob - p;
        return { prob, err };
    }
    function bracketQuantile(x0, p, params) {
        const r0 = evalInvResidual(x0, p, params);
        if (Number.isNaN(r0.err)) {
            return { exact: NaN, lo: NaN, hi: NaN };
        }
        if (r0.err === 0) {
            return { exact: x0, lo: x0, hi: x0 };
        }
        if (r0.err < 0) {
            let lo = x0;
            let hi = x0;
            for (let i = 0; i < 600; i += 1) {
                const nextHi = hi * (hi > 1e30 ? 16 : hi > 1e6 ? 4 : 2);
                if (!Number.isFinite(nextHi)) {
                    const rMax = evalInvResidual(Number.MAX_VALUE, p, params);
                    if (Number.isNaN(rMax.err)) {
                        return { exact: NaN, lo: NaN, hi: NaN };
                    }
                    if (rMax.err === 0) {
                        return { exact: Number.MAX_VALUE, lo: Number.MAX_VALUE, hi: Number.MAX_VALUE };
                    }
                    if (rMax.err < 0) {
                        return { exact: Infinity, lo: NaN, hi: NaN };
                    }
                    return { exact: NaN, lo, hi: Number.MAX_VALUE };
                }
                hi = nextHi;
                const r = evalInvResidual(hi, p, params);
                if (Number.isNaN(r.err)) {
                    return { exact: NaN, lo: NaN, hi: NaN };
                }
                if (r.err === 0) {
                    return { exact: hi, lo: hi, hi };
                }
                if (r.err > 0) {
                    return { exact: NaN, lo, hi };
                }
                lo = hi;
            }
            return { exact: NaN, lo: NaN, hi: NaN };
        }
        let hi = x0;
        let lo = x0;
        for (let i = 0; i < 600; i += 1) {
            const nextLo = lo / (lo < 1e-30 ? 16 : lo < 1e-6 ? 4 : 2);
            if (nextLo === 0) {
                return { exact: NaN, lo: 0, hi };
            }
            lo = nextLo;
            const r = evalInvResidual(lo, p, params);
            if (Number.isNaN(r.err)) {
                return { exact: NaN, lo: NaN, hi: NaN };
            }
            if (r.err === 0) {
                return { exact: lo, lo, hi: lo };
            }
            if (r.err < 0) {
                return { exact: NaN, lo, hi };
            }
            hi = lo;
        }
        return { exact: NaN, lo: 0, hi };
    }
    function noncentralFInvPositive(p, params) {
        const df1 = params.df1;
        const df2 = params.df2;
        const ncp = params.ncp;
        const s = df1 + ncp;
        const denom = df1 + 2 * ncp;
        const df1Star = Number.isFinite(denom) ? s * (s / denom) : 0.5 * ncp;
        const c = 1 + ncp / df1;
        let x0 = c * centralFInvDirect(p, df1Star, df2);
        if (!(x0 > 0) || !Number.isFinite(x0)) {
            const fallback = df2 > 2 ? (df2 / (df2 - 2)) * c : c;
            x0 = fallback > 0 && Number.isFinite(fallback) ? fallback : 1;
        }
        const bracket = bracketQuantile(x0, p, params);
        if (!Number.isNaN(bracket.exact)) {
            return bracket.exact;
        }
        if (Number.isNaN(bracket.lo) || Number.isNaN(bracket.hi)) {
            return NaN;
        }
        const useUpper = p > 0.5;
        const target = useUpper ? 1 - p : p;
        const logTarget = Math.log(target);
        let lo = bracket.lo;
        let hi = bracket.hi;
        let x = safeMidpoint(lo, hi);
        let prevWidth = hi - lo;
        for (let iter = 0; iter < 100; iter += 1) {
            const res = evalInvResidual(x, p, params);
            if (Number.isNaN(res.err)) {
                return NaN;
            }
            if (res.err === 0) {
                return x;
            }
            if (res.err < 0) {
                lo = x;
            }
            else {
                hi = x;
            }
            const width = hi - lo;
            const tol = 1e-13 * Math.max(1e-300, x);
            if (width <= tol) {
                return lo + 0.5 * width;
            }
            let nextX = safeMidpoint(lo, hi);
            const lp = noncentralFLogpdfPositive(x, params);
            if (res.prob > 0 && Number.isFinite(lp) && (iter <= 4 || width <= 0.75 * prevWidth)) {
                const probMinusTarget = useUpper ? -res.err : res.err;
                const logDiff = Math.abs(probMinusTarget) <= 0.5 * target
                    ? Math.log1p(probMinusTarget / target)
                    : Math.log(res.prob) - logTarget;
                const absLogDiff = Math.abs(logDiff);
                if (absLogDiff > 0) {
                    const logStep = Math.log(absLogDiff) + Math.log(res.prob) - lp;
                    const stepMag = logStep > 709 ? Infinity : Math.exp(logStep);
                    const step = logDiff < 0 ? -stepMag : stepMag;
                    const cand = useUpper ? x + step : x - step;
                    if (Number.isFinite(cand) && cand > lo && cand < hi) {
                        if (Math.abs(cand - x) <= tol && Math.abs(res.err) <= 1e-13 * target) {
                            return cand;
                        }
                        nextX = cand;
                    }
                }
            }
            prevWidth = width;
            x = nextX;
        }
        return lo + 0.5 * (hi - lo);
    }
    function noncentralFPdf(x, df1, df2, ncp) {
        if (isInvalidParams(df1, df2, ncp) || Number.isNaN(x)) {
            return NaN;
        }
        if (x < 0 || x === Infinity) {
            return 0;
        }
        if (x === 0) {
            return df1 < 2 ? Infinity : df1 === 2 ? Math.exp(-0.5 * ncp) : 0;
        }
        if (ncp === 0) {
            return centralFPdfDirect(x, df1, df2);
        }
        return Math.exp(noncentralFLogpdfPositive(x, { df1, df2, ncp }));
    }
    function noncentralFLogpdf(x, df1, df2, ncp) {
        if (isInvalidParams(df1, df2, ncp) || Number.isNaN(x)) {
            return NaN;
        }
        if (x < 0 || x === Infinity) {
            return -Infinity;
        }
        if (x === 0) {
            return df1 < 2 ? Infinity : df1 === 2 ? (ncp === 0 ? 0 : -0.5 * ncp) : -Infinity;
        }
        if (ncp === 0) {
            return centralFLogpdfDirect(x, df1, df2);
        }
        return noncentralFLogpdfPositive(x, { df1, df2, ncp });
    }
    function noncentralFCdf(x, df1, df2, ncp) {
        if (isInvalidParams(df1, df2, ncp) || Number.isNaN(x)) {
            return NaN;
        }
        if (x <= 0) {
            return 0;
        }
        if (x === Infinity) {
            return 1;
        }
        if (ncp === 0) {
            return centralFCdf(x, df1, df2);
        }
        return noncentralFCdfSfPositive(x, { df1, df2, ncp }, false);
    }
    function noncentralFSf(x, df1, df2, ncp) {
        if (isInvalidParams(df1, df2, ncp) || Number.isNaN(x)) {
            return NaN;
        }
        if (x <= 0) {
            return 1;
        }
        if (x === Infinity) {
            return 0;
        }
        if (ncp === 0) {
            return centralFSfDirect(x, df1, df2);
        }
        return noncentralFCdfSfPositive(x, { df1, df2, ncp }, true);
    }
    function noncentralFInv(p, df1, df2, ncp) {
        if (isInvalidParams(df1, df2, ncp) || Number.isNaN(p) || p < 0 || p > 1) {
            return NaN;
        }
        if (p === 0) {
            return 0;
        }
        if (p === 1) {
            return Infinity;
        }
        if (ncp === 0 || 0.5 * ncp === 0) {
            return centralFInvDirect(p, df1, df2);
        }
        return noncentralFInvPositive(p, { df1, df2, ncp });
    }
    function noncentralFMean(df1, df2, ncp) {
        if (isInvalidParams(df1, df2, ncp)) {
            return NaN;
        }
        return df2 > 2 ? (df2 / (df2 - 2)) * (1 + ncp / df1) : undefined;
    }
    function noncentralFVariance(df1, df2, ncp) {
        if (isInvalidParams(df1, df2, ncp)) {
            return NaN;
        }
        if (df2 <= 4) {
            return undefined;
        }
        const dm2 = df2 - 2;
        const dm4 = df2 - 4;
        const r = df2 / dm2;
        const m = 1 + ncp / df1;
        return 2 * r * r * ((m * m) / dm4 + ((1 + (2 * ncp) / df1) * (dm2 / dm4)) / df1);
    }
    function noncentralFSample(df1, df2, ncp, rng) {
        if (typeof rng !== 'function') {
            throw new TypeError('rng must be a function');
        }
        if (isInvalidParams(df1, df2, ncp)) {
            return NaN;
        }
        if (ncp === 0 || 0.5 * ncp === 0) {
            return centralFSampleDirect(df1, df2, rng);
        }
        const den = (2 * randg(0.5 * df2, rng)) / df2;
        if (df1 > 1) {
            const z = randn(rng) + Math.sqrt(ncp);
            const num = (z * z + 2 * randg(0.5 * (df1 - 1), rng)) / df1;
            return num / den;
        }
        const k = poissonSampleDirect(0.5 * ncp, rng);
        const shape1 = 0.5 * df1 + k;
        const num = shape1 > 0 ? (2 * randg(shape1, rng)) / df1 : 0;
        return num / den;
    }
    /**
     * Pure non-central F continuous distribution
     * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `sample`, `variance`).
     */
    const noncentralF = {
        pdf: noncentralFPdf,
        cdf: noncentralFCdf,
        sf: noncentralFSf,
        logpdf: noncentralFLogpdf,
        inv: noncentralFInv,
        mean: noncentralFMean,
        sample: noncentralFSample,
        variance: noncentralFVariance,
    };

    function betaPdf(x, alpha, beta) {
        if (x < 0 || x > 1) {
            return 0;
        }
        if (!(alpha > 0 && beta > 0)) {
            return NaN;
        }
        if (alpha === 1 && beta === 1) {
            return 1;
        }
        if (x === 0) {
            if (alpha === 1) {
                return beta;
            }
            return alpha < 1 ? Infinity : 0;
        }
        if (x === 1) {
            if (beta === 1) {
                return alpha;
            }
            return beta < 1 ? Infinity : 0;
        }
        if (alpha < 512 && beta < 512) {
            const denom = betafn(alpha, beta);
            return denom === undefined ? NaN : (Math.pow(x, alpha - 1) * Math.pow(1 - x, beta - 1)) / denom;
        }
        return Math.exp((alpha - 1) * Math.log(x) + (beta - 1) * Math.log(1 - x) - betaln(alpha, beta));
    }
    /**
     * Evaluates the Beta cumulative distribution function `I_x(alpha, beta)`.
     * Exported directly for downstream pure-core consumers (`noncentralt.cdf`, `models.ols`).
     */
    function betaCdf(x, alpha, beta) {
        if (x < 0) {
            return 0;
        }
        if (x > 1) {
            return 1;
        }
        const res = ibeta(x, alpha, beta);
        return res === false ? NaN : res;
    }
    function betaSf(x, alpha, beta) {
        if (!(alpha > 0 && beta > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x <= 0) {
            return 1;
        }
        if (x >= 1) {
            return 0;
        }
        if (x < (alpha + 1) / (alpha + beta + 2)) {
            const cdf = ibeta(x, alpha, beta);
            return cdf === false ? NaN : Math.max(0, 1 - cdf);
        }
        const res = ibeta(1 - x, beta, alpha);
        return res === false ? NaN : res;
    }
    function betaLogpdf(x, alpha, beta) {
        if (!(alpha > 0 && beta > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x < 0 || x > 1) {
            return -Infinity;
        }
        if (alpha === 1 && beta === 1) {
            return 0;
        }
        if (x === 0) {
            return alpha === 1 ? Math.log(beta) : alpha < 1 ? Infinity : -Infinity;
        }
        if (x === 1) {
            return beta === 1 ? Math.log(alpha) : beta < 1 ? Infinity : -Infinity;
        }
        return (alpha - 1) * Math.log(x) + (beta - 1) * Math.log1p(-x) - betaln(alpha, beta);
    }
    function betaInv(p, alpha, beta) {
        return ibetainv(p, alpha, beta);
    }
    function betaMean(alpha, beta) {
        return alpha / (alpha + beta);
    }
    function betaMedian(alpha, beta) {
        return ibetainv(0.5, alpha, beta);
    }
    function betaMode(alpha, beta) {
        return (alpha - 1) / (alpha + beta - 2);
    }
    function betaSample(alpha, beta, rng) {
        const u = randg(alpha, rng);
        return u / (u + randg(beta, rng));
    }
    function betaVariance(alpha, beta) {
        return (alpha * beta) / (Math.pow(alpha + beta, 2) * (alpha + beta + 1));
    }
    /** Pure-core Beta distribution namespace. */
    const beta = {
        pdf: betaPdf,
        cdf: betaCdf,
        sf: betaSf,
        logpdf: betaLogpdf,
        inv: betaInv,
        mean: betaMean,
        median: betaMedian,
        mode: betaMode,
        sample: betaSample,
        variance: betaVariance,
    };
    function kumaraswamyPdf(x, alpha, beta) {
        if (x < 0 || x > 1) {
            return 0;
        }
        if (x === 0 && alpha === 1) {
            return beta;
        }
        if (x === 1 && beta === 1) {
            return alpha;
        }
        return Math.exp(Math.log(alpha) +
            Math.log(beta) +
            (alpha - 1) * Math.log(x) +
            (beta - 1) * Math.log(1 - Math.pow(x, alpha)));
    }
    function kumaraswamyCdf(x, alpha, beta) {
        if (x < 0) {
            return 0;
        }
        if (x > 1) {
            return 1;
        }
        return -Math.expm1(beta * Math.log1p(-Math.pow(x, alpha)));
    }
    function kumaraswamySf(x, alpha, beta) {
        if (!(alpha > 0 && beta > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x <= 0) {
            return 1;
        }
        if (x >= 1) {
            return 0;
        }
        const logx = x > 0.5 ? Math.log1p(x - 1) : Math.log(x);
        const u = alpha * logx;
        const logOneMinusXa = u > -Math.LN2 ? Math.log(-Math.expm1(u)) : Math.log1p(-Math.exp(u));
        return Math.exp(beta * logOneMinusXa);
    }
    function kumaraswamyLogpdf(x, alpha, beta) {
        if (!(alpha > 0 && beta > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x < 0 || x > 1) {
            return -Infinity;
        }
        if (x === 0) {
            return alpha === 1 ? Math.log(beta) : alpha < 1 ? Infinity : -Infinity;
        }
        if (x === 1) {
            return beta === 1 ? Math.log(alpha) : beta < 1 ? Infinity : -Infinity;
        }
        const logx = x > 0.5 ? Math.log1p(x - 1) : Math.log(x);
        const u = alpha * logx;
        const logOneMinusXa = u > -Math.LN2 ? Math.log(-Math.expm1(u)) : Math.log1p(-Math.exp(u));
        return Math.log(alpha) + Math.log(beta) + (alpha - 1) * logx + (beta - 1) * logOneMinusXa;
    }
    function kumaraswamyInv(p, alpha, beta) {
        return Math.pow(-Math.expm1(Math.log1p(-p) / beta), 1 / alpha);
    }
    function kumaraswamyMean(alpha, beta) {
        const b = betafn(1 + 1 / alpha, beta);
        return b === undefined ? NaN : beta * b;
    }
    function kumaraswamyMedian(alpha, beta) {
        return Math.pow(1 - Math.pow(2, -1 / beta), 1 / alpha);
    }
    function kumaraswamyMode(alpha, beta) {
        if (!(alpha > 1 && beta > 1)) {
            return undefined;
        }
        return Math.pow((alpha - 1) / (alpha * beta - 1), 1 / alpha);
    }
    function kumaraswamyVariance(alpha, beta) {
        if (alpha <= 0 || beta <= 0) {
            return NaN;
        }
        const m1 = kumaraswamyMean(alpha, beta);
        const m2Beta = betafn(1 + 2 / alpha, beta);
        return m2Beta === undefined ? NaN : beta * m2Beta - m1 * m1;
    }
    /** Pure-core Kumaraswamy distribution namespace. */
    const kumaraswamy = {
        pdf: kumaraswamyPdf,
        cdf: kumaraswamyCdf,
        sf: kumaraswamySf,
        logpdf: kumaraswamyLogpdf,
        inv: kumaraswamyInv,
        mean: kumaraswamyMean,
        median: kumaraswamyMedian,
        mode: kumaraswamyMode,
        variance: kumaraswamyVariance,
    };
    function paretoPdf(x, scale, shape) {
        if (x < scale) {
            return 0;
        }
        return (shape / x) * Math.pow(scale / x, shape);
    }
    function paretoCdf(x, scale, shape) {
        if (x < scale) {
            return 0;
        }
        return 1 - Math.pow(scale / x, shape);
    }
    function paretoSf(x, scale, shape) {
        if (!(scale > 0 && shape > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x < scale) {
            return 1;
        }
        const ratio = scale / x;
        if (ratio >= 2.2250738585072014e-308) {
            return Math.pow(ratio, shape);
        }
        return Math.exp(shape * (Math.log(scale) - Math.log(x)));
    }
    function paretoLogpdf(x, scale, shape) {
        if (!(scale > 0 && shape > 0) || Number.isNaN(x)) {
            return NaN;
        }
        if (x < scale) {
            return -Infinity;
        }
        const logRatio = x < 2 * scale ? Math.log1p((x - scale) / scale) : Math.log(x) - Math.log(scale);
        return Math.log(shape) - Math.log(x) - shape * logRatio;
    }
    function paretoInv(p, scale, shape) {
        return scale / Math.pow(1 - p, 1 / shape);
    }
    function paretoMean(scale, shape) {
        if (shape <= 1) {
            return undefined;
        }
        return (shape * scale) / (shape - 1);
    }
    function paretoMedian(scale, shape) {
        return scale * Math.pow(2, 1 / shape);
    }
    function paretoMode(scale) {
        return scale;
    }
    function paretoVariance(scale, shape) {
        if (shape <= 2) {
            return undefined;
        }
        return (scale * scale * shape) / (Math.pow(shape - 1, 2) * (shape - 2));
    }
    /** Pure-core Pareto (Type I) distribution namespace. */
    const pareto = {
        pdf: paretoPdf,
        cdf: paretoCdf,
        sf: paretoSf,
        logpdf: paretoLogpdf,
        inv: paretoInv,
        mean: paretoMean,
        median: paretoMedian,
        mode: paretoMode,
        variance: paretoVariance,
    };

    function uniformPdf(x, a, b) {
        return x < a || x > b ? 0 : 1 / (b - a);
    }
    function uniformCdf(x, a, b) {
        if (x < a) {
            return 0;
        }
        if (x < b) {
            return (x - a) / (b - a);
        }
        return 1;
    }
    function uniformSf(x, a, b) {
        if (!(b > a) || Number.isNaN(x)) {
            return NaN;
        }
        if (x <= a) {
            return 1;
        }
        if (x >= b) {
            return 0;
        }
        return (b - x) / (b - a);
    }
    function uniformLogpdf(x, a, b) {
        if (!(b > a) || Number.isNaN(x)) {
            return NaN;
        }
        if (x < a || x > b) {
            return -Infinity;
        }
        return 0 - Math.log(b - a);
    }
    function uniformInv(p, a, b) {
        return a + p * (b - a);
    }
    function uniformMean(a, b) {
        return 0.5 * (a + b);
    }
    function uniformMedian(a, b) {
        return 0.5 * (a + b);
    }
    function uniformMode(a, b) {
        return 0.5 * (a + b);
    }
    function uniformSample(a, b, rng) {
        return a / 2 + b / 2 + (b / 2 - a / 2) * (2 * invokeRng(rng) - 1);
    }
    function uniformVariance(a, b) {
        return Math.pow(b - a, 2) / 12;
    }
    /** Pure-core continuous Uniform distribution namespace. */
    const uniform = {
        pdf: uniformPdf,
        cdf: uniformCdf,
        sf: uniformSf,
        logpdf: uniformLogpdf,
        inv: uniformInv,
        mean: uniformMean,
        median: uniformMedian,
        mode: uniformMode,
        sample: uniformSample,
        variance: uniformVariance,
    };
    function triangularPdf(x, a, b, c) {
        if (b <= a || c < a || c > b) {
            return NaN;
        }
        if (x < a || x > b) {
            return 0;
        }
        if (x < c) {
            return (2 * (x - a)) / ((b - a) * (c - a));
        }
        if (x === c) {
            return 2 / (b - a);
        }
        return (2 * (b - x)) / ((b - a) * (b - c));
    }
    function triangularCdf(x, a, b, c) {
        if (b <= a || c < a || c > b) {
            return NaN;
        }
        if (x <= a) {
            return 0;
        }
        if (x >= b) {
            return 1;
        }
        if (x <= c) {
            return Math.pow(x - a, 2) / ((b - a) * (c - a));
        }
        return 1 - Math.pow(b - x, 2) / ((b - a) * (b - c));
    }
    function triangularSf(x, a, b, c) {
        if (!(b > a && c >= a && c <= b) || Number.isNaN(x)) {
            return NaN;
        }
        if (x <= a) {
            return 1;
        }
        if (x >= b) {
            return 0;
        }
        if (x >= c) {
            return ((b - x) / (b - a)) * ((b - x) / (b - c));
        }
        return Math.min(1, (b - x) / (b - a) + ((x - a) / (b - a)) * ((c - x) / (c - a)));
    }
    function triangularLogpdf(x, a, b, c) {
        if (!(b > a && c >= a && c <= b) || Number.isNaN(x)) {
            return NaN;
        }
        if (x < a || x > b) {
            return -Infinity;
        }
        if (x === c) {
            return Math.log(2) - Math.log(b - a);
        }
        if (x < c) {
            return x === a ? -Infinity : Math.log(2) + Math.log(x - a) - Math.log(b - a) - Math.log(c - a);
        }
        return x === b ? -Infinity : Math.log(2) + Math.log(b - x) - Math.log(b - a) - Math.log(b - c);
    }
    function triangularInv(p, a, b, c) {
        if (b <= a || c < a || c > b) {
            return NaN;
        }
        const fc = (c - a) / (b - a);
        if (p <= fc) {
            return a + (b - a) * Math.sqrt(p * fc);
        }
        return a + (b - a) * (1 - Math.sqrt((1 - p) * (1 - fc)));
    }
    function triangularMean(a, b, c) {
        return (a + b + c) / 3;
    }
    function triangularMedian(a, b, c) {
        if (c <= (a + b) / 2) {
            return b - Math.sqrt((b - a) * (b - c)) / Math.SQRT2;
        }
        if (c > (a + b) / 2) {
            return a + Math.sqrt((b - a) * (c - a)) / Math.SQRT2;
        }
        return NaN;
    }
    function triangularMode(a, b, c) {
        return c;
    }
    function triangularSample(a, b, c, rng) {
        const u = invokeRng(rng);
        if (u < (c - a) / (b - a)) {
            return a + Math.sqrt(u * (b - a) * (c - a));
        }
        return b - Math.sqrt((1 - u) * (b - a) * (b - c));
    }
    function triangularVariance(a, b, c) {
        const ab = (a - b) / 6;
        const ac = (a - c) / 6;
        const bc = (b - c) / 6;
        return ab * ab + ac * ac + bc * bc;
    }
    /** Pure-core Triangular distribution namespace. */
    const triangular = {
        pdf: triangularPdf,
        cdf: triangularCdf,
        sf: triangularSf,
        logpdf: triangularLogpdf,
        inv: triangularInv,
        mean: triangularMean,
        median: triangularMedian,
        mode: triangularMode,
        sample: triangularSample,
        variance: triangularVariance,
    };
    function arcsinePdf(x, a, b) {
        if (b <= a) {
            return NaN;
        }
        if (x <= a || x >= b) {
            return 0;
        }
        return (2 / Math.PI) * Math.pow(Math.pow(b - a, 2) - Math.pow(2 * x - a - b, 2), -0.5);
    }
    function arcsineCdf(x, a, b) {
        if (x < a) {
            return 0;
        }
        if (x < b) {
            return (2 / Math.PI) * Math.asin(Math.sqrt((x - a) / (b - a)));
        }
        return 1;
    }
    function arcsineSf(x, a, b) {
        if (!(b > a) || Number.isNaN(x)) {
            return NaN;
        }
        if (x <= a) {
            return 1;
        }
        if (x >= b) {
            return 0;
        }
        const span = b - a;
        const root = Number.isFinite(span)
            ? Math.sqrt(b - x) / Math.sqrt(span)
            : Math.sqrt(b * 0.5 - x * 0.5) / Math.sqrt(b * 0.5 - a * 0.5);
        return (2 / Math.PI) * Math.asin(Math.min(1, root));
    }
    function arcsineLogpdf(x, a, b) {
        if (!(b > a) || Number.isNaN(x)) {
            return NaN;
        }
        if (x <= a || x >= b) {
            return -Infinity;
        }
        return -Math.log(Math.PI) - 0.5 * (Math.log(x - a) + Math.log(b - x));
    }
    function arcsineInv(p, a, b) {
        const s = Math.sin(0.5 * Math.PI * p);
        return a + s * s * (b - a);
    }
    function arcsineMean(a, b) {
        if (b <= a) {
            return NaN;
        }
        return (a + b) / 2;
    }
    function arcsineMedian(a, b) {
        if (b <= a) {
            return NaN;
        }
        return (a + b) / 2;
    }
    function arcsineMode() {
        return undefined;
    }
    function arcsineSample(a, b, rng) {
        return (a + b) / 2 + ((b - a) / 2) * Math.sin(2 * Math.PI * uniformSample(0, 1, rng));
    }
    function arcsineVariance(a, b) {
        if (b <= a) {
            return NaN;
        }
        return Math.pow(b - a, 2) / 8;
    }
    /** Pure-core Arcsine distribution namespace. */
    const arcsine = {
        pdf: arcsinePdf,
        cdf: arcsineCdf,
        sf: arcsineSf,
        logpdf: arcsineLogpdf,
        inv: arcsineInv,
        mean: arcsineMean,
        median: arcsineMedian,
        mode: arcsineMode,
        sample: arcsineSample,
        variance: arcsineVariance,
    };

    const XLEG = [
        0.9815606342467192, 0.9041172563704749, 0.7699026741943047, 0.5873179542866175,
        0.3678314989981802, 0.1252334085114689,
    ];
    const ALEG = [
        0.04717533638651183, 0.10693932599531843, 0.16007832854334622, 0.20316742672306592,
        0.2334925365383548, 0.24914704581340277,
    ];
    const XLEGQ = [
        0.9894009349916499, 0.9445750230732326, 0.8656312023878318, 0.755404408355003, 0.6178762444026438,
        0.45801677765722737, 0.2816035507792589, 0.09501250983763744,
    ];
    const ALEGQ = [
        0.027152459411754096, 0.062253523938647894, 0.09515851168249279, 0.12462897125553388,
        0.14959598881657674, 0.16915651939500254, 0.18260341504492358, 0.1894506104550685,
    ];
    function tukeyWprob(w, rr, cc) {
        const nleg = 12;
        const ihalf = 6;
        const c1 = -30;
        const c2 = -50;
        const c3 = 60;
        const bb = 8;
        const wlar = 3;
        const wincr1 = 2;
        const wincr2 = 3;
        const qsqz = w * 0.5;
        if (qsqz >= bb) {
            return 1;
        }
        let prW = 2 * normalCdf(qsqz, 0, 1) - 1;
        if (prW >= Math.exp(c2 / cc)) {
            prW = Math.pow(prW, cc);
        }
        else {
            prW = 0;
        }
        const wincr = w > wlar ? wincr1 : wincr2;
        let blb = qsqz;
        const binc = (bb - qsqz) / wincr;
        let bub = blb + binc;
        let einsum = 0;
        const cc1 = cc - 1;
        for (let wi = 1; wi <= wincr; wi += 1) {
            let elsum = 0;
            const a = 0.5 * (bub + blb);
            const b = 0.5 * (bub - blb);
            for (let jj = 1; jj <= nleg; jj += 1) {
                let j;
                let xx;
                if (ihalf < jj) {
                    j = nleg - jj + 1;
                    xx = XLEG[j - 1];
                }
                else {
                    j = jj;
                    xx = -XLEG[j - 1];
                }
                const c = b * xx;
                const ac = a + c;
                const qexpo = ac * ac;
                if (qexpo > c3) {
                    break;
                }
                const pplus = 2 * normalCdf(ac, 0, 1);
                const pminus = 2 * normalCdf(ac, w, 1);
                let rinsum = pplus * 0.5 - pminus * 0.5;
                if (rinsum >= Math.exp(c1 / cc1)) {
                    rinsum = ALEG[j - 1] * Math.exp(-(0.5 * qexpo)) * Math.pow(rinsum, cc1);
                    elsum += rinsum;
                }
            }
            elsum *= (2 * b * cc) / Math.sqrt(2 * Math.PI);
            einsum += elsum;
            blb = bub;
            bub += binc;
        }
        prW += einsum;
        if (prW <= Math.exp(c1 / rr)) {
            return 0;
        }
        prW = Math.pow(prW, rr);
        if (prW >= 1) {
            return 1;
        }
        return prW;
    }
    function tukeyQinv(p, c, v) {
        const p0 = 0.322232421088;
        const q0 = 0.099348462606;
        const p1 = -1;
        const q1 = 0.588581570495;
        const p2 = -0.342242088547;
        const q2 = 0.531103462366;
        const p3 = -0.204231210125;
        const q3 = 0.10353775285;
        const p4 = -453642210148e-16;
        const q4 = 0.0038560700634;
        const c1 = 0.8832;
        const c2 = 0.2368;
        const c4 = 1.208;
        const c5 = 1.4142;
        const vmax = 120;
        const ps = 0.5 - 0.5 * p;
        const yi = Math.sqrt(Math.log(1 / (ps * ps)));
        let t = yi +
            ((((yi * p4 + p3) * yi + p2) * yi + p1) * yi + p0) /
                ((((yi * q4 + q3) * yi + q2) * yi + q1) * yi + q0);
        if (v < vmax) {
            t += (t * t * t + t) / v / 4;
        }
        let q = c1 - c2 * t;
        if (v < vmax) {
            q += -1.214 / v + (c4 * t) / v;
        }
        return t * (q * Math.log(c - 1) + c5);
    }
    function tukeySubintervalIntegral(ctx, twa1) {
        const nlegq = 16;
        const ihalfq = 8;
        const eps1 = -30;
        let otsum = 0;
        for (let jj = 1; jj <= nlegq; jj += 1) {
            let j;
            let t1;
            if (ihalfq < jj) {
                j = jj - ihalfq - 1;
                t1 =
                    ctx.f2lf +
                        ctx.f21 * Math.log(twa1 + XLEGQ[j] * ctx.ulen) -
                        (XLEGQ[j] * ctx.ulen + twa1) * ctx.ff4;
            }
            else {
                j = jj - 1;
                t1 =
                    ctx.f2lf +
                        ctx.f21 * Math.log(twa1 - XLEGQ[j] * ctx.ulen) +
                        (XLEGQ[j] * ctx.ulen - twa1) * ctx.ff4;
            }
            if (t1 >= eps1) {
                const qsqz = ihalfq < jj
                    ? ctx.q * Math.sqrt((XLEGQ[j] * ctx.ulen + twa1) * 0.5)
                    : ctx.q * Math.sqrt((-(XLEGQ[j] * ctx.ulen) + twa1) * 0.5);
                const wprb = tukeyWprob(qsqz, ctx.rr, ctx.cc);
                const rotsum = wprb * ALEGQ[j] * Math.exp(t1);
                otsum += rotsum;
            }
        }
        return otsum;
    }
    /**
     * Evaluates the Tukey studentized range cumulative distribution function `P(Q <= q)`
     * using the R `ptukey` algorithm. Exported directly for downstream pure-core callers (`hypothesis`).
     */
    function tukeyCdf(q, nmeans, df) {
        const rr = 1;
        const cc = nmeans;
        const eps2 = 1e-14;
        const dhaf = 100;
        const dquar = 800;
        const deigh = 5000;
        const dlarg = 25000;
        const ulen1 = 1;
        const ulen2 = 0.5;
        const ulen3 = 0.25;
        const ulen4 = 0.125;
        if (q <= 0) {
            return 0;
        }
        if (df < 2 || cc < 2) {
            return NaN;
        }
        if (!Number.isFinite(q)) {
            return 1;
        }
        if (df > dlarg) {
            return tukeyWprob(q, rr, cc);
        }
        const f2 = df * 0.5;
        let f2lf = f2 * Math.log(df) - df * Math.log(2) - gammaln(f2);
        const f21 = f2 - 1;
        const ff4 = df * 0.25;
        let ulen;
        if (df <= dhaf) {
            ulen = ulen1;
        }
        else if (df <= dquar) {
            ulen = ulen2;
        }
        else if (df <= deigh) {
            ulen = ulen3;
        }
        else {
            ulen = ulen4;
        }
        f2lf += Math.log(ulen);
        const ctx = { q, rr, cc, ulen, f2lf, f21, ff4 };
        let ans = 0;
        let otsum = 0;
        for (let i = 1; i <= 50; i += 1) {
            const twa1 = (2 * i - 1) * ulen;
            otsum = tukeySubintervalIntegral(ctx, twa1);
            if (i * ulen >= 1 && otsum <= eps2) {
                break;
            }
            ans += otsum;
        }
        if (otsum > eps2) {
            throw new Error('tukey.cdf failed to converge');
        }
        if (ans > 1) {
            ans = 1;
        }
        return ans;
    }
    /**
     * Evaluates the Tukey studentized range quantile function `Q_p`
     * using the R `qtukey` secant iteration over `tukeyCdf`.
     */
    function tukeyInv(p, nmeans, df) {
        const cc = nmeans;
        const eps = 0.0001;
        const maxiter = 50;
        if (df < 2 || cc < 2) {
            return NaN;
        }
        if (p < 0 || p > 1) {
            return NaN;
        }
        if (p === 0) {
            return 0;
        }
        if (p === 1) {
            return Infinity;
        }
        let x0 = tukeyQinv(p, cc, df);
        let valx0 = tukeyCdf(x0, nmeans, df) - p;
        let x1 = valx0 > 0 ? Math.max(0, x0 - 1) : x0 + 1;
        let valx1 = tukeyCdf(x1, nmeans, df) - p;
        for (let iter = 1; iter < maxiter; iter += 1) {
            let ans = x1 - (valx1 * (x1 - x0)) / (valx1 - valx0);
            valx0 = valx1;
            x0 = x1;
            if (ans < 0) {
                ans = 0;
                valx1 = -p;
            }
            else {
                valx1 = tukeyCdf(ans, nmeans, df) - p;
            }
            x1 = ans;
            const xabs = Math.abs(x1 - x0);
            if (xabs < eps) {
                return ans;
            }
        }
        throw new Error('tukey.inv failed to converge');
    }
    function tukeySf(q, nmeans, df) {
        return 1 - tukeyCdf(q, nmeans, df);
    }
    /** Pure-core Tukey studentized range distribution namespace. */
    const tukey = {
        cdf: tukeyCdf,
        sf: tukeySf,
        inv: tukeyInv,
    };

    const HALF_LN_2PI = 0.5 * Math.log(2 * Math.PI);
    const SQRT_2PI = Math.sqrt(2 * Math.PI);
    const STIRLERR_C0 = 1 / 12;
    const STIRLERR_C1 = -1 / 360;
    const STIRLERR_C2 = 1 / 1260;
    const STIRLERR_C3 = -1 / 1680;
    const STIRLERR_C4 = 1 / 1188;
    const TEMME_C0 = [
        -1 / 3,
        1 / 12,
        -2 / 135,
        1 / 864,
        1 / 2835,
        -139 / 777600,
        3.919263178522438e-5,
        -2185448510679992e-21,
        -1885721917556791e-21,
        7.275957614183426e-7,
    ];
    const TEMME_C1 = [
        -1 / 540,
        -1 / 288,
        1 / 378,
        -77 / 77760,
        1 / 4860,
        -1 / 2488320,
        -18098550334489977e-21,
        7.64916091608111e-6,
    ];
    const TEMME_C2 = [
        25 / 6048,
        -139 / 51840,
        1 / 1296,
        1 / 497664,
        -6199 / 57736800,
        5531 / 104509440,
    ];
    const TEMME_C3 = [
        101 / 155520,
        571 / 2488320,
        -54179 / 115473600,
        41969 / 156764160,
    ];
    function poissonPdf(k, l) {
        if (l < 0 || k % 1 !== 0 || k < 0) {
            return 0;
        }
        const expNegL = Math.exp(-l);
        if (k === 0) {
            return expNegL;
        }
        if (l === 0) {
            return 0;
        }
        const power = Math.pow(l, k);
        const fact = factorial(k);
        if (Number.isFinite(power) && Number.isFinite(fact) && power > 1e-300 && expNegL > 1e-300) {
            return (power * expNegL) / fact;
        }
        return Math.exp(k * Math.log(l) - l - loggam(k + 1));
    }
    function poissonCdf(x, l) {
        if (x < 0) {
            return 0;
        }
        const terms = [];
        for (let k = 0; k <= x; k += 1) {
            terms.push(poissonPdf(k, l));
        }
        return sum(terms);
    }
    function poissonMean(l) {
        return l;
    }
    function poissonVariance(l) {
        return l;
    }
    function poissonSampleSmall(l, rng) {
        const limit = Math.exp(-l);
        let p = 1;
        let k = 0;
        do {
            k += 1;
            p *= invokeRng(rng);
        } while (p > limit);
        return k - 1;
    }
    function poissonSampleLarge(l, rng) {
        const lam = l;
        const slam = Math.sqrt(lam);
        const loglam = Math.log(lam);
        const b = 0.931 + 2.53 * slam;
        const a = -0.059 + 0.02483 * b;
        const invalpha = 1.1239 + 1.1328 / (b - 3.4);
        const vr = 0.9277 - 3.6224 / (b - 2);
        while (true) {
            const u = invokeRng(rng) - 0.5;
            const v = invokeRng(rng);
            const us = 0.5 - Math.abs(u);
            const k = Math.floor(((2 * a) / us + b) * u + lam + 0.43);
            if (us >= 0.07 && v <= vr) {
                return k;
            }
            if (k < 0 || (us < 0.013 && v > us)) {
                continue;
            }
            if (Math.log(v) + Math.log(invalpha) - Math.log(a / (us * us) + b) <=
                -lam + k * loglam - loggam(k + 1)) {
                return k;
            }
        }
    }
    function poissonSample(l, rng) {
        return l < 10 ? poissonSampleSmall(l, rng) : poissonSampleLarge(l, rng);
    }
    function poissonStirlerr(z) {
        const inv = 1 / z;
        const inv2 = inv * inv;
        return (inv *
            (STIRLERR_C0 +
                inv2 * (STIRLERR_C1 + inv2 * (STIRLERR_C2 + inv2 * (STIRLERR_C3 + inv2 * STIRLERR_C4)))));
    }
    function poissonBd0(u, mu) {
        const diff = u - mu;
        const halfSum = 0.5 * u + 0.5 * mu;
        if (Math.abs(diff) < 0.2 * halfSum) {
            const v = (0.5 * diff) / halfSum;
            let s = diff * v;
            let ej = 2 * u * v;
            const v2 = v * v;
            for (let j = 1; j <= 100; j += 1) {
                ej *= v2;
                const s1 = s + ej / (2 * j + 1);
                if (s1 === s) {
                    return s1;
                }
                s = s1;
            }
            return s;
        }
        const ratio = u / mu;
        const logRatio = Number.isFinite(ratio) && ratio > 0 ? Math.log(ratio) : Math.log(u) - Math.log(mu);
        return u * logRatio - diff;
    }
    function evalPoly(coeffs, x) {
        let acc = coeffs[coeffs.length - 1];
        for (let i = coeffs.length - 2; i >= 0; i -= 1) {
            acc = acc * x + coeffs[i];
        }
        return acc;
    }
    function lowRegGammaTemme(a, x) {
        const d = poissonBd0(a, x);
        const eta = (x < a ? -1 : 1) * Math.sqrt((2 * d) / a);
        const z = -eta * Math.sqrt(a * 0.5);
        const invA = 1 / a;
        const series = evalPoly(TEMME_C0, eta) +
            invA *
                (evalPoly(TEMME_C1, eta) + invA * (evalPoly(TEMME_C2, eta) + invA * evalPoly(TEMME_C3, eta)));
        const ra = (Math.exp(-d) / (SQRT_2PI * Math.sqrt(a))) * series;
        return Math.max(0, Math.min(1, 0.5 * erfc(z) - ra));
    }
    function lowRegGammaLargeStable(a, x) {
        const ratio = x / a;
        if (ratio >= 0.75 && ratio <= 1.25) {
            return lowRegGammaTemme(a, x);
        }
        const logPref = 0.5 * Math.log(a / (2 * Math.PI)) - poissonStirlerr(a) - poissonBd0(a, x);
        if (x < a) {
            let ap = a;
            let total = 1 / a;
            let del = total;
            for (let i = 1; i <= 500; i += 1) {
                ap += 1;
                del *= x / ap;
                total += del;
                if (Math.abs(del) <= Math.abs(total) * 1e-16) {
                    break;
                }
            }
            return Math.max(0, Math.min(1, Math.exp(logPref + Math.log(total))));
        }
        const fpmin = 1e-300;
        let b = x + 1 - a;
        let c = 1 / fpmin;
        let d = 1 / (Math.abs(b) >= fpmin ? b : fpmin);
        let h = d;
        for (let i = 1; i <= 500; i += 1) {
            const an = -i * (i - a);
            b += 2;
            d = an * d + b;
            if (Math.abs(d) < fpmin) {
                d = fpmin;
            }
            c = b + an / c;
            if (Math.abs(c) < fpmin) {
                c = fpmin;
            }
            d = 1 / d;
            const del = d * c;
            h *= del;
            if (Math.abs(del - 1) <= 1e-15) {
                break;
            }
        }
        return Math.max(0, Math.min(1, 1 - Math.exp(logPref + Math.log(h))));
    }
    function poissonSf(x, l) {
        if (l < 0 || Number.isNaN(x) || Number.isNaN(l)) {
            return NaN;
        }
        if (x < 0) {
            return 1;
        }
        if (x === Infinity) {
            return 0;
        }
        if (l === 0) {
            return 0;
        }
        if (l === Infinity) {
            return 1;
        }
        const floored = Math.floor(x);
        if (floored === 0) {
            return -Math.expm1(-l);
        }
        const a = floored + 1;
        return a >= 500 ? lowRegGammaLargeStable(a, l) : lowRegGamma(a, l);
    }
    function poissonLogpdf(k, l) {
        if (l < 0 || Number.isNaN(k) || Number.isNaN(l)) {
            return NaN;
        }
        if (!Number.isInteger(k) || k < 0) {
            return -Infinity;
        }
        if (l === 0) {
            return k === 0 ? 0 : -Infinity;
        }
        if (l === Infinity) {
            return -Infinity;
        }
        if (k === 0) {
            return -l;
        }
        if (k < 15) {
            return k * Math.log(l) - l - loggam(k + 1);
        }
        return -HALF_LN_2PI - 0.5 * Math.log(k) - poissonStirlerr(k) - poissonBd0(k, l);
    }
    /**
     * Pure Poisson discrete distribution
     * (`pdf`, `cdf`, `sf`, `logpdf`, `mean`, `variance`, `sampleSmall`, `sampleLarge`, `sample`).
     */
    const poisson = {
        pdf: poissonPdf,
        cdf: poissonCdf,
        sf: poissonSf,
        logpdf: poissonLogpdf,
        mean: poissonMean,
        variance: poissonVariance,
        sampleSmall: poissonSampleSmall,
        sampleLarge: poissonSampleLarge,
        sample: poissonSample,
    };

    function callPoint(statics, method, x, params) {
        const fn = statics[method];
        if (typeof fn !== 'function') {
            throw new TypeError(`Distribution static method '${method}' is not a function`);
        }
        return fn.call(statics, x, params.a, params.b, params.c);
    }
    function invokePointMethod(jStat, statics, method, self, x) {
        const isM08Point = method === 'logpdf' || method === 'sf';
        if (isM08Point && typeof statics[method] !== 'function') {
            throw new TypeError(`Distribution static method '${method}' is not a function`);
        }
        const params = { a: self._a, b: self._b, c: self._c };
        let target = x;
        if (!target && (isM08Point ? typeof target !== 'number' : target !== 0)) {
            target = self.data;
        }
        if (typeof target !== 'number') {
            return jStat.fn.map.call(target, (v) => callPoint(statics, method, v, params));
        }
        return callPoint(statics, method, target, params);
    }
    function callSample(statics, params) {
        if (typeof statics.sample !== 'function') {
            throw new TypeError("Distribution static method 'sample' is not a function");
        }
        return statics.sample(params.a, params.b, params.c);
    }
    function invokeSampleMethod(statics, self, arr) {
        const params = { a: self._a, b: self._b, c: self._c };
        if (arr) {
            alter(arr, () => callSample(statics, params));
            return arr;
        }
        return callSample(statics, params);
    }
    function invokeMomentMethod(statics, method, self) {
        const fn = statics[method];
        if (typeof fn !== 'function') {
            throw new TypeError(`Distribution static method '${method}' is not a function`);
        }
        return fn.call(statics, self._a, self._b, self._c);
    }
    /**
     * Wraps a 1-parameter pure-core distribution sampler with dynamic call-time RNG lookup (`AC-06`).
     */
    function bindSampler1(jStat, sampler) {
        return function sample(a) {
            return sampler(a, getActiveRandomFn(jStat));
        };
    }
    /**
     * Wraps a 2-parameter pure-core distribution sampler with dynamic call-time RNG lookup (`AC-06`).
     */
    function bindSampler2(jStat, sampler) {
        return function sample(a, b) {
            return sampler(a, b, getActiveRandomFn(jStat));
        };
    }
    /**
     * Wraps a 3-parameter pure-core distribution sampler with dynamic call-time RNG lookup (`AC-06`).
     */
    function bindSampler3(jStat, sampler) {
        return function sample(a, b, c) {
            return sampler(a, b, c, getActiveRandomFn(jStat));
        };
    }
    /**
     * Builds an isolated callable & constructable distribution constructor, its exact 10 prototype
     * methods, and its `jStat.fn` data-binding factory with compile-time static surface checking.
     */
    function createDistribution(jStat, statics) {
        function DistributionCtor(a, b, c) {
            if (!(this instanceof DistributionCtor)) {
                return new rawCtor(a, b, c);
            }
            this._a = a;
            this._b = b;
            this._c = c;
            return this;
        }
        const rawCtor = DistributionCtor;
        const ctorStatics = DistributionCtor;
        Object.assign(DistributionCtor, statics);
        const proto = rawCtor.prototype;
        proto.pdf = function pdf(x) {
            return invokePointMethod(jStat, ctorStatics, 'pdf', this, x);
        };
        proto.logpdf = function logpdf(x) {
            return invokePointMethod(jStat, ctorStatics, 'logpdf', this, x);
        };
        proto.cdf = function cdf(x) {
            return invokePointMethod(jStat, ctorStatics, 'cdf', this, x);
        };
        proto.sf = function sf(x) {
            return invokePointMethod(jStat, ctorStatics, 'sf', this, x);
        };
        proto.inv = function inv(x) {
            return invokePointMethod(jStat, ctorStatics, 'inv', this, x);
        };
        proto.sample = function sample(arr) {
            return invokeSampleMethod(ctorStatics, this, arr);
        };
        proto.mean = function mean() {
            return invokeMomentMethod(ctorStatics, 'mean', this);
        };
        proto.median = function median() {
            return invokeMomentMethod(ctorStatics, 'median', this);
        };
        proto.mode = function mode() {
            return invokeMomentMethod(ctorStatics, 'mode', this);
        };
        proto.variance = function variance() {
            return invokeMomentMethod(ctorStatics, 'variance', this);
        };
        function boundFactory(a, b, c) {
            const instance = rawCtor(a, b, c);
            instance.data = this;
            return instance;
        }
        return {
            ctor: DistributionCtor,
            boundFactory: boundFactory,
        };
    }

    function attachBeta(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: beta.pdf,
            cdf: beta.cdf,
            sf: beta.sf,
            logpdf: beta.logpdf,
            inv: beta.inv,
            mean: beta.mean,
            median: beta.median,
            mode: beta.mode,
            sample: bindSampler2(jStat, beta.sample),
            variance: beta.variance,
        });
        jStat.beta = ctor;
        jStat.fn.beta = boundFactory;
    }
    function attachKumaraswamy(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: kumaraswamy.pdf,
            cdf: kumaraswamy.cdf,
            sf: kumaraswamy.sf,
            logpdf: kumaraswamy.logpdf,
            inv: kumaraswamy.inv,
            mean: kumaraswamy.mean,
            median: kumaraswamy.median,
            mode: kumaraswamy.mode,
            variance: kumaraswamy.variance,
        });
        jStat.kumaraswamy = ctor;
        jStat.fn.kumaraswamy = boundFactory;
    }
    function attachPareto(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: pareto.pdf,
            cdf: pareto.cdf,
            sf: pareto.sf,
            logpdf: pareto.logpdf,
            inv: pareto.inv,
            mean: pareto.mean,
            median: pareto.median,
            mode: pareto.mode,
            variance: pareto.variance,
        });
        jStat.pareto = ctor;
        jStat.fn.pareto = boundFactory;
    }
    function attachUniform(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: uniform.pdf,
            cdf: uniform.cdf,
            sf: uniform.sf,
            logpdf: uniform.logpdf,
            inv: uniform.inv,
            mean: uniform.mean,
            median: uniform.median,
            mode: uniform.mode,
            sample: bindSampler2(jStat, uniform.sample),
            variance: uniform.variance,
        });
        jStat.uniform = ctor;
        jStat.fn.uniform = boundFactory;
    }
    function attachTriangular(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: triangular.pdf,
            cdf: triangular.cdf,
            sf: triangular.sf,
            logpdf: triangular.logpdf,
            inv: triangular.inv,
            mean: triangular.mean,
            median: triangular.median,
            mode: triangular.mode,
            sample: bindSampler3(jStat, triangular.sample),
            variance: triangular.variance,
        });
        jStat.triangular = ctor;
        jStat.fn.triangular = boundFactory;
    }
    function attachArcsine(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: arcsine.pdf,
            cdf: arcsine.cdf,
            sf: arcsine.sf,
            logpdf: arcsine.logpdf,
            inv: arcsine.inv,
            mean: arcsine.mean,
            median: arcsine.median,
            mode: arcsine.mode,
            sample: bindSampler2(jStat, arcsine.sample),
            variance: arcsine.variance,
        });
        jStat.arcsine = ctor;
        jStat.fn.arcsine = boundFactory;
    }
    function attachTukey(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            cdf: tukey.cdf,
            sf: tukey.sf,
            inv: tukey.inv,
        });
        jStat.tukey = ctor;
        jStat.fn.tukey = boundFactory;
    }
    /**
     * Attaches the 7 continuous bounded & studentized-range distributions
     * (`beta`, `kumaraswamy`, `pareto`, `uniform`, `triangular`, `arcsine`, `tukey`)
     * onto `jStat` and `jStat.fn`.
     */
    function attachContinuousBoundedDistributions(jStat) {
        attachBeta(jStat);
        attachKumaraswamy(jStat);
        attachPareto(jStat);
        attachUniform(jStat);
        attachTriangular(jStat);
        attachArcsine(jStat);
        attachTukey(jStat);
    }

    function attachGamma(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: gamma.pdf,
            cdf: gamma.cdf,
            sf: gamma.sf,
            logpdf: gamma.logpdf,
            inv: gamma.inv,
            mean: gamma.mean,
            mode: gamma.mode,
            sample: bindSampler2(jStat, gamma.sample),
            variance: gamma.variance,
        });
        jStat.gamma = ctor;
        jStat.fn.gamma = boundFactory;
    }
    function attachInvgamma(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: invgamma.pdf,
            cdf: invgamma.cdf,
            sf: invgamma.sf,
            logpdf: invgamma.logpdf,
            inv: invgamma.inv,
            mean: invgamma.mean,
            mode: invgamma.mode,
            sample: bindSampler2(jStat, invgamma.sample),
            variance: invgamma.variance,
        });
        jStat.invgamma = ctor;
        jStat.fn.invgamma = boundFactory;
    }
    function attachChisquare(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: chisquare.pdf,
            cdf: chisquare.cdf,
            sf: chisquare.sf,
            logpdf: chisquare.logpdf,
            inv: chisquare.inv,
            mean: chisquare.mean,
            median: chisquare.median,
            mode: chisquare.mode,
            sample: bindSampler1(jStat, chisquare.sample),
            variance: chisquare.variance,
        });
        jStat.chisquare = ctor;
        jStat.fn.chisquare = boundFactory;
    }
    function attachExponential(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: exponential.pdf,
            cdf: exponential.cdf,
            sf: exponential.sf,
            logpdf: exponential.logpdf,
            inv: exponential.inv,
            mean: exponential.mean,
            median: exponential.median,
            mode: exponential.mode,
            sample: bindSampler1(jStat, exponential.sample),
            variance: exponential.variance,
        });
        jStat.exponential = ctor;
        jStat.fn.exponential = boundFactory;
    }
    function attachWeibull(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: weibull.pdf,
            cdf: weibull.cdf,
            sf: weibull.sf,
            logpdf: weibull.logpdf,
            inv: weibull.inv,
            mean: weibull.mean,
            median: weibull.median,
            mode: weibull.mode,
            sample: bindSampler2(jStat, weibull.sample),
            variance: weibull.variance,
        });
        jStat.weibull = ctor;
        jStat.fn.weibull = boundFactory;
    }
    function attachCentralF(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: centralF.pdf,
            cdf: centralF.cdf,
            sf: centralF.sf,
            logpdf: centralF.logpdf,
            inv: centralF.inv,
            mean: centralF.mean,
            mode: centralF.mode,
            sample: bindSampler2(jStat, centralF.sample),
            variance: centralF.variance,
        });
        jStat.centralF = ctor;
        jStat.fn.centralF = boundFactory;
    }
    function attachNoncentralF(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: noncentralF.pdf,
            cdf: noncentralF.cdf,
            sf: noncentralF.sf,
            logpdf: noncentralF.logpdf,
            inv: noncentralF.inv,
            mean: noncentralF.mean,
            sample: bindSampler3(jStat, noncentralF.sample),
            variance: noncentralF.variance,
        });
        jStat.noncentralF = ctor;
        jStat.fn.noncentralF = boundFactory;
    }
    /**
     * Attaches the 7 continuous gamma-family distributions
     * (`gamma`, `invgamma`, `chisquare`, `exponential`, `weibull`, `centralF`, `noncentralF`)
     * onto `jStat` and `jStat.fn`.
     */
    function attachContinuousGammaDistributions(jStat) {
        attachGamma(jStat);
        attachInvgamma(jStat);
        attachChisquare(jStat);
        attachExponential(jStat);
        attachWeibull(jStat);
        attachCentralF(jStat);
        attachNoncentralF(jStat);
    }

    function attachNormal(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: normal.pdf,
            cdf: normal.cdf,
            sf: normal.sf,
            logpdf: normal.logpdf,
            inv: normal.inv,
            mean: normal.mean,
            median: normal.median,
            mode: normal.mode,
            sample: bindSampler2(jStat, normal.sample),
            variance: normal.variance,
        });
        jStat.normal = ctor;
        jStat.fn.normal = boundFactory;
    }
    function attachLognormal(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: lognormal.pdf,
            cdf: lognormal.cdf,
            sf: lognormal.sf,
            logpdf: lognormal.logpdf,
            inv: lognormal.inv,
            mean: lognormal.mean,
            median: lognormal.median,
            mode: lognormal.mode,
            sample: bindSampler2(jStat, lognormal.sample),
            variance: lognormal.variance,
        });
        jStat.lognormal = ctor;
        jStat.fn.lognormal = boundFactory;
    }
    function attachCauchy(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: cauchy.pdf,
            cdf: cauchy.cdf,
            sf: cauchy.sf,
            logpdf: cauchy.logpdf,
            inv: cauchy.inv,
            median: cauchy.median,
            mode: cauchy.mode,
            sample: bindSampler2(jStat, cauchy.sample),
        });
        jStat.cauchy = ctor;
        jStat.fn.cauchy = boundFactory;
    }
    function attachLaplace(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: laplace.pdf,
            cdf: laplace.cdf,
            sf: laplace.sf,
            logpdf: laplace.logpdf,
            inv: laplace.inv,
            mean: laplace.mean,
            median: laplace.median,
            mode: laplace.mode,
            sample: bindSampler2(jStat, laplace.sample),
            variance: laplace.variance,
        });
        jStat.laplace = ctor;
        jStat.fn.laplace = boundFactory;
    }
    function attachStudentt(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: studentt.pdf,
            cdf: studentt.cdf,
            sf: studentt.sf,
            logpdf: studentt.logpdf,
            inv: studentt.inv,
            mean: studentt.mean,
            median: studentt.median,
            mode: studentt.mode,
            sample: bindSampler1(jStat, studentt.sample),
            variance: studentt.variance,
        });
        jStat.studentt = ctor;
        jStat.fn.studentt = boundFactory;
    }
    function attachNoncentralt(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: noncentralt.pdf,
            cdf: noncentralt.cdf,
            sf: noncentralt.sf,
            logpdf: noncentralt.logpdf,
            inv: noncentralt.inv,
        });
        jStat.noncentralt = ctor;
        jStat.fn.noncentralt = boundFactory;
    }
    function attachSkewnormal(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: skewnormal.pdf,
            cdf: skewnormal.cdf,
            sf: skewnormal.sf,
            logpdf: skewnormal.logpdf,
            inv: skewnormal.inv,
            mean: skewnormal.mean,
            median: skewnormal.median,
            mode: skewnormal.mode,
            sample: bindSampler3(jStat, skewnormal.sample),
            variance: skewnormal.variance,
        });
        jStat.skewnormal = ctor;
        jStat.fn.skewnormal = boundFactory;
    }
    /**
     * Attaches the 7 continuous location-scale family distributions
     * (`normal`, `lognormal`, `cauchy`, `laplace`, `studentt`, `noncentralt`, `skewnormal`)
     * onto `jStat` and `jStat.fn`.
     */
    function attachContinuousLocationDistributions(jStat) {
        attachNormal(jStat);
        attachLognormal(jStat);
        attachCauchy(jStat);
        attachLaplace(jStat);
        attachStudentt(jStat);
        attachNoncentralt(jStat);
        attachSkewnormal(jStat);
    }

    function attachBinomial(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: binomial.pdf,
            cdf: binomial.cdf,
            sf: binomial.sf,
            logpdf: binomial.logpdf,
            inv: binomial.inv,
        });
        jStat.binomial = ctor;
        jStat.fn.binomial = boundFactory;
    }
    function attachNegbin(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: negbin.pdf,
            cdf: negbin.cdf,
            sf: negbin.sf,
            logpdf: negbin.logpdf,
        });
        jStat.negbin = ctor;
        jStat.fn.negbin = boundFactory;
    }
    function attachHypgeom(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: hypgeom.pdf,
            cdf: hypgeom.cdf,
            sf: hypgeom.sf,
            logpdf: hypgeom.logpdf,
        });
        jStat.hypgeom = ctor;
        jStat.fn.hypgeom = boundFactory;
    }
    function attachPoisson(jStat) {
        const { ctor, boundFactory } = createDistribution(jStat, {
            pdf: poisson.pdf,
            cdf: poisson.cdf,
            sf: poisson.sf,
            logpdf: poisson.logpdf,
            mean: poisson.mean,
            sample: bindSampler1(jStat, poisson.sample),
            sampleLarge: bindSampler1(jStat, poisson.sampleLarge),
            sampleSmall: bindSampler1(jStat, poisson.sampleSmall),
            variance: poisson.variance,
        });
        jStat.poisson = ctor;
        jStat.fn.poisson = boundFactory;
    }
    /**
     * Attaches the 4 discrete distributions (`binomial`, `negbin`, `hypgeom`, `poisson`)
     * onto `jStat` and `jStat.fn`.
     */
    function attachDiscreteDistributions(jStat) {
        attachBinomial(jStat);
        attachNegbin(jStat);
        attachHypgeom(jStat);
        attachPoisson(jStat);
    }

    /**
     * Attaches all 23 distribution constructors, exact 145 static methods (with dynamic `_random_fn`
     * binding across all 18 samplers), exact 8 prototype methods per distribution, and `jStat.fn`
     * data-binding factories onto `jStat` (`REQ-014`, `REQ-038`, `ADR-001`, `ADR-006`, `ADR-009`, `ADR-011`).
     */
    function attachDistributions(jStat) {
        attachContinuousLocationDistributions(jStat);
        attachContinuousGammaDistributions(jStat);
        attachContinuousBoundedDistributions(jStat);
        attachDiscreteDistributions(jStat);
    }

    /**
     * Returns an independent deep copy of a 2D numeric matrix without mutating the input.
     */
    function copyMatrix(mat) {
        const result = [];
        for (let r = 0; r < mat.length; r += 1) {
            const sourceRow = mat[r];
            const rowCopy = [];
            for (let c = 0; c < sourceRow.length; c += 1) {
                rowCopy.push(sourceRow[c]);
            }
            result.push(rowCopy);
        }
        return result;
    }
    /**
     * Updates a single numeric vector entry in place via `splice` to avoid computed-key writes.
     */
    function setCell$1(row, index, value) {
        if (Number.isInteger(index) && index >= 0 && index < row.length) {
            row.splice(index, 1, value);
        }
    }
    /**
     * Swaps two rows of a mutable matrix in place via `splice` when their indices differ.
     */
    function swapRows(mat, rowA, rowB) {
        if (rowA === rowB) {
            return;
        }
        const first = mat[rowA];
        const second = mat[rowB];
        mat.splice(rowA, 1, second);
        mat.splice(rowB, 1, first);
    }
    /**
     * Normalizes IEEE-754 negative zero (`-0`) to `+0` while preserving all other numbers and `NaN`.
     */
    function normalizeZero$1(value) {
        return value === 0 ? 0 : value;
    }
    /**
     * Returns `true` when `b` is a non-empty 2D column matrix (`number[][]`) rather than a 1D vector.
     */
    function isColumnMatrix(b) {
        return b.length > 0 && isArray(b[0]);
    }
    /**
     * Extracts a fresh 1D numeric vector from either a 1D vector or an `n x 1` column matrix.
     */
    function extractColumnVector(b) {
        const vec = [];
        if (isColumnMatrix(b)) {
            for (let i = 0; i < b.length; i += 1) {
                vec.push(b[i][0]);
            }
            return vec;
        }
        for (let i = 0; i < b.length; i += 1) {
            vec.push(b[i]);
        }
        return vec;
    }
    /**
     * Converts a 1D numeric vector `[x0, x1, ...]` into an `n x 1` column matrix `[[x0], [x1], ...]`.
     */
    function toColumnMatrix(vec) {
        const colMat = [];
        for (let i = 0; i < vec.length; i += 1) {
            colMat.push([vec[i]]);
        }
        return colMat;
    }
    /**
     * Selects the partial-pivoting row index in `[startRow, rowLimit)` maximizing `|mat[r][col]|`,
     * propagating `NaN` immediately so zero-diagonal rows cannot mask `NaN` entries below them.
     */
    function findPivotRow(mat, col, startRow, rowLimit) {
        let bestRow = startRow;
        let bestAbs = Math.abs(mat[startRow][col]);
        if (Number.isNaN(bestAbs)) {
            return bestRow;
        }
        for (let r = startRow + 1; r < rowLimit; r += 1) {
            const candAbs = Math.abs(mat[r][col]);
            if (Number.isNaN(candAbs)) {
                return r;
            }
            if (candAbs > bestAbs) {
                bestAbs = candAbs;
                bestRow = r;
            }
        }
        return bestRow;
    }

    /**
     * Horizontally concatenates matrices `a` and `b` (`[a | b]`) without mutating either input.
     */
    function aug(a, b) {
        const rowCount = a.length;
        if (rowCount === 0) {
            return [];
        }
        const result = [];
        for (let i = 0; i < rowCount; i += 1) {
            const rowA = a[i];
            const rowB = b[i];
            const combined = [];
            for (let j = 0; j < rowA.length; j += 1) {
                combined.push(rowA[j]);
            }
            for (let j = 0; j < rowB.length; j += 1) {
                combined.push(rowB[j]);
            }
            result.push(combined);
        }
        return result;
    }
    /**
     * Performs Gauss-Jordan elimination with `Math.abs` partial pivoting on the augmented matrix
     * `[a | b]`, reducing it to `[I | X]` without mutating either input.
     */
    function gauss_jordan(a, b) {
        if (a.length === 0) {
            return [];
        }
        const m = aug(a, b);
        const h = m.length;
        const w = m[0].length;
        for (let y = 0; y < h; y += 1) {
            const maxRow = findPivotRow(m, y, y, h);
            swapRows(m, y, maxRow);
            const pivotRow = m[y];
            const pivotVal = pivotRow[y];
            for (let y2 = y + 1; y2 < h; y2 += 1) {
                const rowY2 = m[y2];
                const factor = rowY2[y] / pivotVal;
                if (Number.isFinite(factor)) {
                    setCell$1(rowY2, y, 0);
                    for (let col = y + 1; col < w; col += 1) {
                        setCell$1(rowY2, col, rowY2[col] - pivotRow[col] * factor);
                    }
                }
                else {
                    for (let col = y; col < w; col += 1) {
                        setCell$1(rowY2, col, rowY2[col] - pivotRow[col] * factor);
                    }
                }
            }
        }
        for (let y = h - 1; y >= 0; y -= 1) {
            const rowY = m[y];
            const pivot = rowY[y];
            for (let y2 = 0; y2 < y; y2 += 1) {
                const rowY2 = m[y2];
                const lead = rowY2[y];
                const ratio = lead / pivot;
                if (Number.isFinite(ratio)) {
                    setCell$1(rowY2, y, 0);
                    for (let col = w - 1; col > y; col -= 1) {
                        setCell$1(rowY2, col, rowY2[col] - (rowY[col] * lead) / pivot);
                    }
                }
                else {
                    for (let col = w - 1; col >= y; col -= 1) {
                        setCell$1(rowY2, col, rowY2[col] - (rowY[col] * lead) / pivot);
                    }
                }
            }
            setCell$1(rowY, y, normalizeZero$1(rowY[y] / pivot));
            for (let col = h; col < w; col += 1) {
                setCell$1(rowY, col, normalizeZero$1(rowY[col] / pivot));
            }
        }
        return m;
    }
    /**
     * Computes the inverse of a square matrix via `gauss_jordan(a, identity(rows, cols))`
     * without mutating the input.
     */
    function inv(a) {
        const rows = a.length;
        if (rows === 0) {
            return [];
        }
        const cols = a[0].length;
        if (cols === 0) {
            return [];
        }
        const ident = identity(rows, cols);
        const reduced = gauss_jordan(a, ident);
        const totalCols = reduced[0].length;
        const result = [];
        for (let i = 0; i < rows; i += 1) {
            const reducedRow = reduced[i];
            const invRow = [];
            for (let j = cols; j < totalCols; j += 1) {
                invRow.push(reducedRow[j]);
            }
            result.push(invRow);
        }
        return result;
    }
    /**
     * Computes the determinant of a square matrix in O(n^3) time via Gaussian elimination
     * with `Math.abs` partial pivoting (REQ-021 / AC-02), normalizing `-0` to `0` without
     * mutating the input.
     */
    function det(a) {
        const n = a.length;
        if (n === 0) {
            return 1;
        }
        if (n === 1) {
            return normalizeZero$1(a[0][0]);
        }
        if (n === 2) {
            return normalizeZero$1(a[0][0] * a[1][1] - a[0][1] * a[1][0]);
        }
        const work = copyMatrix(a);
        let sign = 1;
        let determinant = 1;
        for (let col = 0; col < n; col += 1) {
            const pivotRow = findPivotRow(work, col, col, n);
            if (pivotRow !== col) {
                swapRows(work, col, pivotRow);
                sign = -sign;
            }
            const pivotRowVals = work[col];
            const pivot = pivotRowVals[col];
            if (Number.isNaN(pivot)) {
                return NaN;
            }
            if (pivot === 0) {
                return 0;
            }
            determinant *= pivot;
            for (let row = col + 1; row < n; row += 1) {
                const targetRow = work[row];
                const factor = targetRow[col] / pivot;
                if (factor !== 0) {
                    for (let c = col + 1; c < n; c += 1) {
                        setCell$1(targetRow, c, targetRow[c] - factor * pivotRowVals[c]);
                    }
                }
            }
        }
        return normalizeZero$1(sign * determinant);
    }
    /**
     * Solves `a * x = b` via Gaussian elimination with absolute-value partial pivoting
     * (REQ-022 / AC-02) and back-substitution without mutating inputs.
     */
    function gauss_elimination(a, b) {
        const n = a.length;
        if (n === 0 || a[0].length === 0) {
            return [];
        }
        const work = aug(a, b);
        const maug = work[0].length;
        for (let i = 0; i < n; i += 1) {
            const pivotRow = findPivotRow(work, i, i, n);
            swapRows(work, i, pivotRow);
            const rowI = work[i];
            const diag = rowI[i];
            for (let j = i + 1; j < n; j += 1) {
                const rowJ = work[j];
                const factor = rowJ[i] / diag;
                for (let k = i + 1; k < maug; k += 1) {
                    setCell$1(rowJ, k, rowJ[k] - factor * rowI[k]);
                }
            }
        }
        const solution = [];
        for (let i = 0; i < n; i += 1) {
            solution.push(0);
        }
        for (let i = n - 1; i >= 0; i -= 1) {
            const rowI = work[i];
            let sum = 0;
            for (let j = i + 1; j < n; j += 1) {
                sum += solution[j] * rowI[j];
            }
            setCell$1(solution, i, normalizeZero$1((rowI[maug - 1] - sum) / rowI[i]));
        }
        return solution;
    }

    /**
     * Solves an upper-triangular linear system `A * x = b` via back-substitution.
     * Accepts either a 1D vector `b` (returns `Vector`) or an `n x 1` column matrix `b`
     * (returns `Matrix`), without mutating inputs.
     */
    function triaUpSolve(A, b) {
        if (A.length === 0 || A[0].length === 0 || b.length === 0) {
            return [];
        }
        const size = A[0].length;
        const columnMode = isColumnMatrix(b);
        const rhs = extractColumnVector(b);
        const x = [];
        for (let i = 0; i < size; i += 1) {
            x.push(0);
        }
        for (let i = size - 1; i >= 0; i -= 1) {
            const rowA = A[i];
            let sum = 0;
            for (let j = i + 1; j < size; j += 1) {
                sum += x[j] * rowA[j];
            }
            setCell$1(x, i, (rhs[i] - sum) / rowA[i]);
        }
        return (columnMode ? toColumnMatrix(x) : x);
    }
    /**
     * Solves a lower-triangular linear system `A * x = b` via forward-substitution.
     * Accepts either a 1D vector `b` (returns `Vector`) or an `n x 1` column matrix `b`
     * (returns `Matrix`), without mutating inputs.
     */
    function triaLowSolve(A, b) {
        if (A.length === 0 || A[0].length === 0 || b.length === 0) {
            return [];
        }
        const size = A[0].length;
        const columnMode = isColumnMatrix(b);
        const rhs = extractColumnVector(b);
        const x = [];
        for (let i = 0; i < size; i += 1) {
            const rowA = A[i];
            let sum = 0;
            for (let j = 0; j < i; j += 1) {
                sum += rowA[j] * x[j];
            }
            x.push((rhs[i] - sum) / rowA[i]);
        }
        return (columnMode ? toColumnMatrix(x) : x);
    }
    /**
     * Computes the Doolittle LU factorization `A = L * U` with unit lower-triangular `L`
     * and upper-triangular `U`, preserving 1.x behavior without mutating `A`.
     */
    function lu(A) {
        const size = A.length;
        if (size === 0) {
            return [[], []];
        }
        const cols = A[0].length;
        const L = [];
        const U = [];
        const lRow0 = [];
        for (let c = 0; c < size; c += 1) {
            lRow0.push(c === 0 ? 1 : 0);
        }
        L.push(lRow0);
        const uRow0 = [];
        for (let t = 0; t < cols; t += 1) {
            uRow0.push(A[0][t]);
        }
        U.push(uRow0);
        for (let l = 1; l < size; l += 1) {
            const rowA = A[l];
            const lRow = [];
            const pivotLimit = l < cols ? l : cols;
            for (let i = 0; i < pivotLimit; i += 1) {
                let sum = 0;
                for (let jj = 0; jj < i; jj += 1) {
                    sum += lRow[jj] * U[jj][i];
                }
                lRow.push((rowA[i] - sum) / U[i][i]);
            }
            for (let i = pivotLimit; i < l; i += 1) {
                lRow.push(0);
            }
            lRow.push(1);
            for (let c = l + 1; c < size; c += 1) {
                lRow.push(0);
            }
            L.push(lRow);
            const uRow = [];
            for (let c = 0; c < pivotLimit; c += 1) {
                uRow.push(0);
            }
            for (let j = l; j < cols; j += 1) {
                let sum = 0;
                for (let jj = 0; jj < l; jj += 1) {
                    sum += lRow[jj] * U[jj][j];
                }
                uRow.push(rowA[j] - sum);
            }
            U.push(uRow);
        }
        return [L, U];
    }
    /**
     * Computes the lower-triangular Cholesky factor `T` satisfying `T * T^T = A`
     * for a symmetric positive-definite matrix `A`, without mutating `A`.
     */
    function cholesky(A) {
        const size = A.length;
        if (size === 0) {
            return [];
        }
        const cols = A[0].length;
        const T = [];
        for (let row = 0; row < size; row += 1) {
            const tRow = [];
            for (let col = 0; col < row; col += 1) {
                const colRow = T[col];
                let sum = 0;
                for (let k = 0; k < col; k += 1) {
                    sum += colRow[k] * tRow[k];
                }
                tRow.push((A[col][row] - sum) / colRow[col]);
            }
            let diagSum = 0;
            for (let k = 0; k < row; k += 1) {
                diagSum += tRow[k] * tRow[k];
            }
            tRow.push(Math.sqrt(A[row][row] - diagSum));
            for (let col = row + 1; col < cols; col += 1) {
                tRow.push(0);
            }
            T.push(tRow);
        }
        return T;
    }

    function extractColumn(mat, colIdx) {
        const col = [];
        for (let r = 0; r < mat.length; r += 1) {
            col.push(mat[r][colIdx]);
        }
        return col;
    }
    function dotVectors(u, v) {
        let sum = 0;
        for (let i = 0; i < u.length; i += 1) {
            sum += u[i] * v[i];
        }
        return sum;
    }
    function subtractScaledVector(target, basis, scale) {
        const out = [];
        for (let i = 0; i < target.length; i += 1) {
            out.push(target[i] - basis[i] * scale);
        }
        return out;
    }
    function unitVector(dim, index) {
        const vec = [];
        for (let i = 0; i < dim; i += 1) {
            vec.push(i === index ? 1 : 0);
        }
        return vec;
    }
    function scaleVector(vec, factor) {
        const out = [];
        for (let i = 0; i < vec.length; i += 1) {
            out.push(vec[i] * factor);
        }
        return out;
    }
    function orthogonalizeAgainst(initial, basis) {
        let current = initial;
        for (let pass = 0; pass < 2; pass += 1) {
            for (let b = 0; b < basis.length; b += 1) {
                const q = basis[b];
                const proj = dotVectors(q, current);
                current = subtractScaledVector(current, q, proj);
            }
        }
        const out = [];
        for (let i = 0; i < current.length; i += 1) {
            out.push(current[i]);
        }
        return out;
    }
    function reorthogonalizeColumn(col, colIndex, activeQCols, activeRowIndices, rMatrix) {
        let current = col;
        for (let m = 0; m < activeQCols.length; m += 1) {
            const prevQ = activeQCols[m];
            const prevRowIdx = activeRowIndices[m];
            const delta = dotVectors(prevQ, current);
            if (delta !== 0) {
                const prevRRow = rMatrix[prevRowIdx];
                setCell$1(prevRRow, colIndex, prevRRow[colIndex] + delta);
                current = subtractScaledVector(current, prevQ, delta);
            }
        }
        const out = [];
        for (let i = 0; i < current.length; i += 1) {
            out.push(current[i]);
        }
        return out;
    }
    function findOrthonormalCompletion(basis, dim) {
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
    function solveUpperRankAware(r, qtb) {
        const p = r.length;
        const indepIndices = [];
        for (let j = 0; j < p; j += 1) {
            if (r[j][j] !== 0) {
                indepIndices.push(j);
            }
        }
        if (indepIndices.length === p) {
            return triaUpSolve(r, qtb);
        }
        if (indepIndices.length === 0) {
            const zerosVec = [];
            for (let j = 0; j < p; j += 1) {
                zerosVec.push(0);
            }
            return zerosVec;
        }
        const rSub = [];
        const qtbSub = [];
        for (let a = 0; a < indepIndices.length; a += 1) {
            const rowIdx = indepIndices[a];
            const sourceRow = r[rowIdx];
            const subRow = [];
            for (let b = 0; b < indepIndices.length; b += 1) {
                subRow.push(sourceRow[indepIndices[b]]);
            }
            rSub.push(subRow);
            qtbSub.push(qtb[rowIdx]);
        }
        const xSub = triaUpSolve(rSub, qtbSub);
        const result = [];
        let subPos = 0;
        for (let j = 0; j < p; j += 1) {
            if (subPos < indepIndices.length && indepIndices[subPos] === j) {
                result.push(xSub[subPos]);
                subPos += 1;
            }
            else {
                result.push(0);
            }
        }
        return result;
    }
    function multiplyMatrices(left, right) {
        const rows = left.length;
        if (rows === 0 || right.length === 0) {
            return [];
        }
        const inner = left[0].length;
        const cols = right[0].length;
        const result = [];
        for (let i = 0; i < rows; i += 1) {
            const leftRow = left[i];
            const outRow = [];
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
    function householderStep(mat, col) {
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
        const w = [];
        for (let k = 0; k < m; k += 1) {
            if (k <= col) {
                w.push(0);
            }
            else if (k === col + 1) {
                w.push((sub - alpha) / twoR);
            }
            else {
                w.push(mat[k][col] / twoR);
            }
        }
        const p = [];
        for (let row = 0; row < m; row += 1) {
            const wRow = w[row];
            const pRow = [];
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
    function QR(A) {
        const n = A.length;
        if (n === 0) {
            return [[], []];
        }
        const p = A[0].length;
        if (p === 0) {
            const emptyQ = [];
            for (let i = 0; i < n; i += 1) {
                emptyQ.push([]);
            }
            return [emptyQ, []];
        }
        const workCols = [];
        const origNorms = [];
        for (let j = 0; j < p; j += 1) {
            const col = extractColumn(A, j);
            workCols.push(col);
            origNorms.push(Math.sqrt(dotVectors(col, col)));
        }
        const tolScale = Math.max(n, p) * 64 * Number.EPSILON;
        const qCols = [];
        const activeQCols = [];
        const activeRowIndices = [];
        const depIndices = [];
        const rMatrix = [];
        for (let j = 0; j < p; j += 1) {
            const colJ = reorthogonalizeColumn(workCols[j], j, activeQCols, activeRowIndices, rMatrix);
            const norm = Math.sqrt(dotVectors(colJ, colJ));
            const rankTol = tolScale * origNorms[j];
            if (norm <= rankTol) {
                qCols.push([]);
                depIndices.push(j);
                const zeroRow = [];
                for (let c = 0; c < p; c += 1) {
                    zeroRow.push(0);
                }
                rMatrix.push(zeroRow);
            }
            else {
                const qCol = scaleVector(colJ, 1 / norm);
                qCols.push(qCol);
                activeQCols.push(qCol);
                activeRowIndices.push(j);
                const rRow = [];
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
        const qMatrix = [];
        for (let i = 0; i < n; i += 1) {
            const qRow = [];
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
    function householder(a) {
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
    function lstsq(A, b) {
        if (A.length === 0 || A[0].length === 0 || b.length === 0) {
            return [];
        }
        const columnMode = isColumnMatrix(b);
        const rhs = extractColumnVector(b);
        const [q, r] = QR(A);
        const n = A.length;
        const p = A[0].length;
        const qtb = [];
        for (let j = 0; j < p; j += 1) {
            let sum = 0;
            for (let i = 0; i < n; i += 1) {
                sum += q[i][j] * rhs[i];
            }
            qtb.push(sum);
        }
        const x = solveUpperRankAware(r, qtb);
        return (columnMode ? toColumnMatrix(x) : x);
    }

    function isReadonlyData(value) {
        return isArray(value);
    }
    function isReadonlyMatrix$1(arr) {
        return arr.length > 0 && isArray(arr[0]);
    }
    function toReadonlyMatrix(arr) {
        return isReadonlyMatrix$1(arr) ? arr : [arr];
    }
    function extractFirstRow(arr) {
        return isReadonlyMatrix$1(arr) ? arr[0] : arr;
    }
    function readCell(mat, row, col) {
        if (row < 0 || row >= mat.length) {
            return NaN;
        }
        const targetRow = mat[row];
        if (col < 0 || col >= targetRow.length) {
            return NaN;
        }
        return targetRow[col];
    }
    function normalizeDotMatrix(arr) {
        const mat = toReadonlyMatrix(arr);
        if (mat.length !== 1 && mat[0].length === 1) {
            return toReadonlyMatrix(transpose(mat));
        }
        return mat;
    }
    function dotRow(left, right) {
        let sum = 0;
        for (let i = 0; i < left.length; i += 1) {
            sum += left[i] * (i < right.length ? right[i] : NaN);
        }
        return sum;
    }
    /**
     * Adds a scalar or element-wise vector/matrix operand to `arr` without mutating inputs.
     * Missing or shape-mismatched indices in `arg` yield `NaN` rather than throwing.
     */
    function add(arr, arg) {
        if (isReadonlyData(arg)) {
            const other = toReadonlyMatrix(arg);
            return map(arr, (value, row, col) => value + readCell(other, row, col));
        }
        return map(arr, (value) => value + arg);
    }
    /**
     * Subtracts a scalar or element-wise vector/matrix operand from `arr` without mutating inputs
     * (REQ-023 / AC-02). Preserves `NaN` for `NaN` operands, `Infinity - Infinity`, and missing or
     * shape-mismatched entries without 1.x's `|| 0` coercion.
     */
    function subtract(arr, arg) {
        if (isReadonlyData(arg)) {
            const other = toReadonlyMatrix(arg);
            return map(arr, (value, row, col) => value - readCell(other, row, col));
        }
        return map(arr, (value) => value - arg);
    }
    /**
     * Divides `arr` element-wise by a scalar, or right-divides by a square matrix via
     * `multiply(arr, inv(arg))` (returning a scalar `number` for `1x1 / 1x1`) without mutating inputs.
     */
    function divide(arr, arg) {
        if (isReadonlyData(arg)) {
            return multiply(arr, inv(toReadonlyMatrix(arg)));
        }
        return map(arr, (value) => value / arg);
    }
    /**
     * Multiplies scalars, scalar-by-array/matrix pairs, or matrices via standard matrix product
     * without mutating inputs. Returns a scalar `number` for scalar-by-scalar and `1xN * Nx1`
     * products, and `Matrix` for all other matrix products.
     */
    function multiply(arr, arg) {
        if (!isReadonlyData(arr)) {
            if (!isReadonlyData(arg)) {
                return arr * arg;
            }
            return map(arg, (value) => arr * value);
        }
        if (!isReadonlyData(arg)) {
            return map(arr, (value) => value * arg);
        }
        if (arr.length === 0 || arg.length === 0) {
            return [];
        }
        const left = toReadonlyMatrix(arr);
        const right = toReadonlyMatrix(arg);
        const nrow = left.length;
        const ncol = left[0].length;
        const nrescols = right[0].length;
        const innerMatch = ncol === right.length;
        const res = [];
        for (let row = 0; row < nrow; row += 1) {
            const outRow = [];
            for (let resCol = 0; resCol < nrescols; resCol += 1) {
                if (!innerMatch) {
                    outRow.push(NaN);
                    continue;
                }
                let sum = 0;
                for (let col = 0; col < ncol; col += 1) {
                    sum += readCell(left, row, col) * readCell(right, col, resCol);
                }
                outRow.push(sum);
            }
            res.push(outRow);
        }
        return nrow === 1 && nrescols === 1 ? res[0][0] : res;
    }
    /**
     * Computes the outer product matrix `a[i] * b[j]` of dimensions `a.length x b.length`
     * without mutating either input vector.
     */
    function outer(a, b) {
        const res = [];
        for (let i = 0; i < a.length; i += 1) {
            const aVal = a[i];
            const outRow = [];
            for (let j = 0; j < b.length; j += 1) {
                const prod = aVal * b[j];
                outRow.push(prod === 0 ? 0 : prod);
            }
            res.push(outRow);
        }
        return res;
    }
    /**
     * Computes the dot product of 1D vectors, 1-row matrices, column vectors (`n x 1`, `n !== 1`),
     * or row-wise dot products of multi-row matrices without mutating inputs.
     */
    function dot(arr, arg) {
        const left = normalizeDotMatrix(arr);
        const right = normalizeDotMatrix(arg);
        const res = [];
        for (let row = 0; row < left.length; row += 1) {
            const rightRow = row < right.length ? right[row] : [];
            res.push(dotRow(left[row], rightRow));
        }
        return res.length === 1 ? res[0] : res;
    }
    /**
     * Raises every element of `arr` to the scalar power `arg` without mutating `arr`.
     */
    function pow(arr, arg) {
        return map(arr, (value) => Math.pow(value, arg));
    }
    /**
     * Computes `Math.exp(value)` element-wise across `arr` without mutating `arr`.
     */
    function exp(arr) {
        return map(arr, (value) => Math.exp(value));
    }
    /**
     * Computes the natural logarithm `Math.log(value)` element-wise across `arr` without mutating `arr`.
     */
    function log(arr) {
        return map(arr, (value) => Math.log(value));
    }
    /**
     * Computes `Math.abs(value)` element-wise across `arr` without mutating `arr`.
     */
    function abs(arr) {
        return map(arr, (value) => Math.abs(value));
    }
    /**
     * Computes the `p`-norm of a vector (or the first row of a 2D matrix), defaulting `p = 2`
     * when `p` is omitted or `NaN`.
     */
    function norm(arr, p) {
        const effectiveP = p === undefined || Number.isNaN(p) ? 2 : p;
        const vec = extractFirstRow(arr);
        let sum = 0;
        if (effectiveP === 2) {
            let scale = 0;
            for (let i = 0; i < vec.length; i += 1) {
                scale = Math.max(scale, Math.abs(vec[i]));
            }
            if (scale === 0 || !Number.isFinite(scale)) {
                return scale;
            }
            for (let i = 0; i < vec.length; i += 1) {
                const scaled = vec[i] / scale;
                sum += scaled * scaled;
            }
            return scale * Math.sqrt(sum);
        }
        for (let i = 0; i < vec.length; i += 1) {
            sum += Math.pow(Math.abs(vec[i]), effectiveP);
        }
        return Math.pow(sum, 1 / effectiveP);
    }
    /**
     * Computes the angle in radians between two vectors (or the first rows of 2D matrices),
     * clamping finite floating-point cosine round-off overshoot to `[-1, 1]` while preserving `NaN`
     * for zero-norm, non-finite, or `NaN` inputs.
     */
    function angle(arr, arg) {
        const left = extractFirstRow(arr);
        const right = extractFirstRow(arg);
        if (left.length !== right.length) {
            return NaN;
        }
        const cosTheta = dotRow(left, right) / (norm(left) * norm(right));
        if (Number.isFinite(cosTheta)) {
            const clamped = cosTheta > 1 ? 1 : cosTheta < -1 ? -1 : cosTheta;
            return Math.acos(clamped);
        }
        return Math.acos(cosTheta);
    }

    const MAX_SOLVER_ITERATIONS = 100000;
    const JACOBI_TOLERANCE = 1e-12;
    const JACOBI_MAX_ITER_MULTIPLIER = 100;
    function isMatrixValue(value) {
        return value.length > 0 && Array.isArray(value[0]);
    }
    function asMatrix(value) {
        if (typeof value === 'number') {
            return [[value]];
        }
        if (value.length === 0) {
            return [];
        }
        return isMatrixValue(value) ? value : [value];
    }
    function normalizeZero(value) {
        return value === 0 ? 0 : value;
    }
    function setCell(row, index, value) {
        if (Number.isInteger(index) && index >= 0 && index < row.length) {
            row.splice(index, 1, value);
        }
    }
    function scalarDot(u, v) {
        const value = dot(u, v);
        return typeof value === 'number' ? value : value[0];
    }
    function matAdd(left, right) {
        return asMatrix(add(left, right));
    }
    function matMul(left, right) {
        return asMatrix(multiply(left, right));
    }
    function matScale(mat, factor) {
        return asMatrix(multiply(mat, factor));
    }
    function hasEmptySolverInput(a, b, x) {
        return (a.length === 0 ||
            a[0].length === 0 ||
            b.length === 0 ||
            b[0].length === 0 ||
            x.length === 0 ||
            x[0].length === 0);
    }
    function splitLdu(a) {
        const n = a.length;
        const l = [];
        const d = [];
        const u = [];
        for (let i = 0; i < n; i += 1) {
            const row = a[i];
            const lRow = [];
            const dRow = [];
            const uRow = [];
            for (let j = 0; j < n; j += 1) {
                const val = row[j];
                if (i > j) {
                    lRow.push(val);
                    dRow.push(0);
                    uRow.push(0);
                }
                else if (i < j) {
                    lRow.push(0);
                    dRow.push(0);
                    uRow.push(val);
                }
                else {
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
    function euclideanDiffNorm(leftMat, rightMat) {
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
    function iterateLinearSystem(h, c, x, r) {
        let prev = x;
        let curr = matAdd(matMul(h, prev), c);
        let diffNorm = euclideanDiffNorm(curr, prev);
        let iter = 1;
        while (Number.isFinite(diffNorm) &&
            diffNorm > 0 &&
            diffNorm > r &&
            iter < MAX_SOLVER_ITERATIONS) {
            prev = curr;
            curr = matAdd(matMul(h, prev), c);
            diffNorm = euclideanDiffNorm(curr, prev);
            iter += 1;
        }
        return curr;
    }
    function findMaxOffDiagonal(mat) {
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
    function applyJacobiRotation(work, eigvecs, p, q) {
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
        let t;
        if (absTau > 1e154) {
            t = 0.5 / tau;
        }
        else if (tau >= 0) {
            t = 1 / (tau + Math.hypot(1, tau));
        }
        else {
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
    function compareEigenPairsDesc(a, b) {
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
    function gauss_jacobi(a, b, x, r) {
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
    function gauss_seidel(a, b, x, r) {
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
    function SOR(a, b, x, r, w) {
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
    function jacobi(a) {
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
        const eigenvalues = [];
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
    function PCA(X) {
        const m = X.length;
        if (m === 0) {
            return [[], [], [], []];
        }
        const n = X[0].length;
        if (n === 0) {
            return [asMatrix(copy(X)), [], [], []];
        }
        const centered = [];
        for (let i = 0; i < m; i += 1) {
            const row = X[i];
            const rowMean = sum(row) / n;
            const centeredRow = [];
            for (let j = 0; j < n; j += 1) {
                centeredRow.push(row[j] - rowMean);
            }
            centered.push(centeredRow);
        }
        const denom = n - 1;
        const cov = [];
        for (let i = 0; i < m; i += 1) {
            const covRow = [];
            for (let j = 0; j < m; j += 1) {
                covRow.push(scalarDot(centered[i], centered[j]) / denom);
            }
            cov.push(covRow);
        }
        const [eigenvectors, rawEigenvalues] = jacobi(cov);
        const rawVt = asMatrix(transpose(eigenvectors));
        const pairs = [];
        for (let i = 0; i < m; i += 1) {
            pairs.push({ value: rawEigenvalues[i], vector: rawVt[i] });
        }
        pairs.sort(compareEigenPairsDesc);
        const sortedD = [];
        const sortedVt = [];
        for (let i = 0; i < m; i += 1) {
            sortedD.push(pairs[i].value);
            sortedVt.push(pairs[i].vector);
        }
        const scores = asMatrix(multiply(sortedVt, centered));
        return [asMatrix(copy(X)), sortedD, sortedVt, scores];
    }

    function richardsonExtrapolate(initial) {
        if (initial.length === 0) {
            return [];
        }
        if (initial.length === 1) {
            return [initial[0]];
        }
        let current = initial;
        let m = 1;
        while (current.length > 1) {
            const factor = Math.pow(4, m);
            const denom = factor - 1;
            const next = [];
            for (let j = 0; j < current.length - 1; j += 1) {
                next.push((factor * current[j + 1] - current[j]) / denom);
            }
            current = next;
            m += 1;
        }
        return [current[0]];
    }
    function findGridIndex(grid, target, tol) {
        let found = -1;
        for (let i = 0; i < grid.length; i += 1) {
            if (Math.abs(grid[i] - target) <= tol) {
                found = i;
            }
        }
        return found;
    }
    function evalLegendre(n, z) {
        let p1 = 1;
        let p2 = 0;
        for (let j = 1; j <= n; j += 1) {
            const p3 = p2;
            p2 = p1;
            p1 = ((2 * j - 1) * z * p2 - (j - 1) * p3) / j;
        }
        const dp = (n * (z * p1 - p2)) / (z * z - 1);
        return { p: p1, dp };
    }
    /**
     * Solves the initial-value ODE `u'(t) = f(t, u)` starting at `(t0, u0)` with step `h`
     * using 2nd-order (Heun/RK2) or 4th-order (classical RK4) Runge-Kutta stepping while `t <= p`
     * (ADR-006). Throws `RangeError` if `h` is not finite and positive or cannot advance `t`.
     */
    function rungekutta(options) {
        const { f, h, p, t0, u0, order } = options;
        if (!Number.isFinite(h) || h <= 0) {
            throw new RangeError('rungekutta requires a finite positive step size h > 0');
        }
        let t = t0;
        let u = u0;
        if (order === 2) {
            if (t <= p && !Number.isFinite(p)) {
                throw new RangeError('rungekutta requires a finite upper bound p when stepping');
            }
            while (t <= p) {
                const nextT = t + h;
                if (!(nextT > t)) {
                    throw new RangeError('rungekutta step size h does not advance t');
                }
                const k1 = h * invokeBinary(f, t, u);
                const k2 = h * invokeBinary(f, nextT, u + k1);
                u = u + (k1 + k2) / 2;
                t = nextT;
            }
        }
        else if (order === 4) {
            if (t <= p && !Number.isFinite(p)) {
                throw new RangeError('rungekutta requires a finite upper bound p when stepping');
            }
            const halfH = h / 2;
            while (t <= p) {
                const nextT = t + h;
                if (!(nextT > t)) {
                    throw new RangeError('rungekutta step size h does not advance t');
                }
                const k1 = h * invokeBinary(f, t, u);
                const k2 = h * invokeBinary(f, t + halfH, u + k1 / 2);
                const k3 = h * invokeBinary(f, t + halfH, u + k2 / 2);
                const k4 = h * invokeBinary(f, nextT, u + k3);
                u = u + (k1 + 2 * k2 + 2 * k3 + k4) / 6;
                t = nextT;
            }
        }
        return u;
    }
    /**
     * Integrates `f(x)` over `[a, b]` using composite Simpson's rule with an even integer `n >= 2`
     * subintervals (returns `NaN` for non-integer, `< 2`, or odd `n`).
     */
    function simpson(f, a, b, n) {
        if (!Number.isInteger(n) || n < 2 || n % 2 !== 0) {
            return NaN;
        }
        const h = (b - a) / n;
        let integral = invokeUnary(f, a);
        for (let i = 1; i < n; i += 1) {
            const weight = i % 2 !== 0 ? 4 : 2;
            integral += weight * invokeUnary(f, a + i * h);
        }
        return (h / 3) * (integral + invokeUnary(f, b));
    }
    /**
     * Integrates `f(x)` over `[a, b]` via Simpson-based Romberg Richardson extrapolation,
     * returning a 1-element `[estimate]` vector (or `[]` when `order` is non-positive or non-finite).
     */
    function romberg(f, a, b, order) {
        if (!Number.isFinite(order) || order <= 0) {
            return [];
        }
        const estimates = [];
        const limit = order / 2;
        let intervals = 2;
        for (let i = 0; i < limit; i += 1) {
            estimates.push(simpson(f, a, b, intervals));
            intervals *= 2;
        }
        return richardsonExtrapolate(estimates);
    }
    /**
     * Approximates the second derivative `f''(x)` from tabulated `(X, f)` samples via
     * central-difference Richardson extrapolation starting at step `h`, returning `[estimate]`.
     */
    function richardson(X, f, x, h) {
        const centerIdx = findGridIndex(X, x, 0);
        if (centerIdx < 0 || centerIdx + 1 >= X.length) {
            return [];
        }
        const hMin = Math.abs(x - X[centerIdx + 1]);
        if (!Number.isFinite(hMin) || !Number.isFinite(h) || h <= 0) {
            return [];
        }
        const scale = Math.max(Math.abs(x), Math.abs(X[centerIdx + 1]), hMin);
        const stepTol = Math.min(hMin * 1e-6, scale * 1e-12);
        const minStep = hMin - stepTol;
        const estimates = [];
        let step = h;
        while (step >= minStep) {
            const coordScale = Math.max(Math.abs(x), step, hMin);
            const lookupTol = Math.min(hMin * 1e-6, coordScale * 1e-12);
            const rightIdx = findGridIndex(X, x + step, lookupTol);
            const leftIdx = findGridIndex(X, x - step, lookupTol);
            if (rightIdx < 0 || leftIdx < 0) {
                estimates.push(NaN);
            }
            else {
                estimates.push((f[rightIdx] - 2 * f[centerIdx] + f[leftIdx]) / (step * step));
            }
            step /= 2;
        }
        return richardsonExtrapolate(estimates);
    }
    /**
     * Integrates `f(x)` over `[a, b]` using `n`-point Gauss-Legendre numerical quadrature
     * (exact for polynomials of degree `<= 2n - 1`; REQ-029 / AC-04).
     * Throws `RangeError` if `n` is not an integer `>= 1`.
     */
    function gauss_quadrature(f, a, b, n) {
        if (!Number.isInteger(n) || n < 1) {
            throw new RangeError('gauss_quadrature requires an integer order n >= 1');
        }
        if (a === b) {
            return 0;
        }
        const mid = 0.5 * (a + b);
        const half = 0.5 * (b - a);
        const halfCount = Math.floor(n / 2);
        let total = 0;
        for (let k = 1; k <= halfCount; k += 1) {
            let root = Math.cos((Math.PI * (k - 0.25)) / (n + 0.5));
            let pp = 1;
            for (let iter = 0; iter < 64; iter += 1) {
                const evalResult = evalLegendre(n, root);
                pp = evalResult.dp;
                const delta = evalResult.p / pp;
                root -= delta;
                if (Math.abs(delta) <= 1e-15) {
                    if (delta !== 0) {
                        pp = evalLegendre(n, root).dp;
                    }
                    break;
                }
            }
            const weight = 2 / ((1 - root * root) * pp * pp);
            const dx = half * root;
            total += weight * (invokeUnary(f, mid - dx) + invokeUnary(f, mid + dx));
        }
        if (n % 2 === 1) {
            const centerDp = evalLegendre(n, 0).dp;
            const centerWeight = 2 / (centerDp * centerDp);
            total += centerWeight * invokeUnary(f, mid);
        }
        return half * total;
    }
    /**
     * Evaluates the Hermite interpolating polynomial matching `(X[i], F[i])` and derivatives `dF[i]`
     * at `value` without mutating inputs.
     */
    function hermite(X, F, dF, value) {
        const n = X.length;
        let result = 0;
        for (let i = 0; i < n; i += 1) {
            const xi = X[i];
            let li = 1;
            let dli = 0;
            for (let j = 0; j < n; j += 1) {
                if (i !== j) {
                    const diff = xi - X[j];
                    li *= (value - X[j]) / diff;
                    dli += 1 / diff;
                }
            }
            const liSq = li * li;
            const dx = value - xi;
            const ai = (1 - 2 * dx * dli) * liSq;
            const bi = dx * liSq;
            result += ai * F[i] + bi * dF[i];
        }
        return result;
    }
    /**
     * Evaluates the Lagrange interpolating polynomial through `(X[i], F[i])` at `value`
     * without mutating inputs.
     */
    function lagrange(X, F, value) {
        const n = X.length;
        let result = 0;
        for (let i = 0; i < n; i += 1) {
            const xi = X[i];
            let term = F[i];
            for (let j = 0; j < n; j += 1) {
                if (i !== j) {
                    term *= (value - X[j]) / (xi - X[j]);
                }
            }
            result += term;
        }
        return result;
    }
    /**
     * Evaluates the natural cubic spline (`c_0 = c_{n-1} = 0`) through ascending knots `(X[i], F[i])`
     * at `value` using an `O(n)` Thomas tridiagonal solve without mutating inputs (ADR-004).
     */
    function cubic_spline(X, F, value) {
        const n = X.length;
        if (n === 0) {
            return NaN;
        }
        if (n === 1) {
            return F[0];
        }
        const h = [];
        for (let i = 0; i < n - 1; i += 1) {
            h.push(X[i + 1] - X[i]);
        }
        if (n === 2) {
            return F[0] + ((F[1] - F[0]) / h[0]) * (value - X[0]);
        }
        let s = 0;
        while (s < n - 2 && X[s + 1] <= value) {
            s += 1;
        }
        const mu = [0];
        const sweepRhs = [0];
        for (let i = 1; i < n - 1; i += 1) {
            const hPrev = h[i - 1];
            const hCurr = h[i];
            const alpha = (3 / hCurr) * (F[i + 1] - F[i]) - (3 / hPrev) * (F[i] - F[i - 1]);
            const l = 2 * (hPrev + hCurr) - hPrev * mu[i - 1];
            mu.push(hCurr / l);
            sweepRhs.push((alpha - hPrev * sweepRhs[i - 1]) / l);
        }
        let cNext = 0;
        let cCurr = 0;
        for (let j = n - 2; j >= s; j -= 1) {
            cCurr = sweepRhs[j] - mu[j] * cNext;
            if (j > s) {
                cNext = cCurr;
            }
        }
        const hs = h[s];
        const dx = value - X[s];
        const bs = (F[s + 1] - F[s]) / hs - (hs * (cNext + 2 * cCurr)) / 3;
        const ds = (cNext - cCurr) / (3 * hs);
        return F[s] + dx * (bs + dx * (cCurr + dx * ds));
    }

    const GOLDEN_RATIO = 0.5 * (3 - Math.sqrt(5));
    const SQRT_EPS = Math.sqrt(Number.EPSILON);
    const DEFAULT_MAX_ITER = 500;
    function resolveOptimizeOptions(options) {
        if (options === undefined) {
            return { tol: SQRT_EPS, maximum: false, maxIter: DEFAULT_MAX_ITER };
        }
        if (typeof options === 'number') {
            return { tol: options, maximum: false, maxIter: DEFAULT_MAX_ITER };
        }
        const tol = options.tol === undefined ? SQRT_EPS : options.tol;
        const maximum = options.maximum === true;
        const maxIter = options.maxIter === undefined ? DEFAULT_MAX_ITER : options.maxIter;
        return { tol, maximum, maxIter };
    }
    function validateOptimizeInputs(lower, upper, tol, maxIter) {
        if (!Number.isFinite(lower) || !Number.isFinite(upper) || lower > upper) {
            throw new RangeError('optimize requires finite bounds with lower <= upper');
        }
        if (!Number.isFinite(tol) || tol <= 0) {
            throw new RangeError('optimize requires a finite positive tolerance tol > 0');
        }
        if (!Number.isInteger(maxIter) || maxIter < 1) {
            throw new RangeError('optimize requires an integer maxIter >= 1');
        }
    }
    function buildOptimizeResult(x, objective, iterations, converged, maximum) {
        if (maximum) {
            return { x, objective, maximum: x, iterations, converged };
        }
        return { x, objective, minimum: x, iterations, converged };
    }
    function computeGoldenStep(a, b, x, xm) {
        const gap = x < xm ? b - x : a - x;
        if (Number.isFinite(gap)) {
            return { d: GOLDEN_RATIO * gap, e: gap };
        }
        const halfGap = x < xm ? 0.5 * b - 0.5 * x : 0.5 * a - 0.5 * x;
        return { d: 2 * GOLDEN_RATIO * halfGap, e: halfGap };
    }
    function computeParabolicStep(input) {
        const { a, b, x, w, v, fx, fw, fv, xm, prevE, tol1, tol2 } = input;
        const r = (x - w) * (fx - fv);
        let q = (x - v) * (fx - fw);
        let p = (x - v) * q - (x - w) * r;
        q = 2 * (q - r);
        if (q > 0) {
            p = -p;
        }
        else {
            q = -q;
        }
        const acceptable = Number.isFinite(p) &&
            Number.isFinite(q) &&
            q > 0 &&
            Math.abs(p) < Math.abs(0.5 * q * prevE) &&
            p > q * (a - x) &&
            p < q * (b - x);
        if (!acceptable) {
            return undefined;
        }
        let d = p / q;
        const uCandidate = x + d;
        if (!Number.isFinite(d) || !Number.isFinite(uCandidate) || uCandidate < a || uCandidate > b) {
            return undefined;
        }
        if (uCandidate - a < tol2 || b - uCandidate < tol2) {
            d = x < xm ? tol1 : -tol1;
        }
        return d;
    }
    /**
     * Finds a local minimum (or maximum when `options.maximum` is `true`) of scalar function `f(x)`
     * on `[lower, upper]` using Richard Brent's (1973) golden-section and safeguarded inverse
     * parabolic interpolation method (matching R `stats::optimize`).
     */
    function optimize(f, lower, upper, options) {
        const { tol, maximum, maxIter } = resolveOptimizeOptions(options);
        validateOptimizeInputs(lower, upper, tol, maxIter);
        if (lower === upper) {
            const rawDegenerate = invokeUnary(f, lower);
            if (Number.isNaN(rawDegenerate)) {
                return buildOptimizeResult(lower, NaN, 0, false, maximum);
            }
            return buildOptimizeResult(lower, rawDegenerate, 0, true, maximum);
        }
        let a = lower;
        let b = upper;
        const tol3 = tol / 3;
        const initialSpan = b - a;
        let x = Number.isFinite(initialSpan)
            ? a + GOLDEN_RATIO * initialSpan
            : a + (GOLDEN_RATIO * b - GOLDEN_RATIO * a);
        const rawInit = invokeUnary(f, x);
        if (Number.isNaN(rawInit)) {
            return buildOptimizeResult(x, NaN, 0, false, maximum);
        }
        let rawBest = rawInit;
        let fx = maximum ? -rawInit : rawInit;
        let w = x;
        let v = x;
        let fw = fx;
        let fv = fx;
        let d = 0;
        let e = 0;
        let iterations = 0;
        for (;;) {
            const xm = Number.isFinite(a + b) ? 0.5 * (a + b) : 0.5 * a + 0.5 * b;
            const halfSpan = Number.isFinite(b - a) ? 0.5 * (b - a) : 0.5 * b - 0.5 * a;
            const tol1 = SQRT_EPS * Math.abs(x) + tol3;
            const tol2 = 2 * tol1;
            if (Math.abs(x - xm) <= tol2 - halfSpan) {
                return buildOptimizeResult(x, rawBest, iterations, true, maximum);
            }
            if (iterations >= maxIter) {
                return buildOptimizeResult(x, rawBest, iterations, false, maximum);
            }
            let stepTaken = false;
            if (Math.abs(e) > tol1) {
                const parabolicD = computeParabolicStep({
                    a,
                    b,
                    x,
                    w,
                    v,
                    fx,
                    fw,
                    fv,
                    xm,
                    prevE: e,
                    tol1,
                    tol2,
                });
                if (parabolicD !== undefined) {
                    e = d;
                    d = parabolicD;
                    stepTaken = true;
                }
            }
            if (!stepTaken) {
                const golden = computeGoldenStep(a, b, x, xm);
                e = golden.e;
                d = golden.d;
            }
            const u = Math.abs(d) >= tol1 ? x + d : d > 0 ? x + tol1 : x - tol1;
            const rawU = invokeUnary(f, u);
            iterations += 1;
            if (Number.isNaN(rawU)) {
                return buildOptimizeResult(x, rawBest, iterations, false, maximum);
            }
            const fu = maximum ? -rawU : rawU;
            if (fu <= fx) {
                if (u < x) {
                    b = x;
                }
                else {
                    a = x;
                }
                v = w;
                fv = fw;
                w = x;
                fw = fx;
                x = u;
                fx = fu;
                rawBest = rawU;
            }
            else {
                if (u < x) {
                    a = u;
                }
                else {
                    b = u;
                }
                if (fu <= fw || w === x) {
                    v = w;
                    fv = fw;
                    w = u;
                    fw = fu;
                }
                else if (fu <= fv || v === x || v === w) {
                    v = u;
                    fv = fu;
                }
            }
        }
    }

    /**
     * Normalizes a scalar or numeric data / `JStatInstance` operand to a plain scalar or array.
     */
    function normalizeScalarOrData(value, ctor) {
        return typeof value === 'number' ? value : toPlainNumericData(value, ctor);
    }
    /**
     * Normalizes a plain 1D vector or `JStatInstance` (1-row vector or `n x 1` column matrix)
     * to a plain 1D `ReadonlyVector` without mutating inputs.
     */
    function toPlainVector(value, ctor) {
        if (isJStatInstance(value, ctor)) {
            if (value.length === 0) {
                return [];
            }
            return value.length === 1 ? value[0] : flattenInstance(value);
        }
        return value;
    }
    /**
     * Returns scalar numeric results directly while wrapping vector/matrix outputs in `jStat(...)`.
     */
    function wrapScalarOrData(result, jStat) {
        return typeof result === 'number' ? result : jStat(result);
    }

    /**
     * Attaches all 12 static linear-algebra arithmetic functions to `jStat` (`REQ-015`).
     */
    function attachLinalgArithmeticStatics(jStat) {
        function abs$1(arr) {
            return abs(toPlainNumericData(arr, jStat));
        }
        function add$1(arr, arg) {
            return add(toPlainNumericData(arr, jStat), normalizeScalarOrData(arg, jStat));
        }
        function angle$1(arr, arg) {
            return angle(toPlainNumericData(arr, jStat), toPlainNumericData(arg, jStat));
        }
        function divide$1(arr, arg) {
            return divide(toPlainNumericData(arr, jStat), normalizeScalarOrData(arg, jStat));
        }
        function dot$1(arr, arg) {
            return dot(toPlainNumericData(arr, jStat), toPlainNumericData(arg, jStat));
        }
        function exp$1(arr) {
            return exp(toPlainNumericData(arr, jStat));
        }
        function log$1(arr) {
            return log(toPlainNumericData(arr, jStat));
        }
        function multiply$1(arr, arg) {
            return multiply(normalizeScalarOrData(arr, jStat), normalizeScalarOrData(arg, jStat));
        }
        function norm$1(arr, p) {
            return norm(toPlainNumericData(arr, jStat), p);
        }
        function outer$1(a, b) {
            return outer(toPlainVector(a, jStat), toPlainVector(b, jStat));
        }
        function pow$1(arr, arg) {
            return pow(toPlainNumericData(arr, jStat), arg);
        }
        function subtract$1(arr, arg) {
            return subtract(toPlainNumericData(arr, jStat), normalizeScalarOrData(arg, jStat));
        }
        jStat.abs = abs$1;
        jStat.add = add$1;
        jStat.angle = angle$1;
        jStat.divide = divide$1;
        jStat.dot = dot$1;
        jStat.exp = exp$1;
        jStat.log = log$1;
        jStat.multiply = multiply$1;
        jStat.norm = norm$1;
        jStat.outer = outer$1;
        jStat.pow = pow$1;
        jStat.subtract = subtract$1;
    }

    function attachFactorizationStatics(jStat) {
        function QR$1(A) {
            return QR(toPlainNumericData(A, jStat));
        }
        function aug$1(a, b) {
            return aug(toPlainNumericData(a, jStat), toPlainNumericData(b, jStat));
        }
        function cholesky$1(A) {
            return cholesky(toPlainNumericData(A, jStat));
        }
        function det$1(a) {
            return det(toPlainNumericData(a, jStat));
        }
        function gauss_elimination$1(a, b) {
            return gauss_elimination(toPlainNumericData(a, jStat), toPlainNumericData(b, jStat));
        }
        function gauss_jordan$1(a, b) {
            return gauss_jordan(toPlainNumericData(a, jStat), toPlainNumericData(b, jStat));
        }
        function householder$1(a) {
            return householder(toPlainNumericData(a, jStat));
        }
        function inv$1(a) {
            return inv(toPlainNumericData(a, jStat));
        }
        function lu$1(A) {
            return lu(toPlainNumericData(A, jStat));
        }
        jStat.QR = QR$1;
        jStat.aug = aug$1;
        jStat.cholesky = cholesky$1;
        jStat.det = det$1;
        jStat.gauss_elimination = gauss_elimination$1;
        jStat.gauss_jordan = gauss_jordan$1;
        jStat.householder = householder$1;
        jStat.inv = inv$1;
        jStat.lu = lu$1;
    }
    function attachSolverAndPcaStatics(jStat) {
        function lstsq$1(A, b) {
            return lstsq(toPlainNumericData(A, jStat), toPlainNumericData(b, jStat));
        }
        function triaLowSolve$1(A, b) {
            return triaLowSolve(toPlainNumericData(A, jStat), toPlainNumericData(b, jStat));
        }
        function triaUpSolve$1(A, b) {
            return triaUpSolve(toPlainNumericData(A, jStat), toPlainNumericData(b, jStat));
        }
        function PCA$1(X) {
            return PCA(toPlainNumericData(X, jStat));
        }
        function SOR$1(a, b, x, r, w) {
            return SOR(toPlainNumericData(a, jStat), toPlainNumericData(b, jStat), toPlainNumericData(x, jStat), r, w);
        }
        function gauss_jacobi$1(a, b, x, r) {
            return gauss_jacobi(toPlainNumericData(a, jStat), toPlainNumericData(b, jStat), toPlainNumericData(x, jStat), r);
        }
        function gauss_seidel$1(a, b, x, r) {
            return gauss_seidel(toPlainNumericData(a, jStat), toPlainNumericData(b, jStat), toPlainNumericData(x, jStat), r);
        }
        function jacobi$1(a) {
            return jacobi(toPlainNumericData(a, jStat));
        }
        jStat.lstsq = lstsq$1;
        jStat.triaLowSolve = triaLowSolve$1;
        jStat.triaUpSolve = triaUpSolve$1;
        jStat.PCA = PCA$1;
        jStat.SOR = SOR$1;
        jStat.gauss_jacobi = gauss_jacobi$1;
        jStat.gauss_seidel = gauss_seidel$1;
        jStat.jacobi = jacobi$1;
    }
    /**
     * Attaches all 17 static linear-algebra decomposition, solver, and PCA functions to `jStat`
     * (`REQ-015`, `AC-02`).
     */
    function attachLinalgDecompositionStatics(jStat) {
        attachFactorizationStatics(jStat);
        attachSolverAndPcaStatics(jStat);
    }

    /**
     * Attaches all 9 numerical analysis statics to `jStat`, preserving 1.x's 6-positional-argument
     * `rungekutta(f, h, p, t_j, u_j, order)` signature (`REQ-015`, `ADR-006`, `AC-04`).
     */
    function attachLinalgNumericalStatics(jStat) {
        function cubic_spline$1(X, F, value) {
            return cubic_spline(toPlainVector(X, jStat), toPlainVector(F, jStat), value);
        }
        function gauss_quadrature$1(f, a, b, n) {
            return gauss_quadrature(f, a, b, n);
        }
        function hermite$1(X, F, dF, value) {
            return hermite(toPlainVector(X, jStat), toPlainVector(F, jStat), toPlainVector(dF, jStat), value);
        }
        function lagrange$1(X, F, value) {
            return lagrange(toPlainVector(X, jStat), toPlainVector(F, jStat), value);
        }
        function optimize$1(f, lower, upper, options) {
            return optimize(f, lower, upper, options);
        }
        function richardson$1(X, f, x, h) {
            return richardson(toPlainVector(X, jStat), toPlainVector(f, jStat), x, h);
        }
        function romberg$1(f, a, b, order) {
            return romberg(f, a, b, order);
        }
        function rungekutta$1(f, h, p, t_j, u_j, order) {
            return rungekutta({ f, h, p, t0: t_j, u0: u_j, order });
        }
        function simpson$1(f, a, b, n) {
            return simpson(f, a, b, n);
        }
        jStat.cubic_spline = cubic_spline$1;
        jStat.gauss_quadrature = gauss_quadrature$1;
        jStat.hermite = hermite$1;
        jStat.lagrange = lagrange$1;
        jStat.optimize = optimize$1;
        jStat.richardson = richardson$1;
        jStat.romberg = romberg$1;
        jStat.rungekutta = rungekutta$1;
        jStat.simpson = simpson$1;
    }

    const DELAY_MS = 15;
    function attachWrappedProtoOps(jStat) {
        const proto = jStat.prototype;
        function add$1(arg, cb) {
            if (typeof cb === 'function') {
                return scheduleDeferred(this, cb, () => jStat(add(toRowMatrix(this), normalizeScalarOrData(arg, jStat))), DELAY_MS);
            }
            return jStat(add(toRowMatrix(this), normalizeScalarOrData(arg, jStat)));
        }
        function subtract$1(arg, cb) {
            if (typeof cb === 'function') {
                return scheduleDeferred(this, cb, () => jStat(subtract(toRowMatrix(this), normalizeScalarOrData(arg, jStat))), DELAY_MS);
            }
            return jStat(subtract(toRowMatrix(this), normalizeScalarOrData(arg, jStat)));
        }
        function pow$1(arg, cb) {
            if (typeof cb === 'function') {
                return scheduleDeferred(this, cb, () => jStat(pow(toRowMatrix(this), arg)), DELAY_MS);
            }
            return jStat(pow(toRowMatrix(this), arg));
        }
        function exp$1(_arg, cb) {
            if (typeof cb === 'function') {
                return scheduleDeferred(this, cb, () => jStat(exp(toRowMatrix(this))), DELAY_MS);
            }
            return jStat(exp(toRowMatrix(this)));
        }
        function log$1(_arg, cb) {
            if (typeof cb === 'function') {
                return scheduleDeferred(this, cb, () => jStat(log(toRowMatrix(this))), DELAY_MS);
            }
            return jStat(log(toRowMatrix(this)));
        }
        function abs$1(_arg, cb) {
            if (typeof cb === 'function') {
                return scheduleDeferred(this, cb, () => jStat(abs(toRowMatrix(this))), DELAY_MS);
            }
            return jStat(abs(toRowMatrix(this)));
        }
        proto.add = add$1;
        proto.subtract = subtract$1;
        proto.pow = pow$1;
        proto.exp = exp$1;
        proto.log = log$1;
        proto.abs = abs$1;
    }
    function attachScalarOrDataProtoOps(jStat) {
        const proto = jStat.prototype;
        function divide$1(arg, cb) {
            if (typeof cb === 'function') {
                return scheduleDeferred(this, cb, () => wrapScalarOrData(divide(toRowMatrix(this), normalizeScalarOrData(arg, jStat)), jStat), DELAY_MS);
            }
            return wrapScalarOrData(divide(toRowMatrix(this), normalizeScalarOrData(arg, jStat)), jStat);
        }
        function multiply$1(arg, cb) {
            if (typeof cb === 'function') {
                return scheduleDeferred(this, cb, () => wrapScalarOrData(multiply(toRowMatrix(this), normalizeScalarOrData(arg, jStat)), jStat), DELAY_MS);
            }
            return wrapScalarOrData(multiply(toRowMatrix(this), normalizeScalarOrData(arg, jStat)), jStat);
        }
        function dot$1(arg, cb) {
            if (typeof cb === 'function') {
                return scheduleDeferred(this, cb, () => wrapScalarOrData(dot(toRowMatrix(this), toPlainNumericData(arg, jStat)), jStat), DELAY_MS);
            }
            return wrapScalarOrData(dot(toRowMatrix(this), toPlainNumericData(arg, jStat)), jStat);
        }
        function norm$1(p, cb) {
            if (typeof cb === 'function') {
                return scheduleDeferred(this, cb, () => norm(toRowMatrix(this), p), DELAY_MS);
            }
            return norm(toRowMatrix(this), p);
        }
        function angle$1(arg, cb) {
            if (typeof cb === 'function') {
                return scheduleDeferred(this, cb, () => angle(toRowMatrix(this), toPlainNumericData(arg, jStat)), DELAY_MS);
            }
            return angle(toRowMatrix(this), toPlainNumericData(arg, jStat));
        }
        proto.divide = divide$1;
        proto.multiply = multiply$1;
        proto.dot = dot$1;
        proto.norm = norm$1;
        proto.angle = angle$1;
    }
    /**
     * Attaches all 11 linear-algebra arithmetic prototype methods to `jStat.prototype` (`REQ-015`).
     * Each method accepts an optional 2nd-argument callback scheduled via 15 ms `setTimeout`
     * returning `this`, and returns scalars directly while wrapping array/matrix outputs in `jStat`.
     */
    function attachLinalgPrototypeMethods(jStat) {
        attachWrappedProtoOps(jStat);
        attachScalarOrDataProtoOps(jStat);
    }

    /**
     * Attaches all 37 linear-algebra/numerical statics and 11 prototype arithmetic methods
     * onto a `jStat` facade builder target (`REQ-015`, `ADR-006`, `AC-02`, `AC-04`).
     */
    function attachLinalgMethods(jStat) {
        attachLinalgArithmeticStatics(jStat);
        attachLinalgDecompositionStatics(jStat);
        attachLinalgNumericalStatics(jStat);
        attachLinalgPrototypeMethods(jStat);
    }

    function isZScoreArrayArgs(args) {
        return isArray(args[1]);
    }
    function isZTestArrayArgs(args) {
        return isArray(args[1]);
    }
    function isTTestArrayArgs(args) {
        return isArray(args[1]);
    }
    function isAnovaFTestScoreArgs(args) {
        return typeof args[0] === 'number';
    }
    function isSingleMatrixArg(args) {
        if (args.length !== 1) {
            return false;
        }
        const first = args[0];
        return isArray(first) && (first.length === 0 || isArray(first[0]));
    }
    function normalizeAnovaGroups(args) {
        return isSingleMatrixArg(args) ? args[0] : args;
    }
    function constantGroupValue(group) {
        if (group.length === 0) {
            return undefined;
        }
        const first = group[0];
        if (!Number.isFinite(first)) {
            return undefined;
        }
        for (let i = 1; i < group.length; i += 1) {
            if (group[i] !== first) {
                return undefined;
            }
        }
        return first;
    }
    function anovaFScoreFromGroups(groups) {
        const groupCount = groups.length;
        const sample = [];
        for (let i = 0; i < groupCount; i += 1) {
            const group = groups[i];
            for (let j = 0; j < group.length; j += 1) {
                sample.push(group[j]);
            }
        }
        const grandConst = constantGroupValue(sample);
        const grandMean = grandConst === undefined ? mean(sample) : grandConst;
        let expVar = 0;
        let unexpVar = 0;
        for (let i = 0; i < groupCount; i += 1) {
            const group = groups[i];
            const groupConst = constantGroupValue(group);
            const groupMean = groupConst === undefined ? mean(group) : groupConst;
            expVar += group.length * Math.pow(groupMean - grandMean, 2);
            if (groupConst === undefined) {
                for (let j = 0; j < group.length; j += 1) {
                    unexpVar += Math.pow(group[j] - groupMean, 2);
                }
            }
        }
        expVar /= groupCount - 1;
        unexpVar /= sample.length - groupCount;
        return expVar / unexpVar;
    }
    function differenceOfProportionsZ(p1, n1, p2, n2) {
        if (p1 > 1 || p2 > 1 || p1 < 0 || p2 < 0) {
            throw new Error('Proportions should be between 0 and 1, inclusive');
        }
        const pooled = (p1 * n1 + p2 * n2) / (n1 + n2);
        const se = Math.sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n2));
        return (p1 - p2) / se;
    }
    function isWelchDofArrayArgs(args) {
        return args.length === 2 && isArray(args[0]) && isArray(args[1]);
    }
    function twoSampleStats(array1, array2) {
        const n1 = array1.length;
        const n2 = array2.length;
        if (n1 < 2 || n2 < 2) {
            return undefined;
        }
        let min1 = array1[0];
        let max1 = min1;
        if (!Number.isFinite(min1)) {
            return undefined;
        }
        for (let i = 1; i < n1; i += 1) {
            const v = array1[i];
            if (!Number.isFinite(v)) {
                return undefined;
            }
            if (v < min1) {
                min1 = v;
            }
            else if (v > max1) {
                max1 = v;
            }
        }
        let min2 = array2[0];
        let max2 = min2;
        if (!Number.isFinite(min2)) {
            return undefined;
        }
        for (let i = 1; i < n2; i += 1) {
            const v = array2[i];
            if (!Number.isFinite(v)) {
                return undefined;
            }
            if (v < min2) {
                min2 = v;
            }
            else if (v > max2) {
                max2 = v;
            }
        }
        if (min1 === max1 && min2 === max2) {
            return { meanDiff: 0, var1: 0, var2: 0, bothConstant: true, equalConstantMeans: min1 === min2 };
        }
        const maxSpan = Math.max(max1 - min1, max2 - min2);
        const step = Math.pow(2, 512);
        const scaleSteps = maxSpan < 1e-250 ? 2 : maxSpan < 1e-100 ? 1 : 0;
        const anchor1 = min1 > 0 ? min1 : max1 < 0 ? max1 : 0;
        const anchor2 = min2 > 0 ? min2 : max2 < 0 ? max2 : 0;
        let barDelta1 = 0;
        let var1 = 0;
        if (min1 !== max1) {
            let sum1 = 0;
            for (let i = 0; i < n1; i += 1) {
                const raw = array1[i] - anchor1;
                sum1 += scaleSteps === 0 ? raw : scaleSteps === 1 ? raw * step : raw * step * step;
            }
            barDelta1 = sum1 / n1;
            let sumSq1 = 0;
            for (let i = 0; i < n1; i += 1) {
                const raw = array1[i] - anchor1;
                const d = scaleSteps === 0 ? raw : scaleSteps === 1 ? raw * step : raw * step * step;
                const diff = d - barDelta1;
                sumSq1 += diff * diff;
            }
            var1 = sumSq1 / (n1 - 1);
        }
        let barDelta2 = 0;
        let var2 = 0;
        if (min2 !== max2) {
            let sum2 = 0;
            for (let i = 0; i < n2; i += 1) {
                const raw = array2[i] - anchor2;
                sum2 += scaleSteps === 0 ? raw : scaleSteps === 1 ? raw * step : raw * step * step;
            }
            barDelta2 = sum2 / n2;
            let sumSq2 = 0;
            for (let i = 0; i < n2; i += 1) {
                const raw = array2[i] - anchor2;
                const d = scaleSteps === 0 ? raw : scaleSteps === 1 ? raw * step : raw * step * step;
                const diff = d - barDelta2;
                sumSq2 += diff * diff;
            }
            var2 = sumSq2 / (n2 - 1);
        }
        if (!Number.isFinite(barDelta1) ||
            !Number.isFinite(barDelta2) ||
            !Number.isFinite(var1) ||
            !Number.isFinite(var2) ||
            var1 < 0 ||
            var2 < 0) {
            return undefined;
        }
        const rawAnchorDiff = anchor1 - anchor2;
        const anchorDiff = scaleSteps === 0
            ? rawAnchorDiff
            : scaleSteps === 1
                ? rawAnchorDiff * step
                : rawAnchorDiff * step * step;
        const meanDiff = anchorDiff + (barDelta1 - barDelta2);
        if (Number.isNaN(meanDiff)) {
            return undefined;
        }
        return { meanDiff, var1, var2, bothConstant: false, equalConstantMeans: false };
    }
    function welchDofFromRatios(r1, n1, r2, n2) {
        const v1 = r1 / n1;
        const v2 = r2 / n2;
        const sumV = v1 + v2;
        return (sumV * sumV) / ((v1 * v1) / (n1 - 1) + (v2 * v2) / (n2 - 1));
    }
    /**
     * Computes the signed z-score `(value - mean) / sd` from explicit parameters or from a data vector.
     * When given an array, `flag === true` uses the sample standard deviation; otherwise population `stdev`.
     */
    function zscore(...args) {
        if (isZScoreArrayArgs(args)) {
            return (args[0] - mean(args[1])) / stdev(args[1], args[2]);
        }
        return (args[0] - args[1]) / args[2];
    }
    /**
     * Computes the p-value of a one-sided (`sides === 1`) or two-sided (default) z-test from
     * `(zscore, sides?)`, `(value, mean, sd, sides?)`, or `(value, array, sides?, flag?)`.
     */
    function ztest(...args) {
        let z;
        let sides;
        if (isZTestArrayArgs(args)) {
            z = zscore(args[0], args[1], args[3]);
            sides = args[2];
        }
        else if (args.length === 3 || args.length === 4) {
            z = zscore(args[0], args[1], args[2]);
            sides = args[3];
        }
        else {
            z = args[0];
            sides = args[1];
        }
        const p = normalCdf(-Math.abs(z), 0, 1);
        return sides === 1 ? p : 2 * p;
    }
    /**
     * Computes the signed t-score `(value - mean) / (sd / Math.sqrt(n))` from explicit parameters
     * or from a data vector (using sample standard deviation `stdev(array, true)`).
     */
    function tscore(...args) {
        if (args.length === 4) {
            return (args[0] - args[1]) / (args[2] / Math.sqrt(args[3]));
        }
        return (args[0] - mean(args[1])) / (stdev(args[1], true) / Math.sqrt(args[1].length));
    }
    /**
     * Computes the p-value of a one-sided (`sides === 1`) or two-sided (default) Student's t-test
     * from `(tscore, n, sides?)`, `(value, array, sides?)`, or `(value, mean, sd, n, sides?)`
     * with `df = n - 1`.
     */
    function ttest(...args) {
        let t;
        let df;
        let sides;
        if (isTTestArrayArgs(args)) {
            t = Math.abs(tscore(args[0], args[1]));
            df = args[1].length - 1;
            sides = args[2];
        }
        else if (args.length === 4 || args.length === 5) {
            t = Math.abs(tscore(args[0], args[1], args[2], args[3]));
            df = args[3] - 1;
            sides = args[4];
        }
        else {
            t = Math.abs(args[0]);
            df = args[1] - 1;
            sides = args[2];
        }
        const p = studenttCdf(-t, df);
        return sides === 1 ? p : 2 * p;
    }
    /**
     * Computes the one-way ANOVA F-statistic for variadic group vectors or a single nested matrix of groups.
     */
    function anovafscore(...args) {
        return anovaFScoreFromGroups(normalizeAnovaGroups(args));
    }
    /**
     * Computes the upper-tail p-value of a one-way ANOVA F-test from `(fscore, df1, df2)`,
     * variadic group vectors, or a single nested matrix of groups.
     */
    function anovaftest(...args) {
        if (isAnovaFTestScoreArgs(args)) {
            return 1 - centralFCdf(args[0], args[1], args[2]);
        }
        const groups = normalizeAnovaGroups(args);
        const f = anovaFScoreFromGroups(groups);
        const df1 = groups.length - 1;
        let totalN = 0;
        for (let i = 0; i < groups.length; i += 1) {
            totalN += groups[i].length;
        }
        const df2 = totalN - df1 - 1;
        return 1 - centralFCdf(f, df1, df2);
    }
    /**
     * Computes the upper-tail F-test p-value `1 - centralFCdf(fscore, df1, df2)`.
     */
    function ftest(fscore, df1, df2) {
        return 1 - centralFCdf(fscore, df1, df2);
    }
    /**
     * Computes Tukey's studentized range statistic `q` from `(mean1, mean2, n1, n2, sd)` or
     * `(array1, array2, sd)`.
     */
    function qscore(...args) {
        let mean1;
        let mean2;
        let n1;
        let n2;
        let sd;
        if (args.length === 5) {
            mean1 = args[0];
            mean2 = args[1];
            n1 = args[2];
            n2 = args[3];
            sd = args[4];
        }
        else {
            const const1 = constantGroupValue(args[0]);
            const const2 = constantGroupValue(args[1]);
            mean1 = const1 === undefined ? mean(args[0]) : const1;
            mean2 = const2 === undefined ? mean(args[1]) : const2;
            n1 = args[0].length;
            n2 = args[1].length;
            sd = args[2];
        }
        return Math.abs(mean1 - mean2) / (sd * Math.sqrt((1 / n1 + 1 / n2) / 2));
    }
    /**
     * Computes the upper-tail Tukey studentized range p-value `1 - tukeyCdf(q, k, n - k)` from
     * `(qscore, n, k)`, `(array1, array2, sd, n, k)`, or `(mean1, mean2, n1, n2, sd, n, k)`.
     */
    function qtest(...args) {
        let q;
        let n;
        let k;
        if (args.length === 3) {
            q = args[0];
            n = args[1];
            k = args[2];
        }
        else if (args.length === 7) {
            q = qscore(args[0], args[1], args[2], args[3], args[4]);
            n = args[5];
            k = args[6];
        }
        else {
            q = qscore(args[0], args[1], args[2]);
            n = args[3];
            k = args[4];
        }
        if (Number.isNaN(q)) {
            return NaN;
        }
        return 1 - tukeyCdf(q, k, n - k);
    }
    /**
     * Performs Tukey's Honestly Significant Difference (HSD) test across all `k * (k - 1) / 2`
     * lexicographic group pairs `[[i, j], pValue]`.
     */
    function tukeyhsd(arrays) {
        const k = arrays.length;
        const means = [];
        let n = 0;
        let allConstant = k > 0;
        for (let i = 0; i < k; i += 1) {
            const group = arrays[i];
            const groupConst = constantGroupValue(group);
            if (groupConst === undefined) {
                allConstant = false;
                means.push(mean(group));
            }
            else {
                means.push(groupConst);
            }
            n += group.length;
        }
        const sd = allConstant ? 0 : pooledstdev(arrays);
        const results = [];
        for (let i = 0; i < k; i += 1) {
            for (let j = i + 1; j < k; j += 1) {
                const p = qtest(means[i], means[j], arrays[i].length, arrays[j].length, sd, n, k);
                results.push([[i, j], p]);
            }
        }
        return results;
    }
    /**
     * Computes a `(1 - alpha)` normal confidence interval `[low, high]` around `value` from
     * `(value, alpha, sd, n)` or `(value, alpha, array)` (using population `stdev(array)`).
     */
    function normalci(...args) {
        let change;
        if (args.length === 4) {
            change = Math.abs((normalInv(args[1] / 2, 0, 1) * args[2]) / Math.sqrt(args[3]));
        }
        else {
            change = Math.abs((normalInv(args[1] / 2, 0, 1) * stdev(args[2])) / Math.sqrt(args[2].length));
        }
        return [args[0] - change, args[0] + change];
    }
    /**
     * Computes a `(1 - alpha)` Student's t confidence interval `[low, high]` around `value` from
     * `(value, alpha, sd, n)` or `(value, alpha, array)` (using sample `stdev(array, true)` and `df = n - 1`).
     */
    function tci(...args) {
        let change;
        if (args.length === 4) {
            change = Math.abs((studenttInv(args[1] / 2, args[3] - 1) * args[2]) / Math.sqrt(args[3]));
        }
        else {
            change = Math.abs((studenttInv(args[1] / 2, args[2].length - 1) * stdev(args[2], true)) /
                Math.sqrt(args[2].length));
        }
        return [args[0] - change, args[0] + change];
    }
    /**
     * Returns `true` when `pvalue` is strictly less than significance level `alpha`.
     */
    function significant(pvalue, alpha) {
        return pvalue < alpha;
    }
    /**
     * Computes the one-sided p-value for a two-sample pooled z-test of difference of proportions.
     */
    function oneSidedDifferenceOfProportions(p1, n1, p2, n2) {
        return ztest(differenceOfProportionsZ(p1, n1, p2, n2), 1);
    }
    /**
     * Computes the two-sided p-value for a two-sample pooled z-test of difference of proportions.
     */
    function twoSidedDifferenceOfProportions(p1, n1, p2, n2) {
        return ztest(differenceOfProportionsZ(p1, n1, p2, n2), 2);
    }
    /**
     * Computes the exact unrounded Welch–Satterthwaite degrees of freedom from two data vectors
     * `(array1, array2)` or from summary statistics `(s1, n1, s2, n2)` (sample standard deviations
     * and sample sizes).
     */
    function welchDof(...args) {
        if (isWelchDofArrayArgs(args)) {
            const stats = twoSampleStats(args[0], args[1]);
            if (stats === undefined || stats.bothConstant) {
                return NaN;
            }
            const maxVar = Math.max(stats.var1, stats.var2);
            if (maxVar === 0) {
                return NaN;
            }
            return welchDofFromRatios(stats.var1 / maxVar, args[0].length, stats.var2 / maxVar, args[1].length);
        }
        const s1 = args[0];
        const n1 = args[1];
        const s2 = args[2];
        const n2 = args[3];
        if (!Number.isFinite(s1) ||
            !Number.isFinite(n1) ||
            !Number.isFinite(s2) ||
            !Number.isFinite(n2) ||
            s1 < 0 ||
            s2 < 0 ||
            n1 < 2 ||
            n2 < 2) {
            return NaN;
        }
        const maxS = Math.max(s1, s2);
        if (maxS === 0) {
            return NaN;
        }
        const q1 = s1 / maxS;
        const q2 = s2 / maxS;
        return welchDofFromRatios(q1 * q1, n1, q2 * q2, n2);
    }
    /**
     * Computes the p-value of Welch's unequal-variance two-sample t-test using exact unrounded
     * Welch–Satterthwaite degrees of freedom and cancellation-free Student's t tails.
     * `sides === 1` computes a one-sided p-value; otherwise defaults to two-sided (`sides = 2`).
     */
    function welchttest(array1, array2, sides) {
        const stats = twoSampleStats(array1, array2);
        if (stats === undefined) {
            return NaN;
        }
        if (stats.bothConstant) {
            return stats.equalConstantMeans ? 1 : 0;
        }
        const n1 = array1.length;
        const n2 = array2.length;
        const maxVar = Math.max(stats.var1, stats.var2);
        const df = welchDofFromRatios(stats.var1 / maxVar, n1, stats.var2 / maxVar, n2);
        const se = Math.sqrt(stats.var1 / n1 + stats.var2 / n2);
        const t = stats.meanDiff / se;
        const p = studenttSf(Math.abs(t), df);
        return sides === 1 ? p : 2 * p;
    }
    /**
     * Computes the p-value of a two-sample t-test for independent samples `array1` and `array2`.
     * Defaults to two-sided (`sides = 2`) Welch's unequal-variance test (`equalVar = false`);
     * pass `equalVar = true` for Student's pooled equal-variance two-sample t-test.
     */
    function ttest2(array1, array2, sides, equalVar) {
        if (equalVar !== true) {
            return welchttest(array1, array2, sides);
        }
        const stats = twoSampleStats(array1, array2);
        if (stats === undefined) {
            return NaN;
        }
        if (stats.bothConstant) {
            return stats.equalConstantMeans ? 1 : 0;
        }
        const n1 = array1.length;
        const n2 = array2.length;
        const df = n1 + n2 - 2;
        const sp2 = ((n1 - 1) * stats.var1 + (n2 - 1) * stats.var2) / df;
        const se = Math.sqrt(sp2 * (1 / n1 + 1 / n2));
        const t = stats.meanDiff / se;
        const p = studenttSf(Math.abs(t), df);
        return sides === 1 ? p : 2 * p;
    }

    /**
     * Returns `true` for plain arrays and `JStatInstance` values while rejecting scalar numbers
     * including `NaN` so multi-overload dispatch never misroutes scalar `NaN` into array branches.
     */
    function isVectorOrInstance(value, ctor) {
        return isArray(value) || isJStatInstance(value, ctor);
    }
    /**
     * Normalizes a grouped matrix (`number[][]`, `jStat([[...], [...]])`, or `[jStat([...]), ...]`)
     * into a plain 2D array of group vectors.
     */
    function normalizeGroupMatrix(value, ctor) {
        if (isJStatInstance(value, ctor)) {
            return toRowMatrix(value);
        }
        const rows = value;
        const out = [];
        for (let i = 0; i < rows.length; i += 1) {
            out.push(toPlainVector(rows[i], ctor));
        }
        return out;
    }
    /**
     * Normalizes variadic or nested ANOVA group arguments into a plain 2D `ReadonlyMatrix`.
     */
    function normalizeAnovaArgs(args, ctor) {
        if (args.length === 1) {
            const first = args[0];
            if (isJStatInstance(first, ctor)) {
                return toRowMatrix(first);
            }
            if (isArray(first) &&
                (first.length === 0 || isArray(first[0]) || isJStatInstance(first[0], ctor))) {
                return normalizeGroupMatrix(first, ctor);
            }
        }
        return normalizeGroupMatrix(args, ctor);
    }
    /**
     * Normalizes column-matrix or vector regression inputs (`ssr`, `sse`, `sst`) so 1-row `jStat`
     * vectors (`[[v0, v1, ...]]`) unwrap to 1D vectors while multi-row `n x 1` `jStat` matrices
     * remain 2D column matrices.
     */
    function toColumnOrVectorData(value, ctor) {
        if (isJStatInstance(value, ctor)) {
            if (value.length === 0) {
                return [];
            }
            return value.length === 1 ? value[0] : toRowMatrix(value);
        }
        return value;
    }
    /**
     * Normalizes `yAverage` arguments (`number`, `[mean]`, or runtime `JStatInstance`) for `ssr`/`sst`.
     */
    function toScalarOrVectorArg(value, ctor) {
        return isJStatInstance(value, ctor) ? toPlainVector(value, ctor) : value;
    }

    function attachZAndTStatics(jStat) {
        function zscore$1(value, arg1, arg2) {
            if (isVectorOrInstance(arg1, jStat)) {
                return zscore(value, toPlainVector(arg1, jStat), arg2);
            }
            return zscore(value, arg1, arg2);
        }
        function ztest$1(...args) {
            if (isVectorOrInstance(args[1], jStat)) {
                return ztest(args[0], toPlainVector(args[1], jStat), args[2], args[3]);
            }
            if (args.length === 3 || args.length === 4) {
                return ztest(args[0], args[1], args[2], args[3]);
            }
            return ztest(args[0], args[1]);
        }
        function tscore$1(...args) {
            if (args.length === 4) {
                return tscore(args[0], args[1], args[2], args[3]);
            }
            return tscore(args[0], toPlainVector(args[1], jStat));
        }
        function ttest$1(...args) {
            if (isVectorOrInstance(args[1], jStat)) {
                return ttest(args[0], toPlainVector(args[1], jStat), args[2]);
            }
            if (args.length === 4 || args.length === 5) {
                return ttest(args[0], args[1], args[2], args[3], args[4]);
            }
            return ttest(args[0], args[1], args[2]);
        }
        jStat.zscore = zscore$1;
        jStat.ztest = ztest$1;
        jStat.tscore = tscore$1;
        jStat.ttest = ttest$1;
    }
    function attachAnovaAndTukeyStatics(jStat) {
        function anovafscore$1(...args) {
            return anovafscore(normalizeAnovaArgs(args, jStat));
        }
        function anovaftest$1(...args) {
            if (typeof args[0] === 'number') {
                return anovaftest(args[0], args[1], args[2]);
            }
            return anovaftest(normalizeAnovaArgs(args, jStat));
        }
        function ftest$1(fscore, df1, df2) {
            return ftest(fscore, df1, df2);
        }
        function qscore$1(...args) {
            if (args.length === 5) {
                return qscore(args[0], args[1], args[2], args[3], args[4]);
            }
            return qscore(toPlainVector(args[0], jStat), toPlainVector(args[1], jStat), args[2]);
        }
        function qtest$1(...args) {
            if (args.length === 3) {
                return qtest(args[0], args[1], args[2]);
            }
            if (args.length === 7) {
                return qtest(args[0], args[1], args[2], args[3], args[4], args[5], args[6]);
            }
            return qtest(toPlainVector(args[0], jStat), toPlainVector(args[1], jStat), args[2], args[3], args[4]);
        }
        function tukeyhsd$1(arrays) {
            return tukeyhsd(normalizeGroupMatrix(arrays, jStat));
        }
        jStat.anovafscore = anovafscore$1;
        jStat.anovaftest = anovaftest$1;
        jStat.ftest = ftest$1;
        jStat.qscore = qscore$1;
        jStat.qtest = qtest$1;
        jStat.tukeyhsd = tukeyhsd$1;
    }
    function attachIntervalStatics(jStat) {
        function normalci$1(...args) {
            if (args.length === 4) {
                return normalci(args[0], args[1], args[2], args[3]);
            }
            return normalci(args[0], args[1], toPlainVector(args[2], jStat));
        }
        function tci$1(...args) {
            if (args.length === 4) {
                return tci(args[0], args[1], args[2], args[3]);
            }
            return tci(args[0], args[1], toPlainVector(args[2], jStat));
        }
        function significant$1(pvalue, alpha) {
            return significant(pvalue, alpha);
        }
        jStat.normalci = normalci$1;
        jStat.tci = tci$1;
        jStat.significant = significant$1;
    }
    function attachTwoSampleTStatics(jStat) {
        function welchDof$1(...args) {
            if (args.length === 2 &&
                isVectorOrInstance(args[0], jStat) &&
                isVectorOrInstance(args[1], jStat)) {
                return welchDof(toPlainVector(args[0], jStat), toPlainVector(args[1], jStat));
            }
            return welchDof(args[0], args[1], args[2], args[3]);
        }
        function welchttest$1(array1, array2, sides) {
            return welchttest(toPlainVector(array1, jStat), toPlainVector(array2, jStat), sides);
        }
        function ttest2$1(array1, array2, sides, equalVar) {
            return ttest2(toPlainVector(array1, jStat), toPlainVector(array2, jStat), sides, equalVar);
        }
        jStat.welchDof = welchDof$1;
        jStat.welchttest = welchttest$1;
        jStat.ttest2 = ttest2$1;
    }
    /**
     * Attaches all 16 static hypothesis-testing and confidence-interval functions to `jStat`
     * (`REQ-016`, M09 `#256`/`#265`).
     */
    function attachHypothesisStatics(jStat) {
        attachZAndTStatics(jStat);
        attachTwoSampleTStatics(jStat);
        attachAnovaAndTukeyStatics(jStat);
        attachIntervalStatics(jStat);
    }

    function computeInstanceZScore(inst, value, flag) {
        if (inst.length === 0) {
            return NaN;
        }
        if (inst.length === 1) {
            const row = inst[0];
            return (value - mean(row)) / stdev(row, flag);
        }
        const firstRow = inst[0];
        if (!Array.isArray(firstRow) || firstRow.length !== 1) {
            return NaN;
        }
        const values = flattenInstance(inst);
        return (value - mean(values)) / stdev(values);
    }
    function computeInstanceTScore(inst, value) {
        if (inst.length === 0) {
            return undefined;
        }
        const colCount = cols(toRowMatrix(inst));
        if (inst.length === 1) {
            const row = inst[0];
            const t = (value - mean(row)) / (stdev(row, true) / Math.sqrt(colCount));
            return { t, colCount };
        }
        const firstRow = inst[0];
        if (!Array.isArray(firstRow) || firstRow.length !== 1) {
            return undefined;
        }
        const values = flattenInstance(inst);
        const t = (value - mean(values)) / (stdev(values) / Math.sqrt(colCount));
        return { t, colCount };
    }
    /**
     * Attaches all 11 hypothesis-testing and confidence-interval prototype methods onto
     * `jStat.prototype`, including the v2 enumerable `anovaftest` alias (`REQ-016`, `REQ-031`).
     * Uses direct `src/core/` imports to stay 100% independent of Wave 2 sibling tickets.
     */
    function attachHypothesisPrototypeMethods(jStat) {
        const proto = jStat.prototype;
        function zscore(value, flag) {
            return computeInstanceZScore(this, value, flag);
        }
        function ztest$1(value, sides, flag) {
            return ztest(computeInstanceZScore(this, value, flag), sides);
        }
        function tscore(value) {
            const result = computeInstanceTScore(this, value);
            return result === undefined ? NaN : result.t;
        }
        function ttest$1(value, sides) {
            const result = computeInstanceTScore(this, value);
            return result === undefined ? NaN : ttest(result.t, result.colCount, sides);
        }
        function anovafscore$1() {
            return anovafscore(toRowMatrix(this));
        }
        function anovaftes() {
            return anovaftest(toRowMatrix(this));
        }
        function normalci$1(value, alpha) {
            return normalci(value, alpha, this.toArray());
        }
        function tci$1(value, alpha) {
            return tci(value, alpha, this.toArray());
        }
        function oneSidedDifferenceOfProportions$1(p1, n1, p2, n2) {
            return oneSidedDifferenceOfProportions(p1, n1, p2, n2);
        }
        function twoSidedDifferenceOfProportions$1(p1, n1, p2, n2) {
            return twoSidedDifferenceOfProportions(p1, n1, p2, n2);
        }
        proto.zscore = zscore;
        proto.ztest = ztest$1;
        proto.tscore = tscore;
        proto.ttest = ttest$1;
        proto.anovafscore = anovafscore$1;
        proto.anovaftes = anovaftes;
        proto.anovaftest = anovaftes;
        proto.normalci = normalci$1;
        proto.tci = tci$1;
        proto.oneSidedDifferenceOfProportions = oneSidedDifferenceOfProportions$1;
        proto.twoSidedDifferenceOfProportions = twoSidedDifferenceOfProportions$1;
    }

    function multiplyMatrixVector(exog, coef) {
        const rowCount = exog.length;
        const colCount = coef.length;
        const out = [];
        for (let i = 0; i < rowCount; i += 1) {
            const row = exog[i];
            let acc = 0;
            for (let j = 0; j < colCount; j += 1) {
                acc += row[j] * coef[j];
            }
            out.push(acc);
        }
        return out;
    }
    function subtractVectors(left, right) {
        const len = left.length;
        const out = [];
        for (let i = 0; i < len; i += 1) {
            out.push(left[i] - right[i]);
        }
        return out;
    }
    function fitOlsCore(endog, exog) {
        const nobs = endog.length;
        const df_model = exog[0].length - 1;
        const df_resid = nobs - df_model - 1;
        const coef = lstsq(exog, endog);
        const predict = multiplyMatrixVector(exog, coef);
        const resid = subtractVectors(endog, predict);
        const ybar = mean(endog);
        const sseTerms = [];
        const ssrTerms = [];
        for (let i = 0; i < nobs; i += 1) {
            const explainedDiff = predict[i] - ybar;
            sseTerms.push(explainedDiff * explainedDiff);
            const residual = resid[i];
            ssrTerms.push(residual * residual);
        }
        // Lock 1.x convention: SSE = explained SS, SSR = residual SS, SST = SSE + SSR.
        // Defining SST = SSE + SSR is also required by subRegress for constant intercept columns.
        const SSE = sum(sseTerms);
        const SSR = sum(ssrTerms);
        const SST = SSE + SSR;
        const R2 = SSE / SST;
        return {
            nobs,
            df_model,
            df_resid,
            coef,
            predict,
            resid,
            ybar,
            SST,
            SSE,
            SSR,
            R2,
        };
    }
    function subRegress(exog) {
        const varCount = exog[0].length;
        const models = [];
        for (let endogIndex = 0; endogIndex < varCount; endogIndex += 1) {
            const exogIndices = [];
            for (let i = 0; i < varCount; i += 1) {
                if (i !== endogIndex) {
                    exogIndices.push(i);
                }
            }
            const subEndog = cola(exog, endogIndex);
            const subExog = col(exog, exogIndices);
            models.push(fitOlsCore(subEndog, subExog));
        }
        return models;
    }
    function computeTTest(exog, core) {
        const subModels = subRegress(exog);
        const sigmaHat = Math.sqrt(core.SSR / core.df_resid);
        const crit = studenttInv(0.975, core.df_resid);
        const se = [];
        const t = [];
        const p = [];
        const interval95 = [];
        for (let j = 0; j < core.coef.length; j += 1) {
            const sub = subModels[j];
            const seVal = sigmaHat / Math.sqrt(sub.SSR);
            const coefVal = core.coef[j];
            const tVal = coefVal / seVal;
            const pVal = Number.isFinite(tVal) ? 2 * studenttSf(Math.abs(tVal), core.df_resid) : NaN;
            const halfWidth = crit * seVal;
            se.push(seVal);
            t.push(tVal);
            p.push(pVal);
            interval95.push([coefVal - halfWidth, coefVal + halfWidth]);
        }
        return {
            se,
            t,
            p,
            sigmaHat,
            interval95,
        };
    }
    function computeFTest(core) {
        const msModel = core.SSE / core.df_model;
        const msResid = core.SSR / core.df_resid;
        const F_statistic = msModel / msResid;
        const pvalue = Number.isFinite(F_statistic)
            ? centralFSfDirect(F_statistic, core.df_model, core.df_resid)
            : NaN;
        return {
            F_statistic,
            pvalue,
        };
    }
    /**
     * Fits an Ordinary Least Squares (OLS) linear regression model of `endog` on design matrix `exog`
     * without mutating inputs. The caller must include any desired intercept column in `exog`.
     */
    function ols(endog, exog) {
        const core = fitOlsCore(endog, exog);
        const t = computeTTest(exog, core);
        const f = computeFTest(core);
        const adjust_R2 = 1 - (core.SSR / core.SST) * ((core.nobs - 1) / core.df_resid);
        return {
            exog: copy(exog),
            endog: endog.slice(),
            nobs: core.nobs,
            df_model: core.df_model,
            df_resid: core.df_resid,
            coef: core.coef,
            predict: core.predict,
            resid: core.resid,
            ybar: core.ybar,
            SST: core.SST,
            SSE: core.SSE,
            SSR: core.SSR,
            R2: core.R2,
            t,
            f,
            adjust_R2,
        };
    }

    function isReadonlyVector(value) {
        return isArray(value);
    }
    function isReadonlyMatrix(value) {
        return value.length > 0 && isArray(value[0]);
    }
    function transpose2D(mat) {
        const rowCount = mat.length;
        if (rowCount === 0) {
            return [];
        }
        const colCount = mat[0].length;
        if (colCount === 0) {
            return [];
        }
        const result = [];
        for (let c = 0; c < colCount; c += 1) {
            const outRow = [];
            for (let r = 0; r < rowCount; r += 1) {
                outRow.push(mat[r][c]);
            }
            result.push(outRow);
        }
        return result;
    }
    function extractColumnValues(data) {
        const values = [];
        if (isReadonlyMatrix(data)) {
            for (let i = 0; i < data.length; i += 1) {
                values.push(data[i][0]);
            }
            return values;
        }
        for (let i = 0; i < data.length; i += 1) {
            values.push(data[i]);
        }
        return values;
    }
    function extractScalar(value) {
        if (isReadonlyVector(value)) {
            return value.length > 0 ? value[0] : NaN;
        }
        return value;
    }
    function regressWithInv(covar, X, Y) {
        const xtransp = transpose2D(X);
        const next = matrixmult(covar, xtransp);
        if (next === undefined) {
            return [];
        }
        const beta = matrixmult(next, Y);
        return beta === undefined ? [] : beta;
    }
    /**
     * Prepends a leading intercept `1` to each variadic observation (scalar or vector row),
     * returning an `n x (1 + k)` plain 2D design matrix without mutating inputs.
     */
    function buildxmatrix(...rows) {
        return builddxmatrix(rows);
    }
    /**
     * Prepends a leading intercept `1` to each observation in an array of scalar or vector rows,
     * returning an `n x (1 + k)` plain 2D design matrix without mutating inputs.
     */
    function builddxmatrix(rows) {
        const result = [];
        for (let i = 0; i < rows.length; i += 1) {
            const row = rows[i];
            const outRow = [1];
            if (isReadonlyVector(row)) {
                for (let j = 0; j < row.length; j += 1) {
                    outRow.push(row[j]);
                }
            }
            else {
                outRow.push(row);
            }
            result.push(outRow);
        }
        return result;
    }
    /**
     * Prepends a leading intercept `1` to each row of an existing 2D matrix without mutating the input.
     */
    function buildjxmatrix(mat) {
        return builddxmatrix(mat);
    }
    /**
     * Converts a 1D response vector into an `n x 1` column matrix (always 2D, even when `n === 1`).
     */
    function buildymatrix(array) {
        const result = [];
        for (let i = 0; i < array.length; i += 1) {
            result.push([array[i]]);
        }
        return result;
    }
    /**
     * Converts a 1D response vector to an `n x 1` column matrix, or transposes a 2D matrix to
     * `cols x rows`, always returning a 2D `Matrix` without unwrapping single-row results.
     */
    function buildjymatrix(mat) {
        if (mat.length === 0) {
            return [];
        }
        if (isReadonlyMatrix(mat)) {
            return transpose2D(mat);
        }
        return buildymatrix(mat);
    }
    /**
     * Computes the 2D matrix product `A * B` directly on plain matrices without inner-loop
     * re-allocations (REQ-030), returning `undefined` when operands are empty or shape-incompatible.
     */
    function matrixmult(A, B) {
        if (A.length === 0 || B.length === 0 || A[0].length !== B.length) {
            return undefined;
        }
        const aRows = A.length;
        const inner = A[0].length;
        const bCols = B[0].length;
        const result = [];
        for (let i = 0; i < aRows; i += 1) {
            const rowA = A[i];
            const outRow = [];
            for (let j = 0; j < bCols; j += 1) {
                let sum = 0;
                for (let k = 0; k < inner; k += 1) {
                    sum += rowA[k] * B[k][j];
                }
                outRow.push(sum);
            }
            result.push(outRow);
        }
        return result;
    }
    /**
     * Subtracts equal-shape matrices element-wise (`A[i][j] - B[i][j]`), returning a fresh `Matrix`.
     */
    function matrixsubtract(A, B) {
        const result = [];
        for (let i = 0; i < A.length; i += 1) {
            const rowA = A[i];
            const rowB = B[i];
            const outRow = [];
            for (let j = 0; j < rowA.length; j += 1) {
                outRow.push(rowA[j] - rowB[j]);
            }
            result.push(outRow);
        }
        return result;
    }
    /**
     * Computes the Gram matrix `X^T * X` using a 2D-preserving transpose (safe for 1-column `X`).
     */
    function xtranspx(X) {
        const product = matrixmult(transpose2D(X), X);
        return product === undefined ? [] : product;
    }
    /**
     * Computes the inverse Gram matrix `(X^T * X)^(-1)`.
     */
    function xtranspxinv(X) {
        return inv(xtranspx(X));
    }
    /**
     * Computes OLS regression coefficients `(X^T * X)^(-1) * X^T * Y` as a `p x 1` matrix.
     */
    function regress(X, Y) {
        return regressWithInv(xtranspxinv(X), X, Y);
    }
    /**
     * Computes fitted response values `X * beta` as an `n x 1` matrix.
     */
    function jMatYBar(X, beta) {
        const product = matrixmult(X, beta);
        return product === undefined ? [] : product;
    }
    /**
     * Computes residual values `Y - yBar` as an `n x 1` matrix.
     */
    function residuals(Y, yBar) {
        return matrixsubtract(Y, yBar);
    }
    /**
     * Computes the regression (explained) sum of squares `sum((yBar_i - yAverage)^2)`,
     * accepting `n x 1` matrix or 1D vector `yBar` and scalar or 1-element `[mean]` `yAverage`.
     */
    function ssr(yBar, yAverage) {
        const fitted = extractColumnValues(yBar);
        const avg = extractScalar(yAverage);
        let total = 0;
        for (let i = 0; i < fitted.length; i += 1) {
            const diff = fitted[i] - avg;
            total += diff * diff;
        }
        return total;
    }
    /**
     * Computes the residual (error) sum of squares `sum((Y_i - yBar_i)^2)`,
     * accepting `n x 1` matrix or 1D vector inputs for `Y` and `yBar`.
     */
    function sse(Y, yBar) {
        const actual = extractColumnValues(Y);
        const fitted = extractColumnValues(yBar);
        let total = 0;
        for (let i = 0; i < actual.length; i += 1) {
            const diff = actual[i] - fitted[i];
            total += diff * diff;
        }
        return total;
    }
    /**
     * Computes the total sum of squares `sum((Y_i - yAverage)^2)`,
     * accepting `n x 1` matrix or 1D vector `Y` and scalar or 1-element `[mean]` `yAverage`.
     */
    function sst(Y, yAverage) {
        const actual = extractColumnValues(Y);
        const avg = extractScalar(yAverage);
        let total = 0;
        for (let i = 0; i < actual.length; i += 1) {
            const diff = actual[i] - avg;
            total += diff * diff;
        }
        return total;
    }
    /**
     * Fits OLS regression on design matrix `X` (`n x p`) and response column `Y` (`n x 1`),
     * returning fitted values, ANOVA table, coefficients, and per-coefficient t-test statistics
     * using residual degrees of freedom `df = n - p` (REQ-030 / AC-05).
     */
    function regresst(X, Y, sides) {
        const covar = xtranspxinv(X);
        const beta = regressWithInv(covar, X, Y);
        const yBar = jMatYBar(X, beta);
        const yAverage = mean(extractColumnValues(Y));
        const resid = residuals(Y, yBar);
        const n = Y.length;
        const p = X.length > 0 ? X[0].length : 0;
        const dfModel = p - 1;
        const dfResid = n - p;
        const dfTotal = n - 1;
        const ssrVal = ssr(yBar, yAverage);
        const msr = ssrVal / dfModel;
        const sseVal = sse(Y, yBar);
        const mse = sseVal / dfResid;
        const sstVal = sst(Y, yAverage);
        const mst = sstVal / dfTotal;
        const rawR2 = 1 - sseVal / sstVal;
        const r2 = rawR2 < 0 ? 0 : rawR2;
        const fratio = msr / mse;
        const pvalue = anovaftest(fratio, dfModel, dfResid);
        const rmse = Math.sqrt(mse);
        const rawR2Adj = 1 - mse / mst;
        const r2adj = rawR2Adj < 0 ? 0 : rawR2Adj;
        const stats = [];
        for (let i = 0; i < beta.length; i += 1) {
            const coef = beta[i][0];
            const se = Math.sqrt(mse * Math.abs(covar[i][i]));
            const absT = Math.abs(coef / se);
            const pVal = dfResid > 0 && absT === Infinity ? 0 : ttest(absT, dfResid + 1, sides);
            stats.push([[coef], se, absT, pVal]);
        }
        const anova = {
            residuals: resid,
            ssr: ssrVal,
            msr,
            sse: sseVal,
            mse,
            sst: sstVal,
            mst,
            r2,
            fratio,
            pvalue,
            rmse,
            r2adj,
        };
        return {
            yBar,
            anova,
            stats,
            regress: beta,
        };
    }

    function normalizeDesignRows(rows, ctor) {
        const source = isJStatInstance(rows, ctor) ? toRowMatrix(rows) : rows;
        const normalized = [];
        for (let i = 0; i < source.length; i += 1) {
            const item = source[i];
            normalized.push(typeof item === 'number' ? item : toPlainVector(item, ctor));
        }
        return normalized;
    }
    function attachModelsAndMatrixBuilders(jStat) {
        function ols$1(endog, exog) {
            return ols(toPlainVector(endog, jStat), toPlainNumericData(exog, jStat));
        }
        function buildxmatrix$1(...rows) {
            return jStat(buildxmatrix(...normalizeDesignRows(rows, jStat)));
        }
        function builddxmatrix$1(rows) {
            return jStat(builddxmatrix(normalizeDesignRows(rows, jStat)));
        }
        function buildjxmatrix$1(jMat) {
            return jStat(buildjxmatrix(toPlainNumericData(jMat, jStat)));
        }
        function buildymatrix$1(array) {
            return jStat(buildymatrix(toPlainVector(array, jStat)));
        }
        function buildjymatrix$1(jMat) {
            return jStat(buildjymatrix(toPlainNumericData(jMat, jStat)));
        }
        function matrixmult$1(A, B) {
            const result = matrixmult(toPlainNumericData(A, jStat), toPlainNumericData(B, jStat));
            return result === undefined ? undefined : jStat(result);
        }
        function matrixsubtract$1(A, B) {
            return jStat(matrixsubtract(toPlainNumericData(A, jStat), toPlainNumericData(B, jStat)));
        }
        jStat.models = { ols: ols$1 };
        jStat.buildxmatrix = buildxmatrix$1;
        jStat.builddxmatrix = builddxmatrix$1;
        jStat.buildjxmatrix = buildjxmatrix$1;
        jStat.buildymatrix = buildymatrix$1;
        jStat.buildjymatrix = buildjymatrix$1;
        jStat.matrixmult = matrixmult$1;
        jStat.matrixsubtract = matrixsubtract$1;
    }
    function attachRegressionFitStatics(jStat) {
        function xtranspx$1(jMatX) {
            return jStat(xtranspx(toPlainNumericData(jMatX, jStat)));
        }
        function xtranspxinv$1(jMatX) {
            return xtranspxinv(toPlainNumericData(jMatX, jStat));
        }
        function regress$1(jMatX, jMatY) {
            return jStat(regress(toPlainNumericData(jMatX, jStat), toPlainNumericData(jMatY, jStat)));
        }
        function regresst$1(jMatX, jMatY, sides) {
            const res = regresst(toPlainNumericData(jMatX, jStat), toPlainNumericData(jMatY, jStat), sides);
            return {
                yBar: jStat(res.yBar),
                anova: {
                    residuals: jStat(res.anova.residuals),
                    ssr: res.anova.ssr,
                    msr: res.anova.msr,
                    sse: res.anova.sse,
                    mse: res.anova.mse,
                    sst: res.anova.sst,
                    mst: res.anova.mst,
                    r2: res.anova.r2,
                    fratio: res.anova.fratio,
                    pvalue: res.anova.pvalue,
                    rmse: res.anova.rmse,
                    r2adj: res.anova.r2adj,
                },
                stats: res.stats,
                regress: jStat(res.regress),
            };
        }
        function jMatYBar$1(jMatX, beta) {
            return jStat(jMatYBar(toPlainNumericData(jMatX, jStat), toPlainNumericData(beta, jStat)));
        }
        function residuals$1(jMatY, jMatYBarVal) {
            return jStat(residuals(toPlainNumericData(jMatY, jStat), toPlainNumericData(jMatYBarVal, jStat)));
        }
        function ssr$1(jMatYBarVal, yAverage) {
            return ssr(toColumnOrVectorData(jMatYBarVal, jStat), toScalarOrVectorArg(yAverage, jStat));
        }
        function sse$1(jMatY, jMatYBarVal) {
            return sse(toColumnOrVectorData(jMatY, jStat), toColumnOrVectorData(jMatYBarVal, jStat));
        }
        function sst$1(jMatY, yAverage) {
            return sst(toColumnOrVectorData(jMatY, jStat), toScalarOrVectorArg(yAverage, jStat));
        }
        jStat.xtranspx = xtranspx$1;
        jStat.xtranspxinv = xtranspxinv$1;
        jStat.regress = regress$1;
        jStat.regresst = regresst$1;
        jStat.jMatYBar = jMatYBar$1;
        jStat.residuals = residuals$1;
        jStat.ssr = ssr$1;
        jStat.sse = sse$1;
        jStat.sst = sst$1;
    }
    /**
     * Attaches `jStat.models = { ols }` and all 16 regression statics onto `jStat`
     * (`REQ-017`, `AC-05`).
     */
    function attachModelsAndRegression(jStat) {
        attachModelsAndMatrixBuilders(jStat);
        attachRegressionFitStatics(jStat);
    }

    /**
     * Attaches all 13 hypothesis-test statics, 11 prototype wrappers (including v2 enumerable
     * `anovaftest` alias), `jStat.models = { ols }`, and all 16 regression statics onto a `jStat`
     * facade builder target (`REQ-016`, `REQ-017`, `REQ-031`, `AC-05`).
     */
    function attachInferenceMethods(jStat) {
        attachHypothesisStatics(jStat);
        attachHypothesisPrototypeMethods(jStat);
        attachModelsAndRegression(jStat);
    }

    /**
     * Constructs a fresh, isolated v2 `jStat` facade with all 181 static keys, all 104 v2
     * enumerable prototype keys (including `anovaftest`), `utils` (5), `models` (1), and all
     * 23 distributions (`REQ-009`, `REQ-010`, `REQ-018`, `REQ-038`, `REQ-039`, `AC-07`, `AC-08`).
     */
    function createJStatFacade() {
        const base = createBaseJStat();
        attachMatrixMethods(base);
        attachVectorMethods(base);
        attachDistributions(base);
        attachLinalgMethods(base);
        attachInferenceMethods(base);
        return base;
    }
    const jStat = /*#__PURE__*/ createJStatFacade();

    return jStat;

}));
//# sourceMappingURL=jstat.js.map
