# jStat v2 Specification — Clean-Room Analyzable TypeScript Rewrite

## 1. Objective & Experiment Context

Modernize and rewrite **jStat** (currently frozen at `1.x` / `v1.9.6`, commit `72f367f`, ~4,600 LOC across 10 concatenated ES5 files) into **jStat v2.0.0**: a clean, modular, zero-dependency, statically analyzable TypeScript statistical library built through **Setsumei Code Factory**.

### Core Strategy (Two-Phase Clean-Room Rewrite)
1. **Phase 1 — Safety Net First (`M01`):** Modernize the existing Vows.js test suite to Node's built-in `node:test` and expand it into a complete, deterministic behavioral & numerical oracle running against the existing `1.x` `dist/jstat.js` build.
2. **Phase 2 — Clean-Room TypeScript Rewrite (`M02`–`M05`):** Rewrite the entire library from scratch in strict TypeScript ESM (`ts-esm`) split into a **100% Setsumei-analyzable pure functional core** (`src/core/**/*.ts`) and a **thin 1.x-compatible facade** (`src/facade/**/*.ts`), verified continuously against the `M01` test contract plus new v2 bug-fix, named-export, bundle-format, and TypeScript type tests.

---

## 2. Public API & Backwards Compatibility Contract

### 2.1 100% 1.x Compatibility via Thin Facade
Every public symbol present on `1.x` `dist/jstat.js` (verified at runtime: **181 static keys** on `jStat`, **103 prototype keys** on `jStat.prototype`, **5 keys** on `jStat.utils`, **1 key** on `jStat.models`, and **23 distributions**) MUST remain supported on the default `jStat` export:

- **Module loading & global compatibility:**
  - CommonJS: `const jStat = require('jstat')` AND `const { jStat } = require('jstat')` (`jStat.jStat === jStat`).
  - ESM: `import jStat from 'jstat'` AND tree-shakeable named exports `import { mean, stdev, normal, gammafn, ols } from 'jstat'`.
  - UMD / Browser: `dist/jstat.js` and `dist/jstat.min.js` exposing `window.jStat` (and AMD `define`).
- **Constructor & Prototype:**
  - `jStat(...)` callable with or without `new`, supporting vector (`[1,2,3]`), matrix (`[[1,2],[3,4]]`), mapping callback (`jStat(arr, fn)`), sequence (`jStat(min, max, length, fn)`), clone (`jStat(existing)`), and empty (`jStat()`) modes.
  - `jStat.fn === jStat.prototype`, `jStat._init`, array-like numeric indices (`this[0]`, `length`), `toArray()`, `push`, `sort`, `splice`, `slice`, `map`, `cumreduce`, `alter`.
  - `jStat._random_fn` (default `Math.random`) and `jStat.setRandom(fn)` (throws `TypeError` if non-function).
  - `jStat.extend(obj, ...rest)` and `jStat.fn.extend(...)`.
  - Instance chaining with optional deferred callbacks (`setTimeout` pattern).
