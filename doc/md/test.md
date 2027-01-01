## Statistical Tests

The test module includes methods that enact popular statistical tests.
The tests that are implemented are Z tests, T tests, F tests, and Tukey range tests.
Also included are methods for developing confidence intervals. For linear regression,
see `jStat.models.ols` and `jStat.regresst`.

## Statistics Instance Functionality

### zscore( value[, flag] )

Returns the z-score of `value` taking the jStat object as the observed
values. `flag===true` denotes use of sample standard deviation.

### ztest( value, sides[, flag] )

Returns the p-value of `value` taking the jStat object as the observed
values. `sides` is an integer value 1 or 2 denoting a 1 or 2 sided z-test.
The test defaults to a 2 sided z-test if `sides` is not specified. `flag===true`
denotes use of sample standard deviation.

### tscore( value )

Returns the t-score of `value` taking the jStat object as the observed
values.

### ttest( value, sides )

Returns the p-value of `value` taking the jStat object as the observed
values. `sides` is an integer value 1 or 2 denoting a 1 or 2 sided t-test.
The test defaults to a 2 sided t-test if `sides` is not specified.

### anovafscore()

Returns the f-score of the ANOVA test on the arrays of the jStat object.

### anovaftest()

Returns the p-value of an ANOVA test on the arrays of the jStat object.
In jStat 2.0, `jStat.fn.anovaftest` is provided as an enumerable instance alias
alongside the legacy `jStat.fn.anovaftes` spelling (`jStat.fn.anovaftest === jStat.fn.anovaftes`).

## Static Methods

### Parameter Conventions

In `zscore`, `ztest`, `tscore`, and `ttest`, `value` is the reference value (typically the null-hypothesis mean `mu_0` when testing a sample `array`, or the observed value when passing `(value, mean, sd)`):

    jStat.tscore( 280, 300, 50, 15 );          // -> -1.5491933384829668
    jStat.tscore( 8, [8, 9, 10, 11, 12] );     // -> -2.82842712474619
    jStat.ttest( 8, [8, 9, 10, 11, 12], 2 );   // -> 0.04742065558431961

The `sides` argument must be `1` or `2` (default `2`):

* `sides = 2` computes the two-sided tail p-value `2 * P(T <= -|t|)` (or `2 * P(Z <= -|z|)`).
* `sides = 1` computes the symmetric one-sided tail p-value `P(T <= -|t|)` (always `<= 0.5`), representing the extreme tail beyond `|t|` (or `|z|`).

If you need a directional cumulative probability `P(X <= x)` or `P(X >= x)` that distinguishes left vs. right side of the mean (and can exceed `0.5`), evaluate the CDF directly:

    // P(X >= 0) when X ~ N(mean = 2, std = 1) vs. X ~ N(mean = -2, std = 1)
    1 - jStat.normal.cdf( 0, 2, 1 );   // -> 0.9772498680518208
    1 - jStat.normal.cdf( 0, -2, 1 );  // -> 0.02275013194817921

## Z Statistics

### jStat.zscore( value, mean, sd )

Returns the z-score of `value` given the `mean` mean and the `sd` standard deviation
of the test.

### jStat.zscore( value, array[, flag] )

Returns the z-score of `value` given the data from `array`. `flag===true` denotes
use of the sample standard deviation.

### jStat.ztest( value, mean, sd, sides )

Returns the p-value of a the z-test of `value` given the `mean` mean and `sd` standard
deviation of the test. `sides` is an integer value 1 or 2 denoting a
one or two sided z-test. If `sides` is not specified the test defaults
to a two sided z-test.

### jStat.ztest( zscore, sides )

Returns the p-value of the `zscore` z-score. `sides` is an integer value 1 or 2
denoting a one or two sided z-test. If `sides` is not specified the test
defaults to a two sided z-test

### jStat.ztest( value, array, sides[, flag] )

Returns the p-value of `value` given the data from `array`. `sides` is
an integer value 1 or 2 denoting a one or two sided z-test. If `sides`
is not specified the test defaults to a two sided z-test. `flag===true`
denotes the use of the sample standard deviation.

## T Statistics

### jStat.tscore( value, mean, sd, n )

Returns the t-score of `value` given the `mean` mean, `sd` standard deviation,
and the sample size `n`.

### jStat.tscore( value, array )

Returns the t-score of `value` given the data from `array`.

### jStat.ttest( value, mean, sd, n, sides )

Returns the p-value of `value` given the `mean` mean, `sd` standard deviation,
and the sample size `n`. `sides` is an integer value 1 or 2 denoting
a one or two sided t-test. If `sides` is not specified the test
defaults to a two sided t-test.

### jStat.ttest( tscore, n, sides )

