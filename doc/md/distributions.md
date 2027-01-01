## Distributions

### Random Number Generation and Named Exports

On the `jStat` facade, every distribution sampler (including `jStat.poisson.sampleLarge`) reads `jStat._random_fn` dynamically at call time, which defaults to `Math.random` and can be overridden with `jStat.setRandom( fn )`.

When importing tree-shakeable distribution namespaces as ESM named exports (`import { normal, poisson } from 'jstat'`), pure-core samplers never call `Math.random` implicitly; instead, pass an explicit `rng: () => number` as the trailing argument:

    import { normal, poisson } from 'jstat';

    const z = normal.sample( 0, 1, Math.random );
    const k = poisson.sampleLarge( 25, Math.random );

### Survival Functions and Log-Densities

Every one of the 25 distributions defines a survival function `sf` evaluating the upper tail probability `P(X > x)`. Across the 24 continuous and discrete distributions with direct tail evaluators, `sf` computes the upper tail directly without `1 - cdf(x)` cancellation, preserving full accuracy in deep upper tails where `1 - cdf(x)` rounds to `0`. For the Studentized range distribution, `tukey.sf( q, nmeans, dof )` evaluates the complement `1 - tukey.cdf( q, nmeans, dof )` (so `tukey.sf` is not cancellation-free in extreme upper tails).

All 24 distributions that define `pdf` also define `logpdf`, evaluating the log probability density or log probability mass `ln f(x)` directly in log space to avoid floating-point underflow to `0` in extreme tails. `logpdf` returns `-Infinity` outside the distribution support (and on legacy boundary cases such as `laplace.logpdf` with `b <= 0` and `binomial.logpdf` with non-integer `n >= 0`), and `NaN` for `NaN` inputs or distribution-specific domain-invalid parameters (such as non-positive scale, shape, or degrees of freedom, or `p` outside `[0, 1]`). The `tukey` distribution defines `sf` and intentionally omits both `pdf` and `logpdf` (calling `jStat.tukey( nmeans, dof ).logpdf( x )` throws a `TypeError`).

Both `sf` and `logpdf` are available as static methods on `jStat.<dist>`, as tree-shakeable ESM named exports (`import { chisquare, normal, tukey } from 'jstat'`), on parameterized instances (`jStat.chisquare( 4 ).sf( 161.1336015828745 )`), and via data-bound chaining (`jStat([0, 100]).normal( 0, 1 ).logpdf()`). Parameterized and chained calls map element-wise over arrays, matrices, and `jStat` instances, while explicit scalar `0`, `-0`, and `NaN` arguments are evaluated as scalars rather than falling back to `this.data`.

    // Cancellation-free upper tails via static and parameterized facade calls
    jStat.chisquare.sf( 161.1336015828745, 4 ); // 8.352114133839941e-34
    jStat.chisquare( 4 ).sf( 161.1336015828745 ); // 8.352114133839941e-34
    jStat.normal.sf( 25, 0, 1 ); // 3.056696706383018e-138
    jStat.hypgeom.sf( 9, 100, 10, 10 ); // 5.776904234533869e-14

    // Direct log-space densities (avoiding pdf underflow to 0)
    jStat.normal.logpdf( 100, 0, 1 ); // -5000.918938533205
    jStat.binomial.logpdf( 5000, 10000, 0.5 ); // -4.830986538632776
    jStat.poisson.logpdf( 4000, 4000 ); // -5.065984186588976

    // Data-bound chained evaluation
    jStat([0, 100]).normal( 0, 1 ).logpdf().toArray();
    // [-0.9189385332046727, -5000.918938533205]

    // Tukey defines sf via 1 - tukey.cdf and omits pdf/logpdf
    jStat.tukey.sf( 3, 2, 100 ); // 0.03636692062988145

    // ESM pure-core named exports
    import { chisquare, normal, tukey } from 'jstat';

    chisquare.sf( 161.1336015828745, 4 ); // 8.352114133839941e-34
    normal.logpdf( 100, 0, 1 ); // -5000.918938533205
    tukey.sf( 3, 2, 100 ); // 0.03636692062988145

### jStat.beta( alpha, beta )

#### jStat.beta.pdf( x, alpha, beta )

Returns the value of `x` in the pdf of the Beta distribution with parameters `alpha` and `beta`.

#### jStat.beta.logpdf( x, alpha, beta )

Returns the natural logarithm of the pdf `ln f(x)` of the Beta distribution at `x` with parameters `alpha` and `beta`, computed directly in log space.

#### jStat.beta.cdf( x, alpha, beta )

Returns the value of `x` in the cdf for the Beta distribution with parameters `alpha` and `beta`.

#### jStat.beta.sf( x, alpha, beta )

Returns the survival function (upper tail probability `P(X > x)`) of the Beta distribution at `x` with parameters `alpha` and `beta`, evaluated directly via incomplete-beta symmetry to avoid upper-tail cancellation.

#### jStat.beta.inv( p, alpha, beta )

Returns the value of `p` in the inverse of the cdf for the Beta distribution with parameters `alpha` and `beta`.

#### jStat.beta.mean( alpha, beta )

Returns the mean of the Beta distribution with parameters `alpha` and `beta`.

#### jStat.beta.median( alpha, beta )

Returns the median of the Beta distribution with parameters `alpha` and `beta`.

#### jStat.beta.mode( alpha, beta )

Returns the mode of the Beta distribution with parameters `alpha` and `beta`.

#### jStat.beta.sample( alpha, beta )

Returns a random number whose distribution is the Beta distribution with parameters `alpha` and `beta`.

#### jStat.beta.variance( alpha, beta )

Returns the variance of the Beta distribution with parameters `alpha` and `beta`.

### jStat.centralF( df1, df2 )

The F Distrbution is used frequently in analyses of variance. The distribution is parameterized by two degrees of freedom (`df1` and `df2`). It is defined continuously on x in [0, infinity).

In all cases, `df1` is the "numerator degrees of freedom" and `df2` is the "denominator degrees of freedom", which parameterize the distribtuion.

#### jStat.centralF.pdf( x, df1, df2 )

Given `x` in the range [0, infinity), returns the probability density of the (central) F distribution at `x`.

This function corresponds to the `df(x, df1, df2)` function in R.

#### jStat.centralF.logpdf( x, df1, df2 )

Given `x` in `[0, infinity)`, returns the log probability density `ln f(x)` of the central F distribution with degrees of freedom `df1` and `df2` directly in log space (returning `-Infinity` for `x < 0` or `x === Infinity` with valid parameters).

#### jStat.centralF.cdf( x, df1, df2 )

Given x in the range [0, infinity), returns the cumulative probability density of the central F distribution. That is, `jStat.centralF.cdf(2.5, 10, 20)` will return the probability that a number randomly selected from the central F distribution with `df1 = 10` and `df2 = 20` will be less than 2.5.

This function corresponds to the `pf(q, df1, df2)` function in R.