- **Core Utilities (`jStat.utils`):** `calcRdx`, `isArray`, `isFunction`, `isNumber`, `toVector`.
- **Core Matrix/Sequence Statics:** `create`, `zeros`, `ones`, `rand`, `identity`, `rows`, `cols`, `dimensions`, `row`, `rowa`, `col`, `cola`, `diag`, `antidiag`, `transpose`, `map`, `cumreduce`, `alter`, `copy`, `slice`, `sliceAssign`, `symmetric`, `clear`, `diagonal`, `seq`, `arange`.
- **Vector Statistics (37 statics + instance wrappers):** `sum`, `sumsqrd`, `sumsqerr`, `sumrow`, `product`, `min`, `max`, `unique`, `mean`, `meansqerr`, `geomean`, `median`, `cumsum`, `cumprod`, `diff`, `rank`, `mode`, `range`, `variance`, `pooledvariance`, `deviation`, `stdev`, `pooledstdev`, `meandev`, `meddev`, `coeffvar`, `quartiles`, `quantiles`, `percentile`, `percentileOfScore`, `histogram`, `covariance`, `corrcoeff`, `spearmancoeff`, `stanMoment`, `skewness`, `kurtosis`.
- **Special Functions (21 statics + prototype bindings `gammafn`, `gammaln`, `factorial`, `factorialln`, `randn`):** `gammaln`, `loggam`, `gammafn`, `gammap`, `lowRegGamma`, `gammapinv`, `factorial`, `factorialln`, `combination`, `combinationln`, `permutation`, `betafn`, `betaln`, `betacf`, `ibeta`, `ibetainv`, `erf`, `erfc`, `erfcinv`, `randn`, `randg`.
- **Distributions (23 distributions, static + constructor `jStat.dist(a,b,c)` + instance `jStat(data).dist(a,b,c)`):**
  `arcsine`, `beta`, `binomial`, `cauchy`, `centralF`, `chisquare`, `exponential`, `gamma`, `hypgeom`, `invgamma`, `kumaraswamy`, `laplace`, `lognormal`, `negbin`, `noncentralt`, `normal`, `pareto`, `poisson` (including `sampleSmall` / `sampleLarge`), `studentt`, `triangular`, `tukey`, `uniform`, `weibull`.
- **Linear Algebra & Numerical Methods (35 statics + instance arithmetic wrappers):**
  `add`, `subtract`, `divide`, `multiply`, `outer`, `dot`, `pow`, `exp`, `log`, `abs`, `norm`, `angle`, `aug`, `inv`, `det`, `gauss_elimination`, `gauss_jordan`, `triaUpSolve`, `triaLowSolve`, `lu`, `cholesky`, `QR`, `householder`, `lstsq`, `gauss_jacobi`, `gauss_seidel`, `SOR`, `jacobi`, `rungekutta`, `romberg`, `richardson`, `simpson`, `gauss_quadrature`, `hermite`, `lagrange`, `cubic_spline`, `PCA`.
- **Statistical Hypothesis Tests & Intervals (14 statics + instance wrappers including `anovaftes` alias & fixed `anovaftest`, `oneSidedDifferenceOfProportions`, `twoSidedDifferenceOfProportions`):**
  `zscore`, `ztest`, `tscore`, `ttest`, `anovafscore`, `anovaftest`, `ftest`, `qscore`, `qtest`, `tukeyhsd`, `normalci`, `tci`, `significant`.
- **Models & Regression:**
  - `jStat.models.ols(endog, exog)`
  - `buildxmatrix`, `builddxmatrix`, `buildjxmatrix`, `buildymatrix`, `buildjymatrix`, `matrixmult`, `xtranspx`, `xtranspxinv`, `regress`, `regresst`, `jMatYBar`, `residuals`, `ssr`, `sse`, `sst`, `matrixsubtract`.

