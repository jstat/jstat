## Regression Models

## Instance Functionality

### ols( endog, exog )

What's the `endog`, `exog`?

Please see:

http://statsmodels.sourceforge.net/stable/endog_exog.html

`ols` uses the ordinary least squares (OLS) method to estimate a linear model and returns
a `model` object.

`model` object attributes follow the `statsmodels` / Wooldridge naming convention
(`nobs`, `coef`, `SST`, `SSE`, `SSR`, ...):

* `SSE` is the **Explained** (regression) Sum of Squares (`sum((y_hat_i - ybar)^2)`).
* `SSR` is the **Residual** (error) Sum of Squares (`sum((y_i - y_hat_i)^2)`).
* `SST = SSE + SSR` is the **Total** Sum of Squares (`sum((y_i - ybar)^2)`).

Note that `jStat.regresst` uses the classical ANOVA naming convention where `anova.ssr` is the regression sum of squares and `anova.sse` is the residual error sum of squares.

The following example is compared by `statsmodels`. They take same result
exactly.

		var A=[[1,2,3],
            [1,1,0],
            [1,-2,3],
            [1,3,4],
            [1,-10,2],
            [1,4,4],
            [1,10,2],
            [1,3,2],
            [1,4,-1]];
		var b=[1,-2,3,4,-5,6,7,-8,9];
		var model=jStat.models.ols(b,A);

    // coefficient estimated
    model.coef // -> [0.662197222856431, 0.5855663255775336, 0.013512111085743017]

		// R2
    model.R2 // -> 0.309

		// t test P-value
    model.t.p // -> [0.8377444317889267, 0.15296736158442314, 0.9909627983826583]

		// f test P-value
		model.f.pvalue // -> 0.3306363671859872

The adjusted R^2 provided by jStat is the formula variously called the 'Wherry Formula',
'Ezekiel Formula', 'Wherry/McNemar Formula', or the 'Cohen/Cohen Formula', and is the same
as the adjusted R^2 value provided by R's `summary.lm` method on a linear model.

Cancellation-free numerical evaluation:

* **Coefficient standard errors** (`t.se`): Computed directly as `sigmaHat / Math.sqrt(sub.SSR)` from each auxiliary predictor regression's residual sum of squares `sub.SSR` (where `sigmaHat = Math.sqrt(SSR / df_resid)`), eliminating `1 - sub.R2` catastrophic cancellation on ill-conditioned designs (such as the NIST StRD Filip degree-10 polynomial benchmark). When `sub.SSR === 0` under exact collinearity (with positive `sigmaHat`), `t.se` returns `Infinity` cleanly.
* **Two-sided coefficient t-test p-values** (`t.p`): Computed directly via `2 * studentt.sf(Math.abs(t), df_resid)` without `1 - cdf` cancellation. Non-finite `t` statistics return `NaN`, preserving 1.x parity on exact zero-residual fits (`ADR-019`).
* **Overall F-test** (`f.F_statistic`, `f.pvalue`): Computes `f.F_statistic` directly as `(SSE / df_model) / (SSR / df_resid)` without `1 - R2` cancellation and evaluates `f.pvalue` via `centralF.sf(F_statistic, df_model, df_resid)` without `1 - betaCdf` cancellation. Non-finite `F_statistic` values return `NaN`, preserving 1.x parity on exact zero-residual fits (`ADR-019`).
* **Adjusted R^2** (`adjust_R2`): Computed directly as `1 - (SSR / SST) * ((nobs - 1) / df_resid)` without `1 - R2` cancellation, preserving the Wherry / Ezekiel formula matching R's `summary.lm`.