#### jStat.centralF.sf( x, df1, df2 )

Returns the cancellation-free survival function `P(X > x)` of the central F distribution with degrees of freedom `df1` and `df2` (using overflow-safe ratio scaling when `df1 * x` overflows). Corresponds to `pf(q, df1, df2, lower.tail = FALSE)` in R.

#### jStat.centralF.inv( p, df1, df2 )

Given cumulative probability `p` in `[0, 1]`, returns the quantile (critical value) `x` for which `jStat.centralF.cdf(x, df1, df2) = p`. For an upper-tail significance level `alpha`, pass `p = 1 - alpha` (for example, `jStat.centralF.inv(0.95, 3, 20)` returns `3.09839121214077`).

This function corresponds to `qf(p, df1, df2)` in R and `F.INV(p, df1, df2)` in Excel.

#### jStat.centralF.mean( df1, df2 )

Returns the mean of the (Central) F distribution.

#### jStat.centralF.mode( df1, df2 )

Returns the mode of the (Central) F distribution.

#### jStat.centralF.sample( df1, df2 )

Returns a random number whose distribution is the (Central) F distribution.

This function corresponds to the `rf(n, df1, df2)` function in R.

#### jStat.centralF.variance( df1, df2 )

Returns the variance of the (Central) F distribution.

### jStat.noncentralF( df1, df2, ncp )

The non-central F distribution generalizes the central F distribution with parameter order `(df1, df2, ncp)`: numerator degrees of freedom `df1 > 0`, denominator degrees of freedom `df2 > 0`, and noncentrality parameter `ncp >= 0` (all finite), defined continuously on `[0, infinity)`. When `ncp === 0`, every method reduces to `jStat.centralF( df1, df2 )`. Invalid parameters (`df1 <= 0`, `df2 <= 0`, `ncp < 0`, or non-finite values) return `NaN` across all 8 methods.

Because the non-central F distribution has no closed-form median or mode, `noncentralF` defines 8 methods (`pdf`, `logpdf`, `cdf`, `sf`, `inv`, `mean`, `sample`, `variance`) and intentionally omits `median` and `mode` (calling `jStat.noncentralF( df1, df2, ncp ).median()` or `.mode()` throws a `TypeError`). Parameterized (`jStat.noncentralF( df1, df2, ncp )`) and data-bound chained (`jStat( data ).noncentralF( df1, df2, ncp )`) forms map element-wise over arrays, matrices, and `jStat` instances. When importing the pure-core ESM named export (`import { noncentralF } from 'jstat'`), `noncentralF.sample( df1, df2, ncp, rng )` requires an explicit trailing `rng: () => number` argument and throws a `TypeError` if omitted.

    // Static, parameterized, and chained facade usage
    jStat.noncentralF.pdf( 2, 5, 10, 4 ); // 0.2634629108215919
    jStat.noncentralF.logpdf( 2, 5, 10, 4 ); // -1.3338426768030476
    jStat.noncentralF.cdf( 2, 5, 10, 4 ); // 0.5764120278861782
    jStat.noncentralF.sf( 2, 5, 10, 4 ); // 0.42358797211382127
    jStat.noncentralF.sf( 1e308, 4, 2, 4 ); // 1.9999999999998526e-308
    jStat.noncentralF.inv( 0.95, 5, 10, 4 ); // 5.757512797052314
    jStat.noncentralF( 5, 10, 4 ).mean(); // 2.25
    jStat([1, 2]).noncentralF( 5, 10, 4 ).cdf().toArray();
    // [0.24154607746313372, 0.5764120278861782]

    // Pure-core ESM named export with explicit rng
    import { noncentralF } from 'jstat';

    const draw = noncentralF.sample( 5, 10, 4, Math.random );

#### jStat.noncentralF.pdf( x, df1, df2, ncp )

Returns the probability density of the non-central F distribution at `x` with parameters `df1`, `df2`, and `ncp` (reducing to `centralF.pdf` when `ncp === 0`). Returns `0` for `x < 0` or `x === Infinity`, and at `x === 0` returns `Infinity` for `df1 < 2`, `Math.exp(-ncp / 2)` for `df1 === 2`, and `0` for `df1 > 2`. Corresponds to `df(x, df1, df2, ncp)` in R.

#### jStat.noncentralF.logpdf( x, df1, df2, ncp )

Returns the log probability density `ln f(x)` of the non-central F distribution at `x` with parameters `df1`, `df2`, and `ncp`, computed directly in log space with overflow-safe ratio scaling for large `x` (returning `-Infinity` for `x < 0` or `x === Infinity`, and at `x === 0` returning `Infinity` for `df1 < 2`, `-ncp / 2` for `df1 === 2`, and `-Infinity` for `df1 > 2`).

#### jStat.noncentralF.cdf( x, df1, df2, ncp )

Returns the cumulative distribution function `P(X <= x)` of the non-central F distribution at `x` with parameters `df1`, `df2`, and `ncp` (`0` for `x <= 0`, `1` at `Infinity`). Corresponds to `pf(q, df1, df2, ncp)` in R.

#### jStat.noncentralF.sf( x, df1, df2, ncp )

Returns the cancellation-free survival function `P(X > x)` of the non-central F distribution at `x` with parameters `df1`, `df2`, and `ncp`, using overflow-safe ratio scaling when `df1 * x` overflows (`1` for `x <= 0`, `0` at `Infinity`). Corresponds to `pf(q, df1, df2, ncp, lower.tail = FALSE)` in R.

#### jStat.noncentralF.inv( p, df1, df2, ncp )

Returns the quantile `x` for cumulative probability `p` in `[0, 1]` of the non-central F distribution with parameters `df1`, `df2`, and `ncp` (`0` at `p === 0`, `Infinity` at `p === 1`, `NaN` outside `[0, 1]`). Corresponds to `qf(p, df1, df2, ncp)` in R.

#### jStat.noncentralF.mean( df1, df2, ncp )

Returns the mean `(df2 / (df2 - 2)) * (1 + ncp / df1)` of the non-central F distribution for `df2 > 2`, or `undefined` when `df2 <= 2` (and `NaN` for invalid parameters).

#### jStat.noncentralF.sample( df1, df2, ncp )

Returns a random deviate from the non-central F distribution with parameters `df1`, `df2`, and `ncp` (reducing to `centralF.sample` when `ncp === 0`, and supporting both `df1 > 1` direct sampling and `df1 <= 1` Poisson-mixture sampling). Reads `jStat._random_fn` on the facade (and fills 1D/2D arrays in place when passed to `.sample( arr )` on a parameterized instance), or requires a trailing `rng` argument on the pure-core named export.

#### jStat.noncentralF.variance( df1, df2, ncp )

Returns the variance of the non-central F distribution for `df2 > 4`, or `undefined` when `df2 <= 4` (and `NaN` for invalid parameters).

### jStat.cauchy( local, scale )

