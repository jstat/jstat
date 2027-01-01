## Overview

### Description

jStat v2.0.0 is a zero-dependency statistical library written in strict TypeScript that allows you to perform advanced statistical and numerical operations in JavaScript without a dedicated statistical language (e.g. MATLAB or R). It is available on npm as `jstat` and on [GitHub](https://github.com/jstat/jstat).

### Architecture

In jStat 2.0, all mathematical and statistical algorithms live in a pure functional TypeScript ESM core (`src/core/`), while a thin 1.x-compatible facade (`src/facade/`) wraps those pure functions to provide the callable `jStat` constructor, static methods, prototype wrappers, distribution constructors, and deferred callback chaining.

Calculations are exposed in three complementary forms:

* *Pure-core named exports* (`import { mean, stdev, normal } from 'jstat'`) for direct tree-shakeable calls on plain arrays and numbers.
* *Static methods on `jStat`* (`jStat.min( arr )`) that almost always return native JavaScript values.
* *Instance methods on `jStat.prototype` (`jStat.fn`)* (`jStat( arr ).min()`) that wrap vectors or matrices and support fluent chaining and deferred callbacks.

Here is a simple example comparing static methods, instance methods, and pure-core named exports:

    var myVect = [2, 6, 4, 7, 2, 7, 4],
        jObj = jStat( myVect );

    // calculate the sum of the vector
    jStat.sum( myVect ) === 32;
    jObj.sum() === 32;

To run several operations on a vector in sequence with deferred callbacks, pass callback functions to chain execution on a `jStat` instance:

    jObj.sum( function( val ) {
        // val === 32
    }).min( function( val ) {
        // val === 2
    }).max( function( val ) {
        // val === 7
    }).stdev( function( val ) {
        // val is the population standard deviation
    });

Each callback executes in an asynchronous queue (`setTimeout`), which helps avoid blocking the event loop on large data sets. For ordinary workloads where you want results immediately (or need to coordinate multiple vectors before rendering), call the methods synchronously instead of passing callbacks:

    var rows = [[1, 2, 3, 4], [5, 6, 7, 8]],
        means = rows.map( function( row ) { return jStat.mean( row ); }),
        stdevs = rows.map( function( row ) { return jStat.stdev( row ); });

If you do use asynchronous callbacks across multiple `jStat` instances, wrap each chain's final callback in a `Promise` and wait with `Promise.all(...)`.

Shorthand constructor and chaining examples:

    jStat( 0, 1, 11 );        // equivalent to jStat( jStat.seq( 0, 1, 11 ) )
    jStat().rand( 4, 4 );     // equivalent to jStat( jStat.rand( 4, 4 ) )

    jStat().create( 5, function( x, y ) {
        return ( x + Math.random() ) / ( y + Math.random() );
    }).min( true, function( x ) {
        // x is the minimum element across the entire matrix
    }).beta( 0.5, 0.5 ).pdf();  // evaluate the beta pdf for every entry

### Loading Modes

jStat 2.0 ships ES2020 bundles (modern browsers and Node.js 14+ runtime floor) with per-format TypeScript declarations (`dist/jstat.d.ts`, `dist/jstat.d.mts`, and `dist/jstat.d.cts` with `export = jStat`).

**ES Modules** (default facade and tree-shakeable named exports):

    import jStat, { mean, stdev, normal, gammafn, ols, rungekutta } from 'jstat';

**CommonJS** (both direct require and destructured require return the same callable `jStat` where `jStat.jStat === jStat`):

    const jStat = require('jstat');
    const { jStat: jStatAlias } = require('jstat');

**Browser UMD / CDN (`window.jStat`) and AMD `define`** (no shim required):

    <script src="https://cdn.jsdelivr.net/npm/jstat@latest/dist/jstat.min.js"></script>

    define(['jstat'], function( jStat ) {
        return jStat.mean([1, 2, 3]);
    });

**TypeScript CJS** (`moduleResolution: "NodeNext"`):

    import jStat = require('jstat');

### Pure Core Named Exports

The 189 pure-core named exports in `src/index.ts` never mutate global state or read `Math.random` implicitly:

* **Explicit `rng` on samplers:** All 23 pure-core samplers (`rand`, `randn`, `randg`, and all 20 distribution sampler methods across 18 distributions including `normal.sample`, `skewnormal.sample`, `noncentralF.sample`, `poisson.sample`, `poisson.sampleSmall`, and `poisson.sampleLarge`) accept an explicit `rng: () => number` parameter and throw `TypeError` if omitted. The `jStat` facade keeps exact 1.x signatures and reads `jStat._random_fn` (configurable via `jStat.setRandom(fn)`).
* **Options object on `rungekutta`:** Named `rungekutta` takes `{ f, h, p, t0, u0, order }` (`RungeKuttaOptions`, with `order` equal to `2` or `4`), while `jStat.rungekutta( f, h, p, t_j, u_j, order )` keeps the 1.x 6-argument signature.

Example using pure-core named exports:

    import { normal, randg, rungekutta } from 'jstat';

    const sample = normal.sample( 0, 1, Math.random );
    const matrix = randg( 2, 3, 4, Math.random );
    const sol = rungekutta({
        f: ( t, u ) => -2 * t * u,
        h: 0.0625,
        p: 0.9375,
        t0: 0,
        u0: 1,
        order: 4
    });

### Migration from 1.x to 2.0

Key behavioral improvements and fixes in jStat 2.0:

* **Vector and matrix fixes:** `geomean` uses log-space compensated summation; `quantiles(arr, [])` returns `[]` and single-observation inputs return the sole observation; `percentile` clamps exclusive endpoints to min/max and linearly interpolates the top interval; `unique` and `rank` use `Set`/`Map` for type and `Object.prototype` safety; `antidiag`, `cols([])`, `transpose([])`, and own-property-only `extend` (`Object.prototype.hasOwnProperty.call`) are guarded.
* **Full-matrix flattening:** Passing `true` (`fullbool === true`) to non-cumulative `jStat.fn` vector methods flattens the entire matrix first (e.g. `jStat([[1, 2], [3, 4]]).sumsqrd(true) === 30` and `sumsqerr(true) === 5`), while `cumsum(true)` and `cumprod(true)` stay row-wise.
* **Distributions and statistical precision:** Adds `skewnormal` (10 methods), `noncentralF` (8 methods), `uppRegGamma`, cancellation-free survival functions (`sf`) across all 25 distributions, direct log-space `logpdf` across all 24 distributions with `pdf`, and `binomial.inv`, `noncentralt.inv`, and `laplace.inv`; implements `kumaraswamy.variance` and `uniform.mode`; fixes `uniform.median`, `pareto.mean`, `pareto.median`, overflow-safe `triangular.variance`, `arcsine.mode` (`undefined`), and `poisson.sampleLarge` (`jStat.setRandom`).
* **Linear algebra, numerical, and special functions:** Adds 1D bounded `optimize` (Brent's method); scales Euclidean `norm` (`p = 2`) to prevent overflow and underflow; `det` runs in O(n^3) time with `det([[5]]) === 5`; `gauss_elimination` uses `Math.abs` partial pivoting; `subtract` propagates `NaN`; `householder` performs symmetric tridiagonalization; `gauss_quadrature(f, a, b, n)` is implemented; `cubic_spline` and `randg(shape, n, m)` matrix overloads are fixed.
* **Inference, packaging, and tooling:** Adds `welchDof`, `welchttest`, and `ttest2`; eliminates `1 - R^2` and `1 - cdf` cancellation in `models.ols`; accepts `[0, 1]` inclusive sample proportions in `oneSidedDifferenceOfProportions` and `twoSidedDifferenceOfProportions`; `regresst` uses `n - p` residual degrees of freedom and `matrixmult` avoids inner-loop re-allocation; `jStat.fn.anovaftest` is added as an enumerable alias alongside `jStat.fn.anovaftes`; legacy concatenated `src/*.js` files are removed in favor of ES2020 Rollup bundles and safe `make clean`.