### 2.2 New v2 Capabilities
- **Tree-shakeable ESM named exports** from `src/index.ts` (every pure core function and distribution namespace exported directly without requiring the dynamic `jStat` facade).
- **Compiler-generated TypeScript declarations** (`dist/jstat.d.ts`) produced directly from `src/**/*.ts` (no hand-maintained `.d.ts` drift).
- **Explicit bug fixes over `1.x`** (locked by tests in `M01` and activated/verified in `M02`–`M05`):
  1. `geomean`: floating-point precision tolerance & safe handling (fix the 7 broken `1.x` Vows tests).
  2. `det`: replace $O(n!)$ recursive Laplace cofactor expansion with $O(n^3)$ LU/Gaussian elimination with partial pivoting (must handle 20×20+ matrices in milliseconds while matching exact determinants).
  3. `gauss_elimination`: fix partial pivoting comparison (`Math.abs(pivot) < Math.abs(a[k][i])`, not signed `pivot < ...`).
  4. `subtract`: remove `|| 0` that silently turned `NaN` into `0`.
  5. `quantiles`: fix `const quantileVals = [quantilesArray.length]` bug (empty `quantilesArray` must return `[]`, not `[0]`).
  6. `percentile`: fix out-of-bounds `_arr[-1]` indexing when `k = 0` and `exclusive = true`.
  7. `unique` / `rank`: replace plain `{}` maps with `Set`/`Map` so numeric keys and `Object.prototype` names cannot collide.
  8. `antidiag`: fix `new Array(rows - 1)` off-by-one allocation; guard `cols`/`transpose` on empty arrays; guard `extend` with `Object.hasOwn`.
  9. `jStat.fn` full-matrix mode (`fullbool === true`): flatten the matrix before computing non-associative vector stats (`median`, `variance`, `stdev`, `mode`, `geomean`, `skewness`, `kurtosis`, etc.) instead of taking e.g. median-of-medians or variance-of-variances, while preserving existing exact behavior for associative stats (`sum`, `min`, `max`, `mean` on rectangular matrices).
  10. Unimplemented stubs: implement `invgamma.variance` (`beta^2 / ((alpha - 1)^2 * (alpha - 2))` for `alpha > 2`, else `undefined`), `gauss_quadrature` (Gauss-Legendre numerical integration `gauss_quadrature(f, a, b, n)`), and define mathematically sound behavior for `uniform.mode` (returns `(a + b) / 2` or documented boundary) and `arcsine.mode` (`undefined` / documented bimodal endpoints instead of crashing unexpectedly—preserve explicit documented contract).
  11. `regression.js`: fix `matrixmult` inner-loop `toArray()` re-allocation, fix `regresst` degrees of freedom (`jStat.ftest` / `jStat.ttest` arguments), and provide full test coverage.
  12. `jStat.fn.anovaftest`: add properly spelled alias while keeping `jStat.fn.anovaftes` for `1.x` compatibility.
  13. `Makefile`: never run `rm -rf dist` in a way that destroys committed/generated artifacts unexpectedly; align with `npm run build` / `npm test`.

---

## 3. Target Architecture & Setsumei Static Analyzability

### 3.1 Strict Pure Functional Core (`src/core/**/*.ts`)
All mathematical algorithms live in `src/core/**/*.ts` and MUST satisfy **Setsumei `ts-controlled-module@1`** (strict mode, `exit=0`, `0` diagnostics) plus `code_factory` structure ceilings (`<= 800` LOC/file, `<= 30` functions/file, `<= 150` LOC/function, nesting `<= 6`, positional params `<= 5`, `0` circular relative imports, `0` `any` receivers):
- **Pure leaf boundary (`core-is-pure-leaf`):** `src/core/**/*.ts` imports ONLY sibling `src/core/**/*.ts`. Zero Node I/O, zero globals mutation, zero `setTimeout`, zero facade imports.
- **Analyzability idioms:**
  - Plain exported TypeScript functions and interfaces/types only (no own classes, no `extends`, no getters/setters, no `.call`/`.apply`/`.bind`, no `Object.assign`, no computed member calls, no `arguments`).
  - Always wrap stdlib math functions in explicit arrow callbacks (`arr.map((x) => Math.log(x))`, NEVER `arr.map(Math.log)`).
  - Pure sampling functions accept an explicit `rng: () => number` parameter (injected by facade/caller) so core distributions are 100% deterministic under test and cleanly isolate `Math.random`.