#### jStat.cauchy.pdf( x, local, scale )

Returns the value of `x` in the pdf of the Cauchy distribution with a location (median) of `local` and scale factor of `scale`.

#### jStat.cauchy.logpdf( x, local, scale )

Returns the log probability density `ln f(x)` of the Cauchy distribution at `x` with location `local` and scale `scale`, computed directly in log space.

#### jStat.cauchy.cdf( x, local, scale )

Returns the value of `x` in the cdf of the Cauchy distribution with a location (median) of `local` and scale factor of `scale`.

#### jStat.cauchy.sf( x, local, scale )

Returns the cancellation-free survival function `P(X > x)` of the Cauchy distribution at `x` with location `local` and scale `scale`.

#### jStat.cauchy.inv( p, local, scale )

Returns the value of `p` in the inverse of the cdf for the Cauchy distribution with a location (median) of `local` and scale factor of `scale`.

#### jStat.cauchy.median( local, scale )

Returns the value of the median for the Cauchy distribution with a location (median) of `local` and scale factor of `scale`.

#### jStat.cauchy.mode( local, scale )

Returns the value of the mode for the Cauchy distribution with a location (median) of `local` and scale factor of `scale`.

#### jStat.cauchy.sample( local, scale )

Returns a random number whose distribution is the Cauchy distribution with a location (median) of `local` and scale factor of `scale`.

#### jStat.cauchy.variance( local, scale )

Returns the value of the variance for the Cauchy distribution with a location (median) of `local` and scale factor of `scale`.

### jStat.chisquare( dof )

#### jStat.chisquare.pdf( x, dof )

Returns the value of `x` in the pdf of the Chi Square distribution with `dof` degrees of freedom.

#### jStat.chisquare.logpdf( x, dof )

Returns the log probability density `ln f(x)` of the Chi Square distribution at `x` with `dof` degrees of freedom, computed directly in log space.

#### jStat.chisquare.cdf( x, dof )

Returns the value of `x` in the cdf of the Chi Square distribution with `dof` degrees of freedom.

#### jStat.chisquare.sf( x, dof )

Returns the cancellation-free survival function `P(X > x) = uppRegGamma(dof / 2, x / 2)` for `x >= 0` (and `1` for `x < 0` with valid `dof > 0`) of the Chi Square distribution with `dof` degrees of freedom. Corresponds to `pchisq(x, dof, lower.tail = FALSE)` in R.

#### jStat.chisquare.inv( p, dof )

Returns the value of `x` in the inverse of the cdf for the Chi Square distribution with `dof` degrees of freedom.

#### jStat.chisquare.mean( dof )

Returns the value of the mean for the Chi Square distribution with `dof` degrees of freedom.

#### jStat.chisquare.median( dof )

Returns the value of the median for the Chi Square distribution with `dof` degrees of freedom.

#### jStat.chisquare.mode( dof )

Returns the value of the mode for the Chi Square distribution with `dof` degrees of freedom.

#### jStat.chisquare.sample( dof )

Returns a random number whose distribution is the Chi Square distribution with `dof` degrees of freedom.

#### jStat.chisquare.variance( dof )

Returns the value of the variance for the Chi Square distribution with `dof` degrees of freedom.


### jStat.exponential( rate )

#### jStat.exponential.pdf( x, rate )

Returns the value of `x` in the pdf of the Exponential distribution with the parameter `rate` (lambda).

#### jStat.exponential.logpdf( x, rate )

Returns the log probability density `ln f(x)` of the Exponential distribution at `x` with parameter `rate` (lambda), computed directly in log space.

#### jStat.exponential.cdf( x, rate )

Returns the value of `x` in the cdf of the Exponential distribution with the parameter `rate` (lambda).

#### jStat.exponential.sf( x, rate )

Returns the cancellation-free survival function `P(X > x) = exp(-rate * x)` for `x >= 0` (and `1` for `x < 0`) of the Exponential distribution with parameter `rate` (lambda).

#### jStat.exponential.inv( p, rate )

Returns the value of `p` in the inverse of the cdf for the Exponential distribution with the parameter `rate` (lambda).

#### jStat.exponential.mean( rate )

Returns the value of the mean for the Exponential distribution with the parameter `rate` (lambda).

#### jStat.exponential.median( rate )

Returns the value of the median for the Exponential distribution with the parameter `rate` (lambda)

#### jStat.exponential.mode( rate )

Returns the value of the mode for the Exponential distribution with the parameter `rate` (lambda).

#### jStat.exponential.sample( rate )

Returns a random number whose distribution is the Exponential distribution with the parameter `rate` (lambda).

#### jStat.exponential.variance( rate )

Returns the value of the variance for the Exponential distribution with the parameter `rate` (lambda).

### jStat.gamma( shape, scale )

#### jStat.gamma.pdf( x, shape, scale )

Returns the value of `x` in the pdf of the Gamma distribution with the parameters `shape` (k) and `scale` (theta). Notice that if using the alpha beta convention, `scale = 1/beta`.

#### jStat.gamma.logpdf( x, shape, scale )

Returns the log probability density `ln f(x)` of the Gamma distribution at `x` with parameters `shape` (k) and `scale` (theta), computed directly in log space.

#### jStat.gamma.cdf( x, shape, scale )

Returns the value of `x` in the cdf of the Gamma distribution with the parameters `shape` (k) and `scale` (theta). Notice that if using the alpha beta convention, `scale = 1/beta`.

This function is checked against R's `pgamma` function.

#### jStat.gamma.sf( x, shape, scale )

Returns the cancellation-free survival function `P(X > x) = uppRegGamma(shape, x / scale)` for `x >= 0` (and `1` for `x < 0` with valid `shape > 0` and `scale > 0`) of the Gamma distribution with parameters `shape` (k) and `scale` (theta). Corresponds to `pgamma(x, shape, scale = scale, lower.tail = FALSE)` in R.

#### jStat.gamma.inv( p, shape, scale )

Returns the value of `p` in the inverse of the cdf for the Gamma distribution with the parameters `shape` (k) and `scale` (theta). Notice that if using the alpha beta convention, `scale = 1/beta`.

This function is checked against R's `qgamma` function.

#### jStat.gamma.mean( shape, scale )

Returns the value of the mean for the Gamma distribution with the parameters `shape` (k) and `scale` (theta). Notice that if using the alpha beta convention, `scale = 1/beta`.

#### jStat.gamma.mode( shape, scale )

Returns the value of the mode for the Gamma distribution with the parameters `shape` (k) and `scale` (theta). Notice that if using the alpha beta convention, `scale = 1/beta`.

#### jStat.gamma.sample( shape, scale )

Returns a random number whose distribution is the Gamma distribution with the parameters `shape` (k) and `scale` (theta). Notice that if using the alpha beta convention, `scale = 1/beta`.

#### jStat.gamma.variance( shape, scale )

