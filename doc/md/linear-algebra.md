## Linear Algebra

## Instance Functionality

### add( arg )

Adds value to all entries.

    jStat([[1,2,3]]).add( 2 ) === [[3,4,5]];

### subtract( arg )

Subtracts `arg` (scalar or array/matrix) from all entries. In jStat 2.0, `NaN` operands, `Infinity - Infinity`, and missing or shape-mismatched entries propagate `NaN` without coercing to `0`.

    jStat([[4,5,6]]).subtract( 2 ) // => [[2,3,4]]

### divide( arg )

Divides all entries by value.

    jStat([[2,4,6]]).divide( 2 ) === [[1,2,3]];

### multiply( arg )

Multiplies all entries by value.

    jStat([[1,2,3]]).multiply( 2 ) === [[2,4,6]];

### dot( arg )

Takes dot product.

### pow( arg )

Raises all entries by value.

    jStat([[1,2,3]]).pow( 2 ) === [[1,4,9]];

### exp()

Exponentiates all entries.

    jStat([[0,1]]).exp() === [[1, 2.718281828459045]]

### log()

Returns the natural logarithm of all entries.

    jStat([[1, 2.718281828459045]]).log() === [[0,1]];

### abs()

Returns the absolute values of all entries.

    jStat([[1,-2,-3]]).abs() === [[1,2,3]];

### norm()

Computes the norm of a vector. Note that if a matrix is passed, then the
first row of the matrix will be used as a vector for `norm()`.

### angle( arg )

Computes the angle between two vectors. Note that if a matrix is passed, then
the first row of the matrix will be used as the vector for `angle()`.

## Static Functionality

### add( arr, arg )

Adds `arg` to all entries of `arr` array.

### subtract( arr, arg )