- **Target module layout (designed for parallel factory waves with minimal merge overlap):**
  - `src/core/types.ts` — shared numeric/matrix/vector/OLS/result interfaces
  - `src/core/utils.ts` — `isArray`, `isFunction`, `isNumber`, `toVector`, `calcRdx`
  - `src/core/matrix.ts` — matrix creation, access, slicing, transpose, map, cumreduce, alter, seq, arange, copy, symmetric, clear, diagonal
  - `src/core/vector.ts` — vector descriptive statistics & correlations
  - `src/core/special.ts` — gamma, beta, erf, combinatorics, `randn`, `randg`
  - `src/core/distributions/continuous-location.ts` — `normal`, `cauchy`, `laplace`, `lognormal`, `studentt`, `noncentralt`
  - `src/core/distributions/continuous-gamma.ts` — `gamma`, `invgamma`, `chisquare`, `exponential`, `weibull`, `centralF`
  - `src/core/distributions/continuous-bounded.ts` — `beta`, `uniform`, `triangular`, `arcsine`, `kumaraswamy`, `pareto`, `tukey`
  - `src/core/distributions/discrete.ts` — `binomial`, `negbin`, `hypgeom`, `poisson`
  - `src/core/distributions/index.ts` — barrel re-exports
  - `src/core/linalg/arithmetic.ts` — `add`, `subtract`, `divide`, `multiply`, `outer`, `dot`, `pow`, `exp`, `log`, `abs`, `norm`, `angle`
  - `src/core/linalg/decomposition.ts` — `aug`, `inv`, `det`, `gauss_elimination`, `gauss_jordan`, `triaUpSolve`, `triaLowSolve`, `lu`, `cholesky`, `QR`, `householder`, `lstsq`
  - `src/core/linalg/solvers.ts` — `gauss_jacobi`, `gauss_seidel`, `SOR`, `jacobi`, `PCA`
  - `src/core/linalg/numerical.ts` — `rungekutta`, `romberg`, `richardson`, `simpson`, `gauss_quadrature`, `hermite`, `lagrange`, `cubic_spline`
  - `src/core/linalg/index.ts` — barrel re-exports
  - `src/core/hypothesis.ts` — z/t/F/Tukey tests, confidence intervals, proportions
  - `src/core/models.ts` — `ols`
  - `src/core/regression.ts` — matrix regression helpers

### 3.2 Thin Compatibility Facade (`src/facade/**/*.ts`) & Entrypoint (`src/index.ts`)
- `src/facade/` wraps `src/core/**` to provide the exact `1.x` `jStat` callable constructor, `jStat.prototype` (`jStat.fn`), distribution constructors (`jStat.normal(mu, sigma)`), `setTimeout` callback chaining, and `jStat.setRandom` / `jStat._random_fn`.
- Uses explicit static delegation functions (avoiding dynamic string-split loops and `eval`/`new Function` entirely) and stays strictly typed.
- `src/index.ts` exports `default jStat` (with `jStat.jStat = jStat`) AND re-exports all pure `src/core/**` symbols as named exports.

### 3.3 Build, Tooling & Verification
- **Runtime dependencies:** none (`0` production dependencies).
- **Dev dependencies:** `typescript`, `rollup`, `@rollup/plugin-typescript` (or `tslib`/Rollup TS compilation + `rollup-plugin-dts` or `tsc --emitDeclarationOnly`), `@rollup/plugin-terser`, `eslint`, `prettier`, `eslint-config-prettier`.
- **Outputs:** `dist/jstat.js` (UMD), `dist/jstat.min.js` (minified UMD), `dist/jstat.cjs.js` (CJS), `dist/jstat.esm.mjs` (ESM), `dist/jstat.d.ts` (generated types), plus sourcemaps.
- **Test runner:** Node built-in `node:test` + `node:assert/strict` (zero test-runner dependencies).
- **Quality gates:**
  - `npm test` — builds and passes 100% of unit, invariant, oracle, compatibility, and bundle-load tests.
  - `npm run typecheck` — `tsc --noEmit` passes across `src/` and `test/types/`.
  - `npm run lint` & `npm run format:check` — `0` errors, `0` warnings.
  - Setsumei strict gate (`setsumei check --strict`) — `ACCEPTED (exit=0)` on `src/core/**/*.ts`.
  - Diff line coverage `>= 80%` (targeting `>= 95%` overall coverage on `src/core/**`).

---

## 4. Milestone Roadmap