Returns the p-value of the `tscore` t-score given the sample size `n`. `sides`
is an integer value 1 or 2 denoting a one or two sided t-test.
If `sides` is not specified the test defaults to a two sided t-test.

### jStat.ttest( value, array, sides )

Returns the p-value of `value` given the data in `array`.
`sides` is an integer value 1 or 2 denoting a one or two sided
t-test. If `sides` is not specified the test defaults to a two
sided t-test.

### jStat.welchDof( array1, array2 )

Returns the exact unrounded Welch-Satterthwaite degrees of freedom for two independent samples `array1` and `array2` (never floored or rounded to an integer). Accepts plain arrays or `jStat` instances on the facade, and is also exported as the tree-shakeable pure-core function `welchDof`. Uses shift- and scale-invariant variance evaluation to avoid intermediate overflow and underflow.

If exactly one sample has zero variance and the other has positive variance, returns `n_other - 1`. Returns `NaN` if either sample has length `< 2`, contains non-finite values (`NaN`, `Infinity`, `-Infinity`), overflows variance, or if both samples have zero variance.

### jStat.welchDof( s1, n1, s2, n2 )

Returns the exact unrounded Welch-Satterthwaite degrees of freedom directly from sample standard deviations `s1`, `s2` (`>= 0`, finite, not both `0`) and sample sizes `n1`, `n2` (`>= 2`, finite). Scale-invariant via `max(s1, s2)` normalization. Returns `NaN` if `s1 < 0`, `s2 < 0`, `n1 < 2`, `n2 < 2`, any argument is non-finite, or `s1 === 0 && s2 === 0`.

### jStat.welchttest( array1, array2, sides )

Returns the p-value of Welch's unequal-variance two-sample t-test for independent samples `array1` and `array2`, computed using exact unrounded Welch-Satterthwaite degrees of freedom and cancellation-free Student's t survival tails (`studentt.sf`). Matches R `t.test(a, b, var.equal = FALSE)$p.value` and SciPy `scipy.stats.ttest_ind(a, b, equal_var=False)`.

`sides` defaults to `2` (two-sided p-value `2 * P(T > |t|)`); pass `sides = 1` for a one-sided tail p-value (`P(T > |t|)`). When both samples have zero variance (constant arrays), returns `mean1 === mean2 ? 1 : 0` (for both `sides = 1` and `sides = 2`). Returns `NaN` if either array has length `< 2`, contains non-finite elements, or overflows variance.

### jStat.ttest2( array1, array2, sides, equalVar )

Returns the p-value of an independent two-sample t-test for `array1` and `array2`. Defaults to `sides = 2` and `equalVar = false`, performing Welch's unequal-variance t-test identically to `jStat.welchttest( array1, array2, sides )`. Pass `equalVar === true` to perform Student's pooled equal-variance two-sample t-test with `df = n1 + n2 - 2` (whose two-sided p-value matches `jStat.anovaftest( array1, array2 )`).

Shares the same zero-variance degenerate behavior (`mean1 === mean2 ? 1 : 0` for both `sides = 1` and `sides = 2`) and invalid-input `NaN` guards (length `< 2`, non-finite elements, or variance overflow).

    // Two-sample Welch and pooled Student t-test examples (#256 dataset)
    var a = [0, 5, 29, 3, 4],
        b = [9, 4, 5, 6, 4, 2, 3, 1, 2, 4];

    jStat.welchDof( a, b ); // 4.154605213705262
    jStat.welchDof( jStat.stdev( a, true ), a.length, jStat.stdev( b, true ), b.length );
    // 4.154605213705262
    jStat.welchttest( a, b ); // 0.4722423667839748
    jStat.welchttest( a, b, 1 ); // 0.2361211833919874
    jStat.ttest2( a, b ); // 0.4722423667839748 (Welch default, equalVar = false)
    jStat.ttest2( a, b, 2, true ); // 0.28048607510982426 (pooled Student t-test)

    // Pure-core ESM named exports
    import { welchDof, welchttest, ttest2 } from 'jstat';

    welchDof( a, b ); // 4.154605213705262
    welchttest( a, b ); // 0.4722423667839748
    ttest2( a, b, 2, true ); // 0.28048607510982426

## F Statistics

### jStat.anovafscore( array1, array2, ..., arrayn )

Returns the f-score of an ANOVA on the arrays.

### jStat.anovafscore( [array1,array2, ...,arrayn] )

Returns the f-score of an ANOVA on the arrays.

### jStat.anovaftest( array1, array2, ...., arrayn )

Returns the p-value of the f-statistic from the ANOVA
test on the arrays.

### jStat.ftest( fscore, df1, df2)

Returns the p-value for the `fscore` f-score with a `df1` numerator degrees
of freedom and a `df2` denominator degrees of freedom.

## Tukey Range Test

### jStat.qscore( mean1, mean2, n1, n2, sd )

