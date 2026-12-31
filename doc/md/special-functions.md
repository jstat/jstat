## Special Functions

### betafn( x, y )

Evaluates the Beta function at `(x,y)`.

### betaln( x, y )

Evaluates the log Beta function at `(x,y)`.

### betacf( x, a, b )

Returns the continued fraction for the incomplete Beta function with parameters a and b modified by Lentz's method evaluated at `x`.

### ibetainv( p, a, b)

Returns the inverse of the incomplete Beta function evaluated at `(p,a,b)`.

### ibeta( x, a, b)

Returns the incomplete Beta function evaluated at `(x,a,b)`.

### gammafn( x )

Returns the Gamma function evaluated at `x`. This is sometimes called the 'complete' gamma function.

This function is tested against Mathematica's Gamma[x].

### gammaln( x )

Returns the Log-Gamma function evaluated at `x`.

### gammap( a, x )

Returns the lower incomplete gamma function evaluated at `(a,x)`.
This function is usually written with a lower case greek gamma character, and is one of the two [incomplete gamma functions](http://mathworld.wolfram.com/IncompleteGammaFunction.html).

This function is tested against Mathematica's Gamma[a, 0, x].
It is additionally tested against gammainc(x, a)'s 'lowinc' output from the 'pracma' library for R (note that `pracma::gammainc` takes `(x, a)` while jStat takes `(a, x)`).

### lowRegGamma(a, x)

Returns the lower regularized incomplete gamma function evaluated at `(a,x)`.
It is defined as the quotient of the lower incomplete gamma function evaluated at `(a, x)` and the complete gamma function (`Gamma(a)`) evaluated at `a`.
This function is usually written as `P(a, x)`; and is one of the two [regularized gamma functions](http://mathworld.wolfram.com/RegularizedGammaFunction.html).

This function is tested against gammainc(x, a)'s 'reginc' output from the 'pracma' library for R. Note that `pracma::gammainc` and jStat switch the order of arguments for this function.

### uppRegGamma( a, x )

Returns the upper regularized incomplete gamma function evaluated at `(a, x)`.
It is defined as `Q(a, x) = 1 - P(a, x) = Gamma(a, x) / Gamma(a)`, the complement of `lowRegGamma(a, x)`.

When `x >= a + 1`, `uppRegGamma` evaluates the upper tail directly using Lentz's continued fraction rather than subtracting `lowRegGamma(a, x)` from `1` (and uses `1 - P(a, x)` via the lower series when `x < a + 1`). This eliminates catastrophic cancellation in deep upper tails where `1 - lowRegGamma(a, x)` rounds to `0`.

Like `lowRegGamma(a, x)`, jStat takes `(a, x)` with shape `a` first and argument `x` second (opposite to R's `pracma::gammainc(x, a)`). Returns `1` at `x === 0` for finite `a > 0`, `0` at `x === Infinity`, and `NaN` for `x < 0`, `a <= 0`, non-finite `a`, or `NaN` inputs.

    // Cancellation-free upper-tail evaluation (1 - lowRegGamma rounds to 0 here)
    jStat.uppRegGamma( 2, 161.1336015828745 / 2 ); // 8.352114133839941e-34

    // Tree-shakeable ESM pure-core named export
    import { uppRegGamma } from 'jstat';

    uppRegGamma( 2, 161.1336015828745 / 2 ); // 8.352114133839941e-34

### gammapinv( p, a )

Returns the inverse of the lower regularized incomplete Gamma function evaluated at `(p,a)`.
This function is the inverse of `lowRegGamma(a, x)`.

### factorialln( n )

Returns the natural log factorial of `n`.

### factorial( n )

Returns the factorial of `n`.

### combination( n, m )

Returns the number of combinations of `n`, `m`.

### permutation( n, m )

Returns the number of permutations of `n`, `m`.


### erf( x )

Returns the error function evaluated at `x`.

### erfc( x )

Returns the complementary error function evaluated at `x`.

### erfcinv( p )

Returns the inverse of the complementary error function evaluated at `p`.

### randn( n, m )

Returns a normal deviate (mean 0 and standard deviation 1).

### randg( shape, n, m )

Returns a Gamma deviate by the method of Marsaglia and Tsang.