Subtracts scalar or element-wise vector/matrix `arg` from `arr` without mutating inputs. Preserves `NaN` for `NaN` operands, `Infinity - Infinity`, and missing or shape-mismatched entries (removing 1.x's `|| 0` coercion).

    jStat.subtract([NaN], [1]) // => [NaN]
    jStat.subtract([1, 2, 3], [1]) // => [0, NaN, NaN]

### divide( arr, arg )

Divides all entries of the `arr` array by `arg`.

### multiply( arr, arg )

Multiplies all entries of the `arr` array by `arg`.

### dot( arr1, arr2 )

Takes the dot product of the `arr1` and `arr2` arrays.

### outer( A, B )

Takes the outer product of the `A` and `B` arrays.

    outer([1,2,3],[4,5,6]) === [[4,5,6],[8,10,12],[12,15,18]]

### pow( arr, arg )

Raises all entries of the `arr` array to the power of `arg`.

### exp( arr )

Exponentiates all entries in the `arr` array.

### log( arr )

Returns the natural logarithm of all entries in the `arr` array

### abs( arr )

Returns the absolute values of all entries in the `arr` array

### norm( arr )

Computes the norm of the `arr` vector.

### angle( arr1, arr2 )

Computes the angle between the `arr1` and `arr2` vectors.

### aug( A, B )

Augments matrix `A` by matrix `B`. Note that this method returns a plain matrix,
not a jStat object.

### det( A )

Calculates the determinant of square matrix `A` in `O(n^3)` time using Gaussian elimination with `Math.abs` partial pivoting (without mutating `A`), efficiently handling 20x20+ matrices and returning the scalar entry for 1x1 matrices (`jStat.det([[5]]) === 5`).

### inv( A )

Returns the inverse of the matrix `A`.

### gauss_elimination( A, B )

Solves the linear system `Ax = B` by Gaussian elimination with absolute-value partial pivoting (`Math.abs`) and back-substitution without mutating inputs, properly handling negative diagonal pivots. Pass `B` as an `n x 1` column matrix (for example `[[87], [12], [0]]`); the solution is returned as a 1D array of length `n`.

Example solving a linear system `Ax = B` with `gauss_elimination`, `lstsq`, and `gauss_jordan`:

    var A = [[11, -1, 0], [-1, 12, -1], [0, -1, 11]],
        B = [[87], [12], [0]];

    jStat.gauss_elimination( A, B );
    // -> [8.062237762237762, 1.6846153846153848, 0.15314685314685314]

    jStat.lstsq( A, B );
    // -> [[8.062237762237762], [1.684615384615385], [0.1531468531468532]]

    jStat.gauss_jordan( A, B ).map( function( row ) { return row[row.length - 1]; });
    // -> [8.062237762237762, 1.6846153846153848, 0.15314685314685314]

### gauss_jordan( A, B )

Performs Gauss-Jordan Elimination on matrix `A` augmented by matrix `B`.

### lu( A )

Perform the LU decomposition on matrix `A`.

`A` -> `[L,U]`

st.

`A = LU`

`L` is lower triangular matrix.

`U` is upper triangular matrix.

### cholesky( A )

Performs the Cholesky decomposition on matrix `A`.

`A` -> `T`

st.

`A = TT'`

`T` is lower triangular matrix.

### gauss_jacobi( A, b, x, r )

Solves the linear system `Ax = b` using the Gauss-Jacobi method with an initial guess of `r`.

### gauss_seidel( A, b, x, r )

Solves the linear system `Ax = b` using the Gauss-Seidel method with an initial guess of `r`.

### SOR( A, b, x, r, w )

Solves the linear system `Ax = b` using the sucessive over-relaxation method with an initial guess of `r` and parameter `w` (omega).

### householder( A )

Reduces a real symmetric matrix `A` to symmetric tridiagonal form via orthogonal Householder similarity transformations (`P * A * P`), preserving symmetry and trace without mutating `A`.

### QR( A )

Performs the thin Modified Gram-Schmidt QR decomposition on matrix `A`.

`A` -> `[Q,R]`

`Q` has orthonormal columns.

`R` is upper triangular.

### lstsq( A, b )

Solves least squard problem for Ax=b as QR decomposition way.

If `b` is of the `[[b1], [b2], [b3]]` form, the method will return an array of the `[[x1], [x2], [x3]]` form solution.

Otherwise, if `b` is of the  `[b1, b2, b3]` form, the method will return an array of the `[x1,x2,x3]` form solution.




### jacobi()

### rungekutta()

Solves the initial-value ODE `u'(t) = f(t, u)` starting at `(t_j, u_j)` with step size `h` while `t <= p` using 2nd-order (`order === 2`) or 4th-order (`order === 4`) Runge-Kutta stepping. Throws `RangeError` if `h` is not finite and positive.

On the `jStat` facade, `rungekutta` keeps the 1.x 6-argument signature:

    jStat.rungekutta( f, h, p, t_j, u_j, order )

When imported as a pure-core ESM named export (`ADR-006`), `rungekutta` accepts a single `RungeKuttaOptions` object `{ f, h, p, t0, u0, order }`:

    import { rungekutta } from 'jstat';

    rungekutta({
        f: ( t, u ) => -2 * t * u,
        h: 0.0625,
        p: 0.9375,
        t0: 0,
        u0: 1,
        order: 4
    }) // ≈ Math.exp(-1)

### romberg()

### richardson()

### simpson()

### hermite()

### lagrange()

### cubic_spline()

**cubic_spline( X, F, value )**

Evaluates the natural cubic spline (`c_0 = c_{n-1} = 0`) through ascending knots `(X[i], F[i])` at `value` using an `O(n)` Thomas tridiagonal solve without mutating inputs (`ADR-004`).

    jStat.cubic_spline([0, 1, 2], [0, 1, 0], 0.5) === 0.6875

### gauss_quadrature()

**gauss_quadrature( f, a, b, n )**

Integrates scalar integrand `f(x)` over `[a, b]` using `n`-point Gauss-Legendre numerical quadrature (exact for polynomials of degree `<= 2n - 1`). Throws `RangeError` if `n` is not an integer `>= 1`.

    jStat.gauss_quadrature( function( x ) { return x * x; }, 0, 1, 3 ) // ≈ 1 / 3

### PCA()