### Milestone 1 (`M01`): Modernize & Complete Test Suite Against `1.x` Baseline
- Migrate all 114 existing Vows.js test files to `node:test` + `node:assert/strict`, removing `vows` and global `test/env.js`.
- Add shared deterministic test helpers (`test/helpers.js`: `assertApproxEqual`, `assertRelativeEqual`, deterministic seeded PRNG).
- Rename `test/test/anovafscore.js` → `test/test/anovafscore-test.js` so all tests match the test glob.
- Expand tests to cover **every** public API across `core`, `vector`, `special` (all 21 functions), `distribution` (all 23 distributions + instance constructors & chaining), `linearalgebra` (adding iterative solvers, ODE/quadrature, interpolation, `householder`, `PCA`), `test` (adding `tscore`, `ttest`, `ftest`, `anovaftest`, `tukeyhsd`, `normalci`, `tci`, `significant`), `models`, `regression` (new suite), and `compat` (exact 181 static + 103 prototype contract, UMD/CJS checks).
- Document & segregate known `1.x` bug assertions (e.g., `v2` target expectations marked cleanly or isolated in a `test/v2-fixes/` spec or clearly gated against `1.x` baseline) so `npm test` passes 100% green on `1.x` at the end of `M01` and establishes the immutable regression floor for `M02`–`M05`.
- Note: Do NOT rewrite `src/*.js` in `M01`; keep `1.x` `dist/jstat.js` intact as the test oracle (except updating `package.json` test script and devDependencies to drop `vows`).

### Milestone 2 (`M02`): TypeScript ESM Foundation & Pure Core (Utils, Matrix, Vector, Special)
- Establish TypeScript ESM toolchain (`tsconfig.json`, Rollup TS build configuration, ESLint + Prettier, strict `.factory/rules.yml` for `src/core/**/*.ts`).
- Implement `src/core/types.ts`, `src/core/utils.ts`, `src/core/matrix.ts`, `src/core/vector.ts`, and `src/core/special.ts` with comprehensive direct unit + mathematical-invariant tests (fixing `geomean`, `quantiles`, `percentile`, `unique`/`rank`, `antidiag`, empty-array guards).

### Milestone 3 (`M03`): Pure Core Distributions (All 23 Distributions)
- Implement `src/core/distributions/{continuous-location,continuous-gamma,continuous-bounded,discrete,index}.ts` in parallel waves.
- Fix `invgamma.variance` and ensure every distribution passes PDF/CDF/INV round-trip (`cdf(inv(p)) ≈ p`), moment formulas, boundary checks, and seeded deterministic sampling tests against R/SciPy reference values.

### Milestone 4 (`M04`): Pure Core Linear Algebra, Hypothesis Tests, Models & Regression
- Implement `src/core/linalg/{arithmetic,decomposition,solvers,numerical,index}.ts`, `src/core/hypothesis.ts`, `src/core/models.ts`, and `src/core/regression.ts`.
- Fix `det()` to $O(n^3)$ LU/Gaussian elimination, fix `gauss_elimination` pivoting, fix `subtract` `NaN` handling, implement `gauss_quadrature`, and fix `regression.ts` (`regress`, `regresst`, `matrixmult`).

### Milestone 5 (`M05`): 1.x Facade, Entrypoint Cutover, Bundle & Type Verification, Docs & CI
- Implement `src/facade/**/*.ts` and `src/index.ts` (default `jStat` + tree-shakeable named exports).
- Switch Rollup build to compile `src/index.ts` → `dist/jstat.{js,min.js,cjs.js,esm.mjs,d.ts}`, remove legacy concatenated `src/*.js` files (`_header.js`, `_footer.js`, legacy monoliths), and activate all v2 bug-fix assertions against the full `M01` test suite.
- Add TypeScript consumer type tests (`test/types/`), ESM/CJS/UMD smoke tests, GitHub Actions CI (`.github/workflows/ci.yml`), updated `package.json` (`2.0.0`, `exports`, `types`), cleaned `Makefile`, and modernized `README.md` + API docs.