Returns the value of the variance for the Gamma distribution with the parameters `shape` (k) and `scale` (theta). Notice that if using the alpha beta convention, `scale = 1/beta`.

### jStat.invgamma( shape, scale )

#### jStat.invgamma.pdf( x, shape, scale )

Returns the value of `x` in the pdf of the Inverse-Gamma distribution with parametres `shape` (alpha) and `scale` (beta).

#### jStat.invgamma.logpdf( x, shape, scale )

Returns the log probability density `ln f(x)` of the Inverse-Gamma distribution at `x` with parameters `shape` (alpha) and `scale` (beta), computed directly in log space.

#### jStat.invgamma.cdf( x, shape, scale )

Returns the value of `x` in the cdf of the Inverse-Gamma distribution with parametres `shape` (alpha) and `scale` (beta).

#### jStat.invgamma.sf( x, shape, scale )

Returns the cancellation-free survival function `P(X > x) = lowRegGamma(shape, scale / x)` for `x > 0` (and `1` for `x <= 0`) of the Inverse-Gamma distribution with parameters `shape` (alpha) and `scale` (beta).

#### jStat.invgamma.inv( p, shape, scale )

Returns the value of `p` in the inverse of the cdf for the Inverse-Gamma distribution with parametres `shape` (alpha) and `scale` (beta).

#### jStat.invgamma.mean( shape, scale )

Returns the value of the mean for the Inverse-Gamma distribution with parametres `shape` (alpha) and `scale` (beta).

#### jStat.invgamma.mode( shape, scale )

Returns the value of the mode for the Inverse-Gamma distribution with parametres `shape` (alpha) and `scale` (beta).

#### jStat.invgamma.sample( shape, scale )

Returns a random number whose distribution is the Inverse-Gamma distribution with parametres `shape` (alpha) and `scale` (beta).

#### jStat.invgamma.variance( shape, scale )

Returns the value of the variance for the Inverse-Gamma distribution with parameters `shape` (alpha) and `scale` (beta), equal to `scale^2 / ((shape - 1)^2 * (shape - 2))` for `shape > 2`, or `undefined` when `shape <= 2`.

### jStat.kumaraswamy( alpha, beta )

#### jStat.kumaraswamy.pdf( x, a, b )

Returns the value of `x` in the pdf of the Kumaraswamy distribution with parameters `a` and `b`.

#### jStat.kumaraswamy.logpdf( x, alpha, beta )

Returns the log probability density `ln f(x)` of the Kumaraswamy distribution at `x` with parameters `alpha` and `beta`, computed directly in log space with stable `log(1 - x^alpha)` evaluation near `x = 1`.

#### jStat.kumaraswamy.cdf( x, alpha, beta )

Returns the value of `x` in the cdf of the Kumaraswamy distribution with parameters `alpha` and `beta`.

#### jStat.kumaraswamy.sf( x, alpha, beta )

Returns the cancellation-free survival function `P(X > x) = (1 - x^alpha)^beta` for `x` in `(0, 1)` of the Kumaraswamy distribution with parameters `alpha` and `beta`.

#### jStat.kumaraswamy.inv( p, alpha, beta )

Returns the value of `p` in the inverse of the cdf for the Kumaraswamy distribution with parameters `alpha` and `beta`.

This function corresponds to `qkumar(p, alpha, beta)` in R's VGAM package.

#### jStat.kumaraswamy.mean( alpha, beta )

Returns the value of the mean of the Kumaraswamy distribution with parameters `alpha` and `beta`.

#### jStat.kumaraswamy.median( alpha, beta )

Returns the value of the median of the Kumaraswamy distribution with parameters `alpha` and `beta`.

#### jStat.kumaraswamy.mode( alpha, beta )

Returns the value of the mode of the Kumaraswamy distribution with parameters `alpha` and `beta`.

#### jStat.kumaraswamy.variance( alpha, beta )

Returns the value of the variance of the Kumaraswamy distribution with parameters `alpha` and `beta`, implemented in jStat 2.0 as `beta * betafn(1 + 2 / alpha, beta) - mean^2` (returning `NaN` when `alpha <= 0` or `beta <= 0`). For example, `jStat.kumaraswamy.variance(1, 1)` returns `1 / 12` (`// ≈ 0.0833`).

### jStat.laplace( mu, b )

#### jStat.laplace.logpdf( x, mu, b )

Returns the log probability density `ln f(x) = -ln(2 * b) - |x - mu| / b` of the Laplace distribution at `x` with location `mu` and scale `b`, computed directly in log space. Returns `-Infinity` when `b <= 0` (matching legacy `laplace.pdf === 0`) and `NaN` for `NaN` inputs.

#### jStat.laplace.sf( x, mu, b )

Returns the cancellation-free survival function `P(X > x)` of the Laplace distribution at `x` with location `mu` and scale `b` (`0.5 * exp(-(x - mu) / b)` for `x > mu`, `1 - 0.5 * exp((x - mu) / b)` for `x <= mu`). Returns `0` when `b <= 0` and `NaN` for `NaN` inputs.

#### jStat.laplace.inv( p, mu, b )

Returns the quantile `x` for cumulative probability `p` in `[0, 1]` of the Laplace distribution with location `mu` and scale `b`, evaluated without `1 - 2 * |p - 0.5|` cancellation in extreme tails: `mu + b * ln(2 * p)` for `p < 0.5`, `mu - b * ln(2 * (1 - p))` for `p > 0.5`, and `mu` at `p === 0.5` (with overflow-safe scaling when `b * z` overflows while `mu + b * z` remains finite).

Returns `-Infinity` at `p === 0`, `Infinity` at `p === 1`, and `NaN` for invalid parameters or probabilities (`b <= 0`, non-finite `mu` or `b`, `p < 0`, `p > 1`, or `NaN` inputs).

    jStat.laplace.inv( 0.01, 0, 1 ); // -3.912023005428146
    jStat.laplace.inv( 0.5, 0, 1 ); // 0
    jStat.laplace.inv( 0.95, -1, 2 ); // 3.605170185988091

    // Parameterized instance call
    jStat.laplace( -1, 2 ).inv( 0.95 ); // 3.605170185988091

    // Pure-core ESM named export
    import { laplace } from 'jstat';

    laplace.inv( 0.99, -1, 3 ); // 10.736069016284438

### jStat.lognormal( mu, sigma )

#### jStat.lognormal.pdf( x, mu, sigma )

Returns the value of `x` in the pdf of the Log-normal distribution with paramters `mu` (mean) and `sigma` (standard deviation).

#### jStat.lognormal.logpdf( x, mu, sigma )

Returns the log probability density `ln f(x)` of the Log-normal distribution at `x` with parameters `mu` and `sigma`, computed directly in log space.

#### jStat.lognormal.cdf( x, mu, sigma )

Returns the value of `x` in the cdf of the Log-normal distribution with paramters `mu` (mean) and `sigma` (standard deviation).

#### jStat.lognormal.sf( x, mu, sigma )

