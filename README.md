# [jStat](https://jstat.github.io/all.html) — JavaScript Statistical Library

[![npm version](https://badge.fury.io/js/jstat.svg)](https://badge.fury.io/js/jstat)
[![jsDelivr Hits](https://data.jsdelivr.com/v1/package/npm/jstat/badge?style=rounded)](https://www.jsdelivr.com/package/npm/jstat)

**jStat v2.0.0** is a zero-dependency statistical and numerical library for JavaScript and TypeScript. Built as a clean-room strict TypeScript ESM core (`src/core/`) paired with a 1.x-compatible facade (`src/facade/`), jStat ships ES2020 bundles with tree-shakeable named exports (`"sideEffects": false`) and built-in per-format TypeScript declarations while preserving the full `jStat` API surface (181 static keys, 104 enumerable prototype keys, 23 probability distributions, linear algebra, hypothesis tests, OLS models, and regression utilities).

Full API reference is available in the [documentation](https://jstat.github.io/all.html).

> **Package name notice:** Install the all-lowercase `jstat` package from npm (the legacy mixed-case `jStat` package is deprecated).

## Runtime & Toolchain Support

- **Runtime floor (ES2020):** Modern evergreen browsers and **Node.js 14+** (`ADR-007`). Zero runtime dependencies.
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

#### Pure-Core Named Export Signatures (`ADR-006`)

All 182 pure-core named exports in `src/core/` are strictly side-effect-free. Two families differ intentionally from the 1.x `jStat` facade signatures:

1. **Explicit `rng` on all 21 samplers:** Pure-core samplers never call `Math.random()` internally and throw a `TypeError` if `rng` is omitted. Pass an explicit `rng: () => number` function (such as `Math.random` or a seeded PRNG):
   - Matrix & special samplers (3): `rand(rows, rng)` / `rand(rows, cols, rng)`, `randn(rng)` / `randn(n, rng)` / `randn(n, m, rng)`, `randg(rng)` / `randg(shape, rng)` / `randg(shape, n, rng)` / `randg(shape, n, m, rng)`.
   - Distribution samplers (18 methods across 16 distributions): `arcsine.sample`, `beta.sample`, `cauchy.sample`, `centralF.sample`, `chisquare.sample`, `exponential.sample`, `gamma.sample`, `invgamma.sample`, `laplace.sample`, `lognormal.sample`, `normal.sample`, `poisson.sample`, `poisson.sampleSmall`, `poisson.sampleLarge`, `studentt.sample`, `triangular.sample`, `uniform.sample`, and `weibull.sample` each take a trailing `rng` argument.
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
<script src="//cdn.jsdelivr.net/npm/jstat@latest/dist/jstat.min.js"></script>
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

### TypeScript (`ADR-008`)

jStat v2 ships compiler-generated per-format type declarations directly from `src/**/*.ts`, mapped in `package.json` `exports`:

- **ESM (`import`):** `./dist/jstat.d.mts` (and fallback `"types": "./dist/jstat.d.ts"`) exporting `default`, `jStat`, all 182 pure-core functions/namespaces, and public interfaces (`RungeKuttaOptions`, `OlsResult`, `RegressTResult`, `JStatStatic`, `Rng`, etc.).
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

jStat 2.0 preserves the full 1.x `jStat` facade surface (181 static keys, all 103 original prototype keys plus `anovaftest`, 5 `jStat.utils` helpers, `jStat.models.ols`, and all 23 distributions with their 1.x method set per `ADR-009`). Every deliberate behavioral change and bug fix from 1.x is documented below:

### Vector & Matrix Fixes (`AC-01`, `ADR-004`, `ADR-005`)

- **`geomean` precision:** Computed in log space using compensated summation with log-extrema clamping to avoid intermediate overflow, underflow, and drift. Compare floating-point results within tolerance (e.g., `jStat.geomean([4, 1, 1 / 32]) // ≈ 0.5`).
- **`quantiles(arr, [])`:** Fixed the 1.x `[quantilesArray.length]` bug; an empty `quantilesArray` now returns an empty array (`jStat.quantiles([1, 2, 3], []) // => []`) instead of `[0]`.
- **`percentile` exclusive clamping (`ADR-005`) & top-interval interpolation (`ADR-004`):**
  - Exclusive mode (`exclusive = true`) clamps out-of-range ranks to the array minimum/maximum instead of reading out-of-bounds indices (`jStat.percentile([15, 20, 35, 40, 50], 0, true) === 15`, `jStat.percentile([15, 20, 35, 40, 50], 1, true) === 50`).
  - Top-interval values now linearly interpolate instead of truncating (`jStat.percentile([1, 2, 3, 4], 0.9) // ≈ 3.7`, `jStat.percentile([15, 20, 35, 40, 50], 0.8, true) // ≈ 48`).
- **`unique` & `rank` key safety:** Backed by `Set` and `Map` instead of plain objects, so distinct types (`jStat.unique([1, '1']) // => [1, '1']`) and `Object.prototype` property names (`'constructor'`, `'toString'`) never collide.
- **`antidiag`, `cols`, `transpose`, and `extend`:**
  - `antidiag` fixes the 1.x `new Array(rows - 1)` off-by-one allocation and safely returns `[]` on empty input.
  - `cols([])` returns fallback `1` (matching `rows([])`) instead of throwing `TypeError`; `transpose([])` returns `[]` instead of indexing `arr[0]`.
  - `jStat.extend` copies own enumerable properties only using ES2020 `Object.prototype.hasOwnProperty.call`, ignoring inherited prototype properties.

### Full-Matrix Flattening (`AC-03`, `ADR-003`)

- When calling non-cumulative `jStat.fn` vector statistics on a multi-row matrix with `fullbool === true`, v2 flattens the matrix first rather than re-applying the statistic to column summaries:
  - `jStat([[1, 2], [3, 4]]).sumsqrd(true) === 30` (in 1.x, column-then-reapply produced `650`).
  - `jStat([[1, 2], [3, 4]]).sumsqerr(true) === 5` (in 1.x, column-then-reapply produced `0`).
  - `jStat([[1, 2], [3, 4]]).variance(true) === 1.25`, `jStat([[1, 2], [3, 4]]).range(true) === 3`, `jStat([[1, 2], [3, 4]]).meandev(true) === 1`, `jStat([[1, 2, 9], [3, 4, 5]]).median(true) === 3.5`.
- **Unchanged modes:** Column-wise mode (default, `fullbool` omitted/false) and associative statistics (`sum`, `min`, `max`, `product`, rectangular `mean`) keep their exact 1.x results. Cumulative methods `cumsum(true)` and `cumprod(true)` continue to operate row-wise rather than flattening.

### Linear Algebra, Numerical & Special Function Fixes (`AC-02`, `AC-04`, `ADR-004`)

- **`det` ($O(n^3)$):** Replaced 1.x's $O(n!)$ Laplace cofactor recursion with $O(n^3)$ Gaussian elimination with `Math.abs` partial pivoting; `jStat.det([[5]]) === 5` (1.x returned `0`), and 20×20+ matrices complete in milliseconds.
- **`gauss_elimination`:** Pivots by absolute magnitude (`Math.abs`) rather than signed comparison, fixing negative diagonal pivots such as `[[-1, 1], [0, 1]]`.
- **`subtract`:** Removed 1.x's `|| 0` coercion so `NaN` operands, `Infinity - Infinity`, and shape mismatches properly propagate `NaN`.
- **`householder`:** Performs orthogonal Householder symmetric tridiagonalization (`P * A * P`), preserving symmetry and trace without mutating the input.
- **`gauss_quadrature(f, a, b, n)`:** Implemented $n$-point Gauss-Legendre numerical integration over `[a, b]` (exact for polynomials of degree $\le 2n - 1$; throws `RangeError` if `n` is not an integer $\ge 1$).
- **`cubic_spline(X, F, value)` (`ADR-004`):** Fixed to evaluate natural cubic splines ($c_0 = c_{n-1} = 0$) via an $O(n)$ Thomas tridiagonal solve (always threw in 1.x).
- **`randg(shape, n, m)` (`ADR-004`):** Fixed the matrix overload to return an `n x m` matrix of Gamma deviates (defaults to `n x n` when `m` is omitted; threw in 1.x).

### Distribution Fixes & Contracts (`AC-04`, `AC-06`, `AC-10`, `ADR-001`, `ADR-009`, `ADR-011`)

- **`kumaraswamy.variance(alpha, beta)` (`ADR-001`):** Implemented (`beta * betafn(1 + 2 / alpha, beta) - mean^2`, returning `NaN` for non-positive parameters; threw not-implemented in 1.x).
- **`invgamma.variance(shape, scale)`:** Preserved and fully tested (`scale^2 / ((shape - 1)^2 * (shape - 2))` for `shape > 2`, else `undefined`).
- **`uniform.mode(a, b)` & `uniform.median(a, b)`:** `uniform.mode` is now implemented returning `(a + b) / 2` (`AC-04`), and `uniform.median` is fixed to return `(a + b) / 2` instead of `NaN` (`AC-10`).
- **`arcsine.mode(a, b)` (`ADR-011`):** Returns `undefined` without throwing (no single interior mode).
- **`pareto.mean(scale, shape)` & `pareto.median(scale, shape)` (`AC-10`):** Fixed to `shape * scale / (shape - 1)` for `shape > 1` (else `undefined`) and `scale * 2^(1 / shape)`.
- **`poisson.sampleLarge(l)` (`AC-06`):** Now honors `jStat.setRandom(fn)` / `jStat._random_fn` instead of calling `Math.random()` directly.
- **Distribution method set (`ADR-009`):** Keeps the existing 1.x method set per distribution unchanged (no synthetic methods added where 1.x had none).

### Hypothesis Tests & Regression (`AC-05`, `AC-08`)

- **`regresst` & `matrixmult` (`AC-05`):** Coefficient p-values in `jStat.regresst` now use residual degrees of freedom `n - p` (fixing 1.x's double subtraction `n - p - 2` and matching R `lm` and `jStat.models.ols`), and `matrixmult` multiplies plain matrices directly without inner-loop `toArray()` re-allocations.
- **`jStat.fn.anovaftest` (`AC-08`):** Added the properly spelled enumerable instance alias `jStat.fn.anovaftest === jStat.fn.anovaftes` while retaining `jStat.fn.anovaftes` for 1.x backwards compatibility.

### Packaging, Architecture & Tooling (`AC-06`–`AC-09`, `ADR-002`, `ADR-006`–`ADR-008`, `ADR-010`)

- **ES2020 published bundles (`ADR-007`):** Replaces 1.x ES5 concatenation with Rollup-built ES2020 UMD, minified UMD, CJS, and ESM outputs plus sourcemaps, exposing conditional `exports` while preserving `./dist/*` and `./package.json` deep imports (`AC-07`).
- **Per-format TypeScript declarations (`ADR-008`):** Ships generated `dist/jstat.d.ts`, `dist/jstat.d.mts`, and `dist/jstat.d.cts` (`export = jStat`).
- **Modular TypeScript source layout (`AC-08`, `ADR-002`):** Removed legacy concatenated `src/*.js` fragments (`src/_header.js`, `src/core.js`, etc.); all source lives in modular strict TypeScript barrels under `src/core/` and `src/facade/`.
- **Safe `make clean` & modern tooling (`AC-09`, `ADR-010`):** `make clean` only deletes `dist/docs` and `.build-staging` (never removing committed `dist/jstat.*` bundles), `make test` delegates to `npm test` (`node:test`), and `package-lock.json` is committed for reproducible `npm ci` installs.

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