Returns the q-score of a single pairwise comparison between arrays
of mean `mean1` and `mean2`, size `n1` and `n2`, and standard deviation (of
all vectors) `sd`.

### jStat.qscore( array1, array2, sd )

Same as above, but the means and sizes are calculated automatically
from the arrays.

### jStat.qtest( qscore, n, k )

Returns the p-value of the q-score given the total sample size `n`
and `k` number of populations.

### jStat.qtest( mean1, mean2, n1, n2, sd, n, k )

Returns the p-value of a single pairwise comparison between arrays
of mean `mean1` and `mean2`, size `n1` and `n2`, and standard deviation (of
all vectors) `sd`, where the total sample size is `n` and the number of
populations is `k`.

### jStat.qtest( array1, array2, sd, n, k )

Same as above, but the means and sizes are calculated automatically
from the arrays.

### jStat.tukeyhsd( arrays )

Performs the full Tukey's range test returning p-values for every
pairwise combination of the arrays in the format of
`[[[index1, index2], pvalue], ...]`

For example:

    > jStat.tukeyhsd([[1, 2], [3, 4, 5], [6], [7, 8]])
    [ [ [ 0, 1 ], 0.10745283896120883 ],
      [ [ 0, 2 ], 0.04374051946838586 ],
      [ [ 0, 3 ], 0.007850804224287633 ],
      [ [ 1, 2 ], 0.32191548545694226 ],
      [ [ 1, 3 ], 0.03802747415485819 ],
      [ [ 2, 3 ], 0.5528665999257486 ] ]

## Confidence Intervals

### jStat.normalci( value, alpha, sd, n )

Returns a 1-alpha confidence interval for `value` given
a normal distribution with a standard deviation `sd` and a
sample size `n`

### jStat.normalci( value, alpha, array )

Returns a 1-alpha confidence interval for `value` given
a normal distribution in the data from `array`.

### jStat.tci( value, alpha, sd, n )

Returns a 1-alpha confidence interval for `value` given
the standard deviation `sd` and the sample size `n`.

### jStat.tci( value, alpha, array )

Returns a 1-alpha confidence interval for `value` given
the data from `array`.

### jStat.fn.oneSidedDifferenceOfProportions( p1, n1, p2, n2 )

Returns the p-value for a 1-sided test for the difference
between two proportions. `p1` is the sample proportion for
the first sample, whereas `p2` is the sample proportion for
the second sample. Similiarly, `n1` is the sample size of the
first sample and `n2` is the sample size for the second sample.

### jStat.fn.twoSidedDifferenceOfProportions( p1, n1, p2, n2 )

Returns the p-value for a 2-sided test for the difference
between two proportions. `p1` is the sample proportion for
the first sample, whereas `p2` is the sample proportion for
the second sample. Similiarly, `n1` is the sample size of the
first sample and `n2` is the sample size for the second sample.

Both `oneSidedDifferenceOfProportions` and `twoSidedDifferenceOfProportions` accept sample proportions `p1` and `p2` in `[0, 1]` inclusive. When both proportions are `0` or both are `1`, the pooled standard error is zero and both methods return `NaN`. Passing either proportion `< 0` or `> 1` throws `Error('Proportions should be between 0 and 1, inclusive')`.

## Critical Values and Correlation p-Values

To look up critical values (inverse CDF / quantile functions, matching R's `qnorm`/`qt`/`qf` and Excel's `NORM.S.INV`/`T.INV`/`F.INV`), call `.inv(...)` on the distribution:

    // Standard normal critical values (mean = 0, std = 1)
    jStat.normal.inv( 0.95, 0, 1 );       // one-tailed alpha = 0.05  -> 1.6448536269514722
    jStat.normal.inv( 0.975, 0, 1 );      // two-tailed alpha = 0.05  -> 1.9599639845400545

    // Student's t critical values for given degrees of freedom
    jStat.studentt.inv( 0.95, 116 );      // one-tailed alpha = 0.05, dof = 116 -> 1.6580957442686515
    jStat.studentt.inv( 0.975, 10 );      // two-tailed alpha = 0.05, dof = 10  -> 2.228138851986274

    // Central F critical value for upper-tail alpha = 0.05, df1 = 3, df2 = 20
    jStat.centralF.inv( 0.95, 3, 20 );    // -> 3.09839121214077

To compute the two-sided p-value for a Pearson correlation coefficient `r` with sample size `n` (`n > 2`), transform `r` to its t-statistic with `n - 2` degrees of freedom:

    var r = 0.38,
        n = 59,
        t = ( r * Math.sqrt( n - 2 ) ) / Math.sqrt( 1 - r * r ),
        pValue = 2 * jStat.studentt.cdf( -Math.abs( t ), n - 2 );
    // pValue -> 0.0029914713037981562