Returns the cancellation-free survival function `P(X > x)` of the Log-normal distribution at `x` with parameters `mu` and `sigma`.

#### jStat.lognormal.inv( p, mu, sigma )

Returns the value of `x` in the inverse of the cdf for the Log-normal distribution with paramters `mu` (mean of the Normal distribution) and `sigma` (standard deviation of the Normal distribution).

#### jStat.lognormal.mean( mu, sigma )

Returns the value of the mean for the Log-normal distribution with paramters `mu` (mean of the Normal distribution) and `sigma` (standard deviation of the Normal distribution).

#### jStat.lognormal.median( mu, sigma )

Returns the value of the median for the Log-normal distribution with paramters `mu` (mean of the Normal distribution) and `sigma` (standard deviation of the Normal distribution).

#### jStat.lognormal.mode( mu, sigma )

Returns the value of the mode for the Log-normal distribution with paramters `mu` (mean of the Normal distribution) and `sigma` (standard deviation of the Normal distribution).

#### jStat.lognormal.sample( mu, sigma )

Returns a random number whose distribution is the Log-normal distribution with paramters `mu` (mean of the Normal distribution) and `sigma` (standard deviation of the Normal distribution).

#### jStat.lognormal.variance( mu, sigma )

Returns the value of the variance for the Log-normal distribution with paramters `mu` (mean of the Normal distribution) and `sigma` (standard deviation of the Normal distribution).

### jStat.normal( mean, std )

#### jStat.normal.pdf( x, mean, std )

Returns the value of `x` in the pdf of the Normal distribution with parameters `mean` and `std` (standard deviation).

#### jStat.normal.logpdf( x, mean, std )

Returns the log probability density `ln f(x)` of the Normal distribution at `x` with parameters `mean` and `std` (standard deviation), computed directly in log space without underflow in extreme tails.

#### jStat.normal.cdf( x, mean, std )

Returns the value of `x` in the cdf of the Normal distribution with parameters `mean` and `std` (standard deviation).

#### jStat.normal.sf( x, mean, std )

Returns the cancellation-free survival function `P(X > x) = 0.5 * erfc((x - mean) / (std * sqrt(2)))` of the Normal distribution with parameters `mean` and `std`. Corresponds to `pnorm(x, mean, std, lower.tail = FALSE)` in R.

#### jStat.normal.inv( p, mean, std )

Returns the quantile (inverse CDF / critical value) `x` for cumulative probability `p` in the Normal distribution with parameters `mean` and `std` (standard deviation), i.e., `P(X <= x) = p`. To convert a cumulative probability `p` into a standard Z-score, call `jStat.normal.inv(p, 0, 1)` (for example, `jStat.normal.inv(0.975, 0, 1)` returns `1.9599639845400545`).

This function corresponds to `qnorm(p, mean, std)` in R and `NORM.INV(p, mean, std)` in Excel.

#### jStat.normal.mean( mean, std )

Returns the value of the mean for the Normal distribution with parameters `mean` and `std` (standard deviation).

#### jStat.normal.median( mean, std )

Returns the value of the median for the Normal distribution with parameters `mean` and `std` (standard deviation).

#### jStat.normal.mode( mean, std )

Returns the value of the mode for the Normal distribution with parameters `mean` and `std` (standard deviation).

#### jStat.normal.sample( mean, std )

Returns a random number whose distribution is the Normal distribution with parameters `mean` and `std` (standard deviation).

#### jStat.normal.variance( mean, std )

Returns the value of the variance for the Normal distribution with parameters `mean` and `std` (standard deviation).

### jStat.skewnormal( location, scale, alpha )

The Azzalini skew-normal distribution extends the Normal distribution with parameter order `(location, scale, alpha)`: finite location `location`, finite positive scale `scale > 0`, and finite shape (skewness) parameter `alpha`. When `alpha === 0` (including `-0`), methods reduce to `jStat.normal( location, scale )` (with `skewnormal.inv` matching `normal.inv` on interior probabilities `0 < p < 1`, while returning `-Infinity` at `p === 0` and `Infinity` at `p === 1` instead of legacy `normal.inv` finite bounds). Invalid parameters (`scale <= 0` or any non-finite parameter) return `NaN` across all 10 methods.

Parameterized (`jStat.skewnormal( location, scale, alpha )` or `new jStat.skewnormal( location, scale, alpha )`) and data-bound chained (`jStat( data ).skewnormal( location, scale, alpha )`) forms map element-wise over arrays, matrices, and `jStat` instances. When importing the pure-core ESM named export (`import { skewnormal } from 'jstat'`), `skewnormal.sample( location, scale, alpha, rng )` requires an explicit trailing `rng: () => number` argument and throws a `TypeError` if omitted.

    // Static, parameterized, and chained facade usage
    jStat.skewnormal.pdf( 1, 0, 1, 4 ); // 0.48392612201162116
    jStat.skewnormal.logpdf( -50, 0, 1, 4 ); // -21256.443072250833
    jStat.skewnormal.cdf( 1, 0, 1, 4 ); // 0.6826903101061197
    jStat.skewnormal.sf( 1, 0, 1, 4 ); // 0.3173096898938802
    jStat.skewnormal.inv( 0.75, 0, 1, 4 ); // 1.1503492809805997
    jStat.skewnormal( 0, 1, 4 ).mode(); // 0.4169729949738887
    jStat([-50, 1]).skewnormal( 0, 1, 4 ).logpdf().toArray();
    // [-21256.443072250833, -0.7258230243881049]

    // Pure-core ESM named export with explicit rng
    import { skewnormal } from 'jstat';

    const draw = skewnormal.sample( 0, 1, 4, Math.random );

#### jStat.skewnormal.pdf( x, location, scale, alpha )

Returns the probability density of the skew-normal distribution at `x` with parameters `location`, `scale`, and `alpha` (`0` at `+-Infinity`; reduces to `normal.pdf` when `alpha === 0`).

#### jStat.skewnormal.logpdf( x, location, scale, alpha )

Returns the log probability density `ln f(x)` of the skew-normal distribution at `x` with parameters `location`, `scale`, and `alpha`, evaluated directly in log space without tail underflow (`-Infinity` at `+-Infinity`).

#### jStat.skewnormal.cdf( x, location, scale, alpha )

Returns the cumulative distribution function `P(X <= x)` of the skew-normal distribution at `x` with parameters `location`, `scale`, and `alpha`, evaluated via Owen's T and cancellation-free direct tail evaluation (`0` at `-Infinity`, `1` at `Infinity`; reduces to `normal.cdf` when `alpha === 0`).

#### jStat.skewnormal.sf( x, location, scale, alpha )

Returns the cancellation-free survival function `P(X > x)` of the skew-normal distribution at `x` with parameters `location`, `scale`, and `alpha`, satisfying exact sign symmetry `sf(x, location, scale, alpha) === cdf(-x, -location, scale, -alpha)`.

