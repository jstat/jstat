# [jStat](https://jstat.github.io/all.html) — JavaScript Statistical Library

[![npm version](https://badge.fury.io/js/jstat.svg)](https://badge.fury.io/js/jstat)
[![jsDelivr Hits](https://data.jsdelivr.com/v1/package/npm/jstat/badge?style=rounded)](https://www.jsdelivr.com/package/npm/jstat)

**jStat v2.0.0** is a zero-dependency statistical and numerical library for JavaScript and TypeScript. Built as a clean-room strict TypeScript ESM core (`src/core/`) paired with a 1.x-compatible facade (`src/facade/`), jStat ships ES2020 bundles with tree-shakeable named exports (`"sideEffects": false`) and built-in per-format TypeScript declarations while preserving the full `jStat` API surface (188 static keys, 106 enumerable prototype keys, 25 probability distributions, linear algebra, hypothesis tests, OLS models, and regression utilities).

Full API reference is available in the [documentation](https://jstat.github.io/all.html).

> **Package name notice:** Install the all-lowercase `jstat` package from npm (the legacy mixed-case `jStat` package is deprecated).

## Runtime & Toolchain Support

- **Runtime floor (ES2020):** Modern evergreen browsers and **Node.js 14+**. Zero runtime dependencies.
- **Development & test toolchain:** **Node.js 22+** and npm (uses Node's built-in `node:test` runner and native TypeScript type stripping).

## Installation

```bash
npm install jstat
```

## Loading Modes & Usage

### ES Modules (Default Facade & Tree-Shakeable Named Exports)

Use the default `jStat` export for full 1.x-compatible static methods and fluent chaining, or import pure core functions and distribution namespaces directly for optimal tree-shaking:

```js
import jStat, {
  mean,
  stdev,
  normal,
  gammafn,
  ols,
  rungekutta,
} from 'jstat';

// 1.x-compatible facade (static and chainable instance methods)
const avg = jStat.mean([1, 2, 3, 4]); // 2.5
const z = jStat([1, 2, 3, 4]).add(2).mean(); // 4.5
const cdf = jStat.normal.cdf(1.96, 0, 1); // ≈ 0.9750

// Tree-shakeable pure-core named exports
const m = mean([2, 4, 6, 8]); // 5
const s = stdev([2, 4, 6, 8], true); // ≈ 2.5820
const g = gammafn(5); // 24
const fit = ols([3, 5, 7], [[1, 1], [1, 2], [1, 3]]);
// fit.coef => [1, 2]
```

#### Pure-Core Named Export Signatures

All 189 pure-core named exports in `src/core/` are strictly side-effect-free. Two families differ intentionally from the 1.x `jStat` facade signatures:

1. **Explicit `rng` on all 23 samplers:** Pure-core samplers never call `Math.random()` internally and throw a `TypeError` if `rng` is omitted. Pass an explicit `rng: () => number` function (such as `Math.random` or a seeded PRNG):
   - Matrix & special samplers (3): `rand(rows, rng)` / `rand(rows, cols, rng)`, `randn(rng)` / `randn(n, rng)` / `randn(n, m, rng)`, `randg(rng)` / `randg(shape, rng)` / `randg(shape, n, rng)` / `randg(shape, n, m, rng)`.
   - Distribution samplers (20 methods across 18 distributions): `arcsine.sample`, `beta.sample`, `cauchy.sample`, `centralF.sample`, `chisquare.sample`, `exponential.sample`, `gamma.sample`, `invgamma.sample`, `laplace.sample`, `lognormal.sample`, `noncentralF.sample`, `normal.sample`, `poisson.sample`, `poisson.sampleSmall`, `poisson.sampleLarge`, `skewnormal.sample`, `studentt.sample`, `triangular.sample`, `uniform.sample`, and `weibull.sample` each take a trailing `rng` argument.
2. **Options object on `rungekutta`:** The pure-core `rungekutta` export accepts a single `RungeKuttaOptions` object `{ f, h, p, t0, u0, order }` (`order: 2 | 4`), whereas `jStat.rungekutta(f, h, p, t_j, u_j, order)` keeps the exact 1.x 6-argument signature.

```js
import jStat, { normal, randg, rungekutta } from 'jstat';

// Pure-core named exports: explicit rng and options object
const draw = normal.sample(0, 1, Math.random);
const gammaMat = randg(2, 3, 4, Math.random);
const rkCore = rungekutta({
  f: (t, u) => -2 * t * u,
  h: 0.0625,
  p: 0.9375,
  t0: 0,
  u0: 1,
  order: 4,
});

// 1.x-compatible facade: uses jStat._random_fn (configurable via jStat.setRandom)
const rkFacade = jStat.rungekutta((t, u) => -2 * t * u, 0.0625, 0.9375, 0, 1, 4);
```

#### Upper-Tail Survival, Log-Densities, Quantiles & Regularized Gamma

jStat v2 includes additive statistical precision and quantile APIs available both on the `jStat` facade (static, parameterized, and chained calls) and as tree-shakeable pure-core ESM named exports:

- **`uppRegGamma(a, x)`:** Evaluates the upper regularized incomplete gamma function `Q(a, x) = 1 - P(a, x)` directly via Lentz's continued fraction for `x >= a + 1`, avoiding cancellation in deep upper tails.
- **Survival functions (`sf`, `P(X > x)`) across all 25 distributions:** Direct cancellation-free upper-tail evaluators across 24 distributions, while `tukey.sf(q, nmeans, dof)` evaluates the complement `1 - tukey.cdf(q, nmeans, dof)`.
- **Direct log-space densities (`logpdf`, `ln f(x)`) across 24 distributions:** Avoids floating-point underflow to `0` in extreme tails across every distribution that defines `pdf` (`tukey` defines `sf` and intentionally omits both `pdf` and `logpdf`).
- **`binomial.inv(p, n, prob)`, `noncentralt.inv(p, dof, ncp)` & `laplace.inv(p, mu, b)`:** Discrete binomial quantile targeting `min { k in 0..n : P(X <= k) >= p }` in the convention of R `qbinom` (applying a `1e-12` relative tail tolerance at CDF jump points, so probabilities within `1e-12` just above a jump can select the lower integer count), continuous noncentral t quantile matching R `qt(p, df, ncp)` and SciPy `scipy.stats.nct.ppf`, and cancellation-free Laplace quantile (`mu + b * ln(2 * p)` for `p < 0.5`, `mu - b * ln(2 * (1 - p))` for `p > 0.5`, and `mu` at `p === 0.5`).

```js
import jStat, {
  uppRegGamma,
  chisquare,
  normal,
  binomial,
  noncentralt,
  laplace,
} from 'jstat';

// Cancellation-free upper tails (where 1 - lowRegGamma / 1 - cdf round to 0)
const qGamma = uppRegGamma(2, 161.1336015828745 / 2); // 8.352114133839941e-34
const pTail = jStat.chisquare(4).sf(161.1336015828745); // 8.352114133839941e-34
const chiTail = chisquare.sf(161.1336015828745, 4); // 8.352114133839941e-34
const zTail = normal.sf(25, 0, 1); // 3.056696706383018e-138

// Direct log-space densities (avoiding pdf underflow to 0)
const logP = normal.logpdf(100, 0, 1); // -5000.918938533205
const logVec = jStat([0, 100]).normal(0, 1).logpdf().toArray();
// [-0.9189385332046727, -5000.918938533205]

// Discrete & continuous quantiles
const kQuant = binomial.inv(0.016462853, 200, 0.3); // 46
const tQuant = noncentralt.inv(0.95, 10, 2); // 4.3574751786644015
const lQuant = laplace.inv(0.95, -1, 2); // 3.605170185988091
```

#### Skew-Normal, Non-Central F, Welch t-Test & 1D Bounded Optimization

jStat v2 also adds two continuous distributions, independent two-sample t-tests, and Brent's 1D bounded optimizer on both the `jStat` facade and pure-core ESM exports:

- **`skewnormal(location, scale, alpha)`:** Azzalini skew-normal distribution with all 10 methods (`pdf`, `logpdf`, `cdf`, `sf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`), reducing to `normal(location, scale)` when `alpha === 0` (with `inv` returning `-Infinity`/`Infinity` at `p = 0`/`1` and matching `normal.inv` on `0 < p < 1`; pure-core `skewnormal.sample` requires trailing `rng`).
- **`noncentralF(df1, df2, ncp)`:** Non-central F distribution with 8 methods (`pdf`, `logpdf`, `cdf`, `sf`, `inv`, `mean`, `sample`, `variance`), reducing to `centralF(df1, df2)` when `ncp === 0` and intentionally omitting `median` and `mode` (pure-core `noncentralF.sample` requires trailing `rng`).
- **`welchDof`, `welchttest`, and `ttest2`:** Exact unrounded Welch–Satterthwaite degrees of freedom (`welchDof(a, b)` or `welchDof(s1, n1, s2, n2)`), Welch's unequal-variance two-sample t-test (`welchttest(a, b, sides)`), and unified two-sample `ttest2(a, b, sides, equalVar)` defaulting to `sides = 2`, `equalVar = false` (Welch's test) with pooled Student's t-test when `equalVar = true`.
- **`optimize(f, lower, upper, options)` (`OptimizeOptions`, `OptimizeResult`):** Richard Brent's 1D bounded minimization and maximization (matching R `stats::optimize`), accepting numeric `tol` shorthand or `{ tol, maximum, maxIter }` and returning `{ x, objective, minimum?, maximum?, iterations, converged }`.

```js
import jStat, {
  skewnormal,
  noncentralF,
  welchDof,
  welchttest,
  ttest2,
  optimize,
  normal,
} from 'jstat';

// Skew-normal & non-central F (pure-core and facade)
const snCdf = skewnormal.cdf(1, 0, 1, 4); // 0.6826903101061197
const snDraw = skewnormal.sample(0, 1, 4, Math.random);
const ncfInv = jStat.noncentralF(5, 10, 4).inv(0.95); // 5.757512797052314
const ncfDraw = noncentralF.sample(5, 10, 4, Math.random);

// Welch & pooled two-sample t-tests
const a = [0, 5, 29, 3, 4];
const b = [9, 4, 5, 6, 4, 2, 3, 1, 2, 4];
const df = welchDof(a, b); // 4.154605213705262
const pWelch = welchttest(a, b); // 0.4722423667839748
const pPooled = ttest2(a, b, 2, true); // 0.28048607510982426

// 1D bounded optimization (minimization and maximization)
const minRes = optimize((x) => (x - 1 / 3) ** 2, 0, 1);
// { x: 0.3333333333333333, objective: 0, minimum: 0.3333333333333333, iterations: 5, converged: true }
const maxRes = jStat.optimize((x) => normal.pdf(x, 2.5, 1.2), -5, 10, { maximum: true });
// maxRes.maximum ≈ 2.5, maxRes.converged === true
```

### CommonJS

Both direct `require('jstat')` and destructured `{ jStat }` return the exact same callable `jStat` function (`jStat.jStat === jStat`):

```js
const jStat = require('jstat');
const { jStat: jStatAlias } = require('jstat');

console.log(jStat === jStatAlias); // true
console.log(jStat.mean([1, 2, 3, 4])); // 2.5
console.log(jStat([1, 2, 3]).sum()); // 6
```

### Browser (UMD / CDN) & AMD

Load the minified ES2020 UMD bundle from [jsDelivr](https://www.jsdelivr.com/package/npm/jstat) (replace `latest` with any pinned version such as `2.0.0`). In a browser script tag, `window.jStat` is exposed directly:

```html
<script src="https://cdn.jsdelivr.net/npm/jstat@latest/dist/jstat.min.js"></script>
<script>
  const dataset = [10, 12, 14, 16, 18];
  const j = window.jStat(dataset);
  const prob = window.jStat.normal.cdf(15, j.mean(), j.stdev());
</script>
```

Under an AMD loader, `dist/jstat.js` and `dist/jstat.min.js` register directly via `define` with no shim configuration required:

```js
define(['jstat'], function (jStat) {
  return jStat.mean([2, 4, 6]);
});
```

### TypeScript

jStat v2 ships compiler-generated per-format type declarations directly from `src/**/*.ts`, mapped in `package.json` `exports`:

- **ESM (`import`):** `./dist/jstat.d.mts` (and fallback `"types": "./dist/jstat.d.ts"`) exporting `default`, `jStat`, all 189 pure-core functions/namespaces, and public interfaces (`RungeKuttaOptions`, `OptimizeOptions`, `OptimizeResult`, `SkewnormalDistribution`, `NoncentralFDistribution`, `OlsResult`, `RegressTResult`, `JStatStatic`, `Rng`, etc.).
- **CommonJS (`require`):** `./dist/jstat.d.cts` emitting `export = jStat` so `moduleResolution: "NodeNext"` CJS consumers type-check accurately.

```ts
// ESM TypeScript (.ts / .mts)
import jStat, {
  mean,
  rungekutta,
  type OlsResult,
  type RungeKuttaOptions,
} from 'jstat';

const avg: number = mean([1, 2, 3]);
const opts: RungeKuttaOptions = {
  f: (t, u) => -2 * t * u,
  h: 0.1,
  p: 1,
  t0: 0,
  u0: 1,
  order: 4,
};
const y: number = rungekutta(opts);
const fit: OlsResult = jStat.models.ols([3, 5, 7], [[1, 1], [1, 2], [1, 3]]);
```

```ts
// NodeNext CommonJS TypeScript (.cts)
import jStat = require('jstat');

const { jStat: j2 } = jStat;
const total: number = j2([1, 2, 3]).sum();
```

## Development, Build, Test & Documentation

### Prerequisites

- **Node.js 22+** and **npm** (required for `node:test`, native `.ts` execution, Rollup, TypeScript, ESLint, and Prettier).
- **GNU Make** (optional, for `make` convenience targets).

### Common Commands

```bash
# Install exact locked devDependencies (package-lock.json is committed)
npm ci

# Build all ES2020 bundles, sourcemaps, and .d.ts / .d.mts / .d.cts declarations into dist/
npm run build

# Run the complete node:test suite (unit, compatibility, v2-fixes, UMD/CJS)
npm test

# Strict TypeScript type checking (tsc --noEmit)
npm run typecheck

# Lint with ESLint (zero warnings allowed) / auto-fix
npm run lint
npm run lint:fix

# Verify or apply Prettier formatting
npm run format:check
npm run format
```

### Makefile Targets

```bash
make core   # Builds dist/jstat.* via npm run build
make test   # Runs npm test
make doc    # Renders HTML API documentation from doc/md/ into dist/docs/
make clean  # Removes only dist/docs and .build-staging (preserves committed dist/jstat.* bundles)
```

## Migration Guide (1.x to 2.0)

jStat 2.0 preserves the full 1.x `jStat` facade surface (188 static keys — all 181 original 1.x keys plus `uppRegGamma`, `welchDof`, `welchttest`, `ttest2`, `optimize`, `skewnormal`, and `noncentralF` — 106 enumerable prototype keys — all 103 original 1.x prototype keys plus `anovaftest`, `skewnormal`, and `noncentralF` — 5 `jStat.utils` helpers, `jStat.models.ols`, and 25 probability distributions retaining every 1.x distribution method plus the additive `sf`, `logpdf`, `binomial.inv`, `noncentralt.inv`, `laplace.inv`, `skewnormal`, and `noncentralF` APIs totaling 211 static distribution methods and 10 prototype methods per distribution). Every deliberate behavioral change and bug fix from 1.x is documented below:

### Vector & Matrix Fixes

- **`geomean` precision:** Computed in log space using compensated summation with log-extrema clamping to avoid intermediate overflow, underflow, and drift. Compare floating-point results within tolerance (e.g., `jStat.geomean([4, 1, 1 / 32]) // ≈ 0.5`).
- **`quantiles(arr, [])` & single-observation handling:** Fixed the 1.x `[quantilesArray.length]` bug so an empty `quantilesArray` returns an empty array (`jStat.quantiles([1, 2, 3], []) // => []`) instead of `[0]`, and single-observation inputs (`arr.length === 1`) return `sorted[0]` for every finite requested probability (`jStat.quantiles([7], [0, 0.5, 1]) // => [7, 7, 7]`, and `NaN` for `NaN` probability).
- **`percentile` exclusive clamping & top-interval interpolation:**
  - Exclusive mode (`exclusive = true`) clamps out-of-range ranks to the array minimum/maximum instead of reading out-of-bounds indices (`jStat.percentile([15, 20, 35, 40, 50], 0, true) === 15`, `jStat.percentile([15, 20, 35, 40, 50], 1, true) === 50`).
  - Top-interval values now linearly interpolate instead of truncating (`jStat.percentile([1, 2, 3, 4], 0.9) // ≈ 3.7`, `jStat.percentile([15, 20, 35, 40, 50], 0.8, true) // ≈ 48`).
- **`unique` & `rank` key safety:** Backed by `Set` and `Map` instead of plain objects, so distinct types (`jStat.unique([1, '1']) // => [1, '1']`) and `Object.prototype` property names (`'constructor'`, `'toString'`) never collide.
- **`antidiag`, `cols`, `transpose`, and `extend`:**
  - `antidiag` fixes the 1.x `new Array(rows - 1)` off-by-one allocation and safely returns `[]` on empty input.
  - `cols([])` returns fallback `1` (matching `rows([])`) instead of throwing `TypeError`; `transpose([])` returns `[]` instead of indexing `arr[0]`.
  - `jStat.extend` copies own enumerable properties only using ES2020 `Object.prototype.hasOwnProperty.call`, ignoring inherited prototype properties.

### Full-Matrix Flattening

- When calling non-cumulative `jStat.fn` vector statistics on a multi-row matrix with `fullbool === true`, v2 flattens the matrix first rather than re-applying the statistic to column summaries:
  - `jStat([[1, 2], [3, 4]]).sumsqrd(true) === 30` (in 1.x, column-then-reapply produced `650`).
  - `jStat([[1, 2], [3, 4]]).sumsqerr(true) === 5` (in 1.x, column-then-reapply produced `0`).
  - `jStat([[1, 2], [3, 4]]).variance(true) === 1.25`, `jStat([[1, 2], [3, 4]]).range(true) === 3`, `jStat([[1, 2], [3, 4]]).meandev(true) === 1`, `jStat([[1, 2, 9], [3, 4, 5]]).median(true) === 3.5`.
- **Unchanged modes:** Column-wise mode (default, `fullbool` omitted/false) and associative statistics (`sum`, `min`, `max`, `product`, rectangular `mean`) keep their exact 1.x results. Cumulative methods `cumsum(true)` and `cumprod(true)` continue to operate row-wise rather than flattening.

### Linear Algebra, Numerical & Special Function Fixes

- **`det` ($O(n^3)$):** Replaced 1.x's $O(n!)$ Laplace cofactor recursion with $O(n^3)$ Gaussian elimination with `Math.abs` partial pivoting; `jStat.det([[5]]) === 5` (1.x returned `0`), and 20×20+ matrices complete in milliseconds.
- **`gauss_elimination`:** Pivots by absolute magnitude (`Math.abs`) rather than signed comparison, fixing negative diagonal pivots such as `[[-1, 1], [0, 1]]`.
- **`subtract`:** Removed 1.x's `|| 0` coercion so `NaN` operands, `Infinity - Infinity`, and shape mismatches properly propagate `NaN`.
- **`householder`:** Performs orthogonal Householder symmetric tridiagonalization (`P * A * P`), preserving symmetry and trace without mutating the input.
- **`gauss_quadrature(f, a, b, n)`:** Implemented $n$-point Gauss-Legendre numerical integration over `[a, b]` (exact for polynomials of degree $\le 2n - 1$; throws `RangeError` if `n` is not an integer $\ge 1$).
- **`cubic_spline(X, F, value)`:** Fixed to evaluate natural cubic splines ($c_0 = c_{n-1} = 0$) via an $O(n)$ Thomas tridiagonal solve (always threw in 1.x).
- **`randg(shape, n, m)`:** Fixed the matrix overload to return an `n x m` matrix of Gamma deviates (defaults to `n x n` when `m` is omitted; threw in 1.x).
- **`norm(arr, p)` (`p = 2` scaling):** Scales Euclidean 2-norms (default when `p` is omitted or `NaN`) by `max(|vec[i]|)` before squaring so extreme magnitudes avoid intermediate overflow and underflow while preserving `0`, `Infinity`, and `NaN` edge cases.

### Distribution Fixes & Contracts

- **`kumaraswamy.variance(alpha, beta)`:** Implemented (`beta * betafn(1 + 2 / alpha, beta) - mean^2`, returning `NaN` for non-positive parameters; threw not-implemented in 1.x).
- **`invgamma.variance(shape, scale)`:** Preserved and fully tested (`scale^2 / ((shape - 1)^2 * (shape - 2))` for `shape > 2`, else `undefined`).
- **`triangular.variance(a, b, c)`:** Computes pairwise differences divided by `6` before squaring (`((a - b) / 6)^2 + ((a - c) / 6)^2 + ((b - c) / 6)^2`), preventing intermediate overflow on large-scale parameters and cancellation under large location shifts.
- **`uniform.mode(a, b)` & `uniform.median(a, b)`:** `uniform.mode` is now implemented returning `(a + b) / 2`, and `uniform.median` is fixed to return `(a + b) / 2` instead of `NaN`.
- **`arcsine.mode(a, b)`:** Returns `undefined` without throwing (no single interior mode).
- **`pareto.mean(scale, shape)` & `pareto.median(scale, shape)`:** Fixed to `shape * scale / (shape - 1)` for `shape > 1` (else `undefined`) and `scale * 2^(1 / shape)`.
- **`poisson.sampleLarge(l)`:** Now honors `jStat.setRandom(fn)` / `jStat._random_fn` instead of calling `Math.random()` directly.
- **Distribution method set:** Preserves every 1.x distribution method and adds `sf` across all 25 distributions (cancellation-free direct upper-tail evaluation across 24 distributions; `1 - tukey.cdf` complement on `tukey`), direct log-space `logpdf` across all 24 distributions with `pdf` (`tukey` omits both `pdf` and `logpdf`), `binomial.inv`, `noncentralt.inv`, `laplace.inv`, `skewnormal` (all 10 methods), and `noncentralF` (8 methods, omitting `median` and `mode`), alongside `uppRegGamma`, `welchDof`, `welchttest`, `ttest2`, and `optimize`, while keeping all other omitted 1.x distribution methods unchanged.

### Hypothesis Tests & Regression

- **`models.ols(endog, exog)` cancellation fixes:** Computes coefficient standard errors directly from `sub.SSR`, two-sided `t.p` via `2 * studentt.sf`, overall `f.F_statistic` / `f.pvalue` via `SSE / SSR` and `centralF.sf`, and `adjust_R2` via `SSR / SST`, eliminating `1 - R^2` and `1 - cdf` catastrophic cancellation on ill-conditioned designs (such as NIST StRD Filip) while preserving 1.x `NaN` p-values on infinite zero-residual statistics.
- **`regresst` & `matrixmult`:** Coefficient p-values in `jStat.regresst` now use residual degrees of freedom `n - p` (fixing 1.x's double subtraction `n - p - 2` and matching R `lm` and `jStat.models.ols`), and `matrixmult` multiplies plain matrices directly without inner-loop `toArray()` re-allocations.
- **`jStat.fn.anovaftest`:** Added the properly spelled enumerable instance alias `jStat.fn.anovaftest === jStat.fn.anovaftes` while retaining `jStat.fn.anovaftes` for 1.x backwards compatibility.
- **`oneSidedDifferenceOfProportions` & `twoSidedDifferenceOfProportions`:** Accept sample proportions in `[0, 1]` inclusive, return `NaN` when both proportions are `0` or both are `1` (zero pooled standard error), and throw `Error('Proportions should be between 0 and 1, inclusive')` when either proportion is `< 0` or `> 1`.

### Packaging, Architecture & Tooling

- **ES2020 published bundles:** Replaces 1.x ES5 concatenation with Rollup-built ES2020 UMD, minified UMD, CJS, and ESM outputs plus sourcemaps, exposing conditional `exports` while preserving `./dist/*` and `./package.json` deep imports.
- **Per-format TypeScript declarations:** Ships generated `dist/jstat.d.ts`, `dist/jstat.d.mts`, and `dist/jstat.d.cts` (`export = jStat`).
- **Modular TypeScript source layout:** Removed legacy concatenated `src/*.js` fragments (`src/_header.js`, `src/core.js`, etc.); all source lives in modular strict TypeScript barrels under `src/core/` and `src/facade/`.
- **Safe `make clean` & modern tooling:** `make clean` only deletes `dist/docs` and `.build-staging` (never removing committed `dist/jstat.*` bundles), `make test` delegates to `npm test` (`node:test`), and `package-lock.json` is committed for reproducible `npm ci` installs.

## Contributing

Pull requests are welcome. Before opening a PR, please verify all quality gates pass locally:

```bash
npm ci
npm run build
npm test
npm run typecheck
npm run lint
npm run format:check
```

## License

MIT — see [LICENSE](LICENSE).