#### jStat.skewnormal.inv( p, location, scale, alpha )

Returns the quantile `x` for cumulative probability `p` in `[0, 1]` of the skew-normal distribution with parameters `location`, `scale`, and `alpha` (`-Infinity` at `p === 0`, `Infinity` at `p === 1`, `NaN` outside `[0, 1]`; reduces to `normal.inv` for `0 < p < 1` when `alpha === 0`).

#### jStat.skewnormal.mean( location, scale, alpha )

Returns the mean `location + scale * delta * sqrt(2 / pi)` (where `delta = alpha / sqrt(1 + alpha^2)`) of the skew-normal distribution with parameters `location`, `scale`, and `alpha`.

#### jStat.skewnormal.median( location, scale, alpha )

Returns the median of the skew-normal distribution with parameters `location`, `scale`, and `alpha` (equal to `jStat.skewnormal.inv( 0.5, location, scale, alpha )`, reducing to `location` when `alpha === 0`).

#### jStat.skewnormal.mode( location, scale, alpha )

Returns the mode of the skew-normal distribution with parameters `location`, `scale`, and `alpha`, solved numerically from the log-density derivative (reducing to `location` when `alpha === 0`).

#### jStat.skewnormal.sample( location, scale, alpha )

Returns a random deviate from the skew-normal distribution with parameters `location`, `scale`, and `alpha` via Azzalini's stochastic representation. Reads `jStat._random_fn` on the facade (and fills 1D/2D arrays in place when passed to `.sample( arr )` on a parameterized instance), or requires a trailing `rng` argument on the pure-core named export.

#### jStat.skewnormal.variance( location, scale, alpha )

Returns the variance `scale^2 * (1 - 2 * delta^2 / pi)` (where `delta = alpha / sqrt(1 + alpha^2)`) of the skew-normal distribution with parameters `location`, `scale`, and `alpha`.

### jStat.pareto( scale, shape )

#### jStat.pareto.pdf( x, scale, shape )

Returns the value of `x` in the pdf of the Pareto distribution with parameters `scale` (x<sub>m</sub>) and `shape` (alpha).

#### jStat.pareto.logpdf( x, scale, shape )

Returns the log probability density `ln f(x)` of the Pareto distribution at `x` with parameters `scale` and `shape`, computed directly in log space.

#### jStat.pareto.inv( p, scale, shape )

Returns the inverse of the Pareto distribution with probability `p`, `scale`, `shape`.

This coresponds to `qpareto(p, scale, shape)` in R's VGAM package, and generally corresponds to the `q`<dist> function pattern in R.

#### jStat.pareto.cdf( x, scale, shape )

Returns the value of `x` in the cdf of the Pareto distribution with parameters `scale` (x<sub>m</sub>) and `shape` (alpha).

#### jStat.pareto.sf( x, scale, shape )

Returns the cancellation-free survival function `P(X > x) = (scale / x)^shape` for `x >= scale` (and `1` for `x < scale`) of the Pareto distribution with parameters `scale` and `shape`.

#### jStat.pareto.mean( scale, shape )

Returns the value of the mean of the Pareto distribution with parameters `scale` (x<sub>m</sub>) and `shape` (alpha), equal to `shape * scale / (shape - 1)` for `shape > 1`, or `undefined` when `shape <= 1` (corrected in jStat 2.0).

#### jStat.pareto.median( scale, shape )

Returns the value of the median of the Pareto distribution with parameters `scale` (x<sub>m</sub>) and `shape` (alpha), equal to `scale * Math.pow(2, 1 / shape)` (corrected in jStat 2.0).

#### jStat.pareto.mode( scale, shape )

Returns the value of the mode of the Pareto distribution with parameters `scale` (x<sub>m</sub>) and `shape` (alpha).

#### jStat.pareto.variance( scale, shape )

Returns the value of the variance of the Pareto distribution with parameters `scale` (x<sub>m</sub>) and `shape` (alpha).

### jStat.studentt( dof )

#### jStat.studentt.pdf( x, dof )

Returns the value of `x` in the pdf of the Student's T distribution with `dof` degrees of freedom.

#### jStat.studentt.logpdf( x, dof )

Returns the log probability density `ln f(x)` of the Student's t distribution at `x` with `dof` degrees of freedom, computed directly in log space.

#### jStat.studentt.cdf( x, dof )

Returns the value of `x` in the cdf of the Student's T distribution with `dof` degrees of freedom.

#### jStat.studentt.sf( x, dof )

Returns the cancellation-free survival function `P(T > x)` of the Student's t distribution with `dof` degrees of freedom (returning `0` at `Infinity` and `1` at `-Infinity`). Corresponds to `pt(x, dof, lower.tail = FALSE)` in R.

#### jStat.studentt.inv( p, dof )

Returns the quantile (critical value) `t` for cumulative probability `p` in the Student's t distribution with `dof` degrees of freedom, i.e., `P(T <= t) = p`. For a critical value at significance level `alpha`, pass `p = 1 - alpha` for a one-tailed test (e.g., `jStat.studentt.inv(0.95, 116)` returns `1.6580957442686515`) or `p = 1 - alpha / 2` for a two-tailed test (e.g., `jStat.studentt.inv(0.975, 10)` returns `2.228138851986274`).

This function corresponds to `qt(p, dof)` in R and `T.INV(p, dof)` in Excel.

#### jStat.studentt.mean( dof )

Returns the value of the mean of the Student's T distribution with `dof` degrees of freedom.

#### jStat.studentt.median( dof )

Returns the value of the median of the Student's T distribution with `dof` degrees of freedom.

#### jStat.studentt.mode( dof )

Returns the value of the mode of the Student's T distribution with `dof` degrees of freedom.

#### jStat.studentt.sample( dof )

Returns a random number whose distribution is the Student's T distribution with `dof` degrees of freedom.

#### jStat.studentt.variance( dof )

Returns the value of the variance for the Student's T distribution with `dof` degrees of freedom.

### jStat.noncentralt( dof, ncp )

#### jStat.noncentralt.logpdf( x, dof, ncp )

Returns the log probability density `ln f(x)` of the Noncentral t distribution at `x` with `dof` degrees of freedom and noncentrality parameter `ncp`, computed directly in log space (reducing to `studentt.logpdf` when `|ncp| < 1e-14`).

#### jStat.noncentralt.sf( x, dof, ncp )

Returns the cancellation-free survival function `P(T > x)` of the Noncentral t distribution with `dof` degrees of freedom and noncentrality parameter `ncp` (reducing to `studentt.sf` when `|ncp| < 1e-14`). Corresponds to `pt(x, dof, ncp, lower.tail = FALSE)` in R.

#### jStat.noncentralt.inv( p, dof, ncp )

Returns the continuous quantile `x` for cumulative probability `p` in `[0, 1]` of the Noncentral t distribution with `dof` degrees of freedom and noncentrality parameter `ncp`, matching R's `qt(p, df, ncp)` and SciPy's `scipy.stats.nct.ppf(p, df, nc)`.

Returns `-Infinity` at `p === 0`, `Infinity` at `p === 1`, reduces to central `studentt.inv(p, dof)` when `|ncp| < 1e-14`, and returns `NaN` for invalid parameters (`dof <= 0`, non-finite `dof` or `ncp`, `p < 0`, `p > 1`, or `NaN` inputs).

    jStat.noncentralt.inv( 0.5, 10, 2 ); // 2.0536911511184877
    jStat.noncentralt.inv( 0.95, 10, 2 ); // 4.3574751786644015
    jStat.noncentralt.inv( 0.05, 5, -3 ); // -7.099888375575935

    // Parameterized instance call
    jStat.noncentralt( 10, 2 ).inv( 0.95 ); // 4.3574751786644015

### jStat.tukey( nmeans, dof )

#### jStat.tukey.cdf( q, nmeans, dof )

Returns the value of q in the cdf of the Studentized range distribution with `nmeans` number of groups nmeans and `dof` degrees of freedom.

#### jStat.tukey.sf( q, nmeans, dof )

Returns the survival function `P(Q > q)` of the Studentized range distribution with `nmeans` groups and `dof` degrees of freedom, evaluated as the complement `1 - jStat.tukey.cdf( q, nmeans, dof )` (unlike the other 24 distributions, `tukey.sf` is not cancellation-free in extreme upper tails). Note that `tukey` intentionally omits both `pdf` and `logpdf`.

#### jStat.tukey.inv( p, nmeans, dof )

Returns the value of `p` in the inverse of the cdf for the Studentized range distribution with `nmeans` number of groups and `dof` degrees of freedom.
Only accurate to 4 decimal places.

### jStat.weibull( scale, shape )

#### jStat.weibull.pdf( x, scale, shape )

Returns the value `x` in the pdf for the Weibull distribution with parameters `scale` (lambda) and `shape` (k).

#### jStat.weibull.logpdf( x, scale, shape )

Returns the log probability density `ln f(x)` of the Weibull distribution at `x` with parameters `scale` (lambda) and `shape` (k), computed directly in log space.

#### jStat.weibull.cdf( x, scale, shape )

Returns the value `x` in the cdf for the Weibull distribution with parameters `scale` (lambda) and `shape` (k).

#### jStat.weibull.sf( x, scale, shape )

Returns the cancellation-free survival function `P(X > x) = exp(-(x / scale)^shape)` for `x >= 0` (and `1` for `x < 0`) of the Weibull distribution with parameters `scale` (lambda) and `shape` (k).

#### jStat.weibull.inv( p, scale, shape )

Returns the value of `x` in the inverse of the cdf for the Weibull distribution with parameters `scale` (lambda) and `shape` (k).

#### jStat.weibull.mean( scale, shape )

Returns the value of the mean of the Weibull distribution with parameters `scale` (lambda) and `shape` (k).

#### jStat.weibull.median( scale, shape )

Returns the value of the median of the Weibull distribution with parameters `scale` (lambda) and `shape` (k).

#### jStat.weibull.mode( scale, shape )

Returns the mode of the Weibull distribution with parameters `scale` (lambda) and `shape` (k).

#### jStat.weibull.sample( scale, shape )

Returns a random number whose distribution is the Weibull distribution with parameters `scale` (lambda) and `shape` (k).

#### jStat.weibull.variance( scale, shape )

Returns the variance of the Weibull distribution with parameters `scale` (lambda) and `shape` (k).

### jStat.uniform( a, b )

#### jStat.uniform.pdf( x, a, b )

Returns the value of `x` in the pdf of the Uniform distribution from `a` to `b`.

#### jStat.uniform.logpdf( x, a, b )

Returns the log probability density `ln f(x) = -ln(b - a)` for `x` in `[a, b]` (and `-Infinity` outside `[a, b]`) of the Uniform distribution from `a` to `b`.

#### jStat.uniform.cdf( x, a, b )

Returns the value of `x` in the cdf of the Uniform distribution from `a` to `b`.

#### jStat.uniform.sf( x, a, b )

Returns the cancellation-free survival function `P(X > x) = (b - x) / (b - a)` for `x` in `[a, b]` (returning `1` for `x < a` and `0` for `x >= b`) of the Uniform distribution from `a` to `b`.

#### jStat.uniform.inv( p, a, b)

Returns the inverse of the `uniform.cdf` function; i.e. the value of `x` for which `uniform.cdf(x, a, b) == p`.

#### jStat.uniform.mean( a, b )

Returns the value of the mean of the Uniform distribution from `a` to `b`.

#### jStat.uniform.median( a, b )

Returns the value of the median of the Uniform distribution from `a` to `b`, equal to `(a + b) / 2` (corrected in jStat 2.0).

#### jStat.uniform.mode( a, b )

Returns the value of the mode of the Uniform distribution from `a` to `b`, returning the midpoint `(a + b) / 2` in jStat 2.0.

#### jStat.uniform.sample( a, b )

Returns a random number whose distribution is the Uniform distribution from `a` to `b`.

#### jStat.uniform.variance( a, b )

Returns the variance of the Uniform distribution from `a` to `b`.

### jStat.binomial

#### jStat.binomial.pdf( k, n, p )

Returns the value of `k` in the pdf of the Binomial distribution with parameters `n` and `p`.

#### jStat.binomial.logpdf( k, n, p )

Returns the log probability mass `ln P(X = k)` of the Binomial distribution with `n` trials and success probability `p`, computed directly in log space (returning `-Infinity` for out-of-range or non-integer `k` or non-integer `n >= 0`).

#### jStat.binomial.cdf( k, n, p )

Returns the value of `k` in the cdf of the Binomial distribution with parameters `n` and `p`.

#### jStat.binomial.sf( x, n, p )

Returns the cancellation-free survival function `P(X > x)` of the Binomial distribution with `n` trials and success probability `p`. Corresponds to `pbinom(x, n, p, lower.tail = FALSE)` in R.

#### jStat.binomial.inv( p, n, prob )

Returns the discrete quantile targeting `min { k in 0..n : P(X <= k) >= p }` of the Binomial distribution with `n` trials and success probability `prob`, following R's `qbinom(p, n, prob)` convention. To prevent floating-point rounding from stepping up at exact CDF jump points, comparisons apply a `1e-12` relative tolerance to the selected tail (`P(X <= k) >= p * (1 - 1e-12)` for `p <= 0.5`, and `P(X > k) <= (1 - p) * (1 + 1e-12)` for `p > 0.5`); consequently, probabilities within that relative tolerance just above a CDF jump can select the lower integer count `k` rather than `k + 1` (and may differ from R's `qbinom` near jumps where R applies a different tolerance).

Returns `0` when `p === 0`, `prob === 0`, or `n === 0`; returns `n` when `prob === 1` or `p === 1`; and returns `NaN` for invalid parameters (`p` or `prob` outside `[0, 1]`, negative or non-integer `n`, or `NaN` inputs).

    jStat.binomial.inv( 0.016462853, 200, 0.3 ); // 46
    jStat.binomial.inv( 0.125, 3, 0.5 ); // 0
    jStat.binomial.inv( 0.5, 3, 0.5 ); // 1
    jStat.binomial.inv( 0.875, 3, 0.5 ); // 2

    // Parameterized instance call
    jStat.binomial( 200, 0.3 ).inv( 0.016462853 ); // 46

### jStat.negbin

#### jStat.negbin.pdf( k, r, p )

Returns the value of `k` in the pdf of the Negative Binomial distribution with parameters `n` and `p`.

#### jStat.negbin.logpdf( k, r, p )

Returns the log probability mass `ln P(X = k)` of the Negative Binomial distribution with parameters `r` and `p`, computed directly in log space.

#### jStat.negbin.cdf( x, r, p )

Returns the value of `x` in the cdf of the Negative Binomial distribution with parameters `n` and `p`.

#### jStat.negbin.sf( x, r, p )

Returns the cancellation-free survival function `P(X > x)` of the Negative Binomial distribution with parameters `r` and `p`.

### jStat.hypgeom

#### jStat.hypgeom.pdf( k, N, m, n )

Returns the value of `k` in the pdf of the Hypergeometric distribution with parameters `N` (the population size), `m` (the success rate), and `n` (the number of draws).

#### jStat.hypgeom.logpdf( k, N, m, n )

Returns the log probability mass `ln P(X = k)` of the Hypergeometric distribution with population size `N`, `m` successes, and `n` draws, computed directly in log space.

#### jStat.hypgeom.cdf( x, N, m, n )

Returns the value of `x` in the cdf of the Hypergeometric distribution with parameters `N` (the population size), `m` (the success rate), and `n` (the number of draws).

#### jStat.hypgeom.sf( x, N, m, n )

Returns the cancellation-free survival function `P(X > x)` of the Hypergeometric distribution with population size `N`, `m` successes, and `n` draws, evaluated directly from upper-tail probability mass without `1 - cdf` cancellation.

### jStat.poisson

#### jStat.poisson.pdf( k, l )

Returns the value of `k` in the pdf of the Poisson distribution with parameter `l` (lambda).

#### jStat.poisson.logpdf( k, l )

Returns the log probability mass `ln P(X = k)` of the Poisson distribution with rate parameter `l` (lambda), computed directly in log space.

#### jStat.poisson.cdf( x, l )

Returns the value of `x` in the cdf of the Poisson distribution with parameter `l` (lambda).

#### jStat.poisson.sf( x, l )

Returns the cancellation-free survival function `P(X > x)` of the Poisson distribution with rate parameter `l` (lambda). Corresponds to `ppois(x, l, lower.tail = FALSE)` in R.

#### jStat.poisson.mean( l )

Returns the mean `l` of the Poisson distribution with rate parameter `l` (lambda).

#### jStat.poisson.variance( l )

Returns the variance `l` of the Poisson distribution with rate parameter `l` (lambda).

#### jStat.poisson.sampleSmall( l )

Returns a Poisson random deviate for small rate parameters (`l < 10`) using Knuth's algorithm via `jStat._random_fn` (or the explicit trailing `rng` on the named `poisson` export).

#### jStat.poisson.sampleLarge( l )

Returns a Poisson random deviate for large rate parameters (`l >= 10`) via Hörmann's PTRS transformed rejection algorithm. In jStat 2.0, `jStat.poisson.sampleLarge` honors `jStat.setRandom( fn )` / `jStat._random_fn` rather than calling `Math.random()` directly (and accepts an explicit trailing `rng` on the named `poisson` export).

#### jStat.poisson.sample( l )

Returns a random number whose distribution is the Poisson distribution with rate parameter `l` (lambda), delegating to `sampleSmall` for `l < 10` and `sampleLarge` for `l >= 10`.

### jStat.triangular

#### jStat.triangular.pdf( x, a, b, c )

Returns the value of `x` in the pdf of the Triangular distribution with the parameters `a`, `b`, and `c`.

#### jStat.triangular.logpdf( x, a, b, c )

Returns the log probability density `ln f(x)` of the Triangular distribution at `x` with parameters `a`, `b`, and `c`, computed directly in log space.

#### jStat.triangular.cdf( x, a, b, c )

Returns the value of `x` in the cdf of the Triangular distribution with the parameters `a`, `b`, and `c`.

#### jStat.triangular.sf( x, a, b, c )

Returns the cancellation-free survival function `P(X > x)` of the Triangular distribution at `x` with parameters `a`, `b`, and `c`, evaluated with overflow/underflow-safe ratio products.

#### jStat.triangular.mean( a, b, c )

Returns the value of the mean of the Triangular distribution with the parameters `a`, `b`, and `c`.

#### jStat.triangular.median( a, b, c )

Returns the value of the median of the Triangular distribution with the parameters `a`, `b`, and `c`.

#### jStat.triangular.mode( a, b, c )

Returns the value of the mode of the Triangular distribution with the parameters `a`, `b`, and `c`.

#### jStat.triangular.sample( a, b, c )

Returns a random number whose distribution is the Triangular distribution with the parameters `a`, `b`, and `c`.

#### jStat.triangular.variance( a, b, c )

Returns the value of the variance of the Triangular distribution with the parameters `a`, `b`, and `c`.

### jStat.arcsine( a, b )

#### jStat.arcsine.pdf( x, a, b )

Returns the value of `x` in the pdf of the arcsine distribution from `a` to `b`.

#### jStat.arcsine.logpdf( x, a, b )

Returns the log probability density `ln f(x)` of the arcsine distribution at `x` on `(a, b)`, computed directly in log space.

#### jStat.arcsine.cdf( x, a, b )

Returns the value of `x` in the cdf of the arcsine distribution from `a` to `b`.

#### jStat.arcsine.sf( x, a, b )

Returns the cancellation-free survival function `P(X > x)` of the arcsine distribution at `x` from `a` to `b`.

#### jStat.arcsine.inv(p, a, b)

Returns the inverse of the `arcsine.cdf` function; i.e. the value of `x` for which `arcsine.cdf(x, a, b) == p`.

#### jStat.arcsine.mean( a, b )

Returns the value of the mean of the arcsine distribution from `a` to `b`.

#### jStat.arcsine.median( a, b )

Returns the value of the median of the arcsine distribution from `a` to `b`.

#### jStat.arcsine.mode( a, b )

Returns `undefined` without throwing in jStat 2.0, as the arcsine distribution has no single interior mode.

#### jStat.arcsine.sample( a, b )

Returns a random number whose distribution is the arcsine distribution from `a` to `b`.

#### jStat.arcsine.variance( a, b )

Returns the variance of the arcsine distribution from `a` to `b`.
