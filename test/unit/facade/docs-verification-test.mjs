import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');
const DOC_MD_DIR = path.join(ROOT_DIR, 'doc', 'md');
const DOCTOOL_PATH = path.join(ROOT_DIR, 'build', 'doctool.js');
const TEMPLATE_PATH = path.join(ROOT_DIR, 'doc', 'assets', 'template.html');
const PKG_VERSION = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8')
).version;

const ALL_DISTRIBUTIONS = (
  'arcsine beta binomial cauchy centralF chisquare exponential gamma hypgeom invgamma ' +
  'kumaraswamy laplace lognormal negbin noncentralF noncentralt normal pareto poisson ' +
  'skewnormal studentt triangular tukey uniform weibull'
).split(' ');

const M08_DISTRIBUTION_ANCHORS = [
  'survival_Functions_and_Log_Densities',
  'jStat.binomial.inv',
  'jStat.noncentralt.inv',
  'jStat.chisquare.sf',
  'jStat.normal.logpdf',
  'jStat.laplace.sf',
  'jStat.tukey.sf',
];

const M09_DISTRIBUTION_ANCHORS = [
  'jStat.skewnormal',
  'jStat.skewnormal.pdf',
  'jStat.skewnormal.logpdf',
  'jStat.skewnormal.cdf',
  'jStat.skewnormal.sf',
  'jStat.skewnormal.inv',
  'jStat.skewnormal.mean',
  'jStat.skewnormal.median',
  'jStat.skewnormal.mode',
  'jStat.skewnormal.sample',
  'jStat.skewnormal.variance',
  'jStat.noncentralF',
  'jStat.noncentralF.pdf',
  'jStat.noncentralF.logpdf',
  'jStat.noncentralF.cdf',
  'jStat.noncentralF.sf',
  'jStat.noncentralF.inv',
  'jStat.noncentralF.mean',
  'jStat.noncentralF.sample',
  'jStat.noncentralF.variance',
];

const M09_TEST_ANCHORS = ['jStat.welchDof', 'jStat.welchttest', 'jStat.ttest2'];

const M09_LINALG_ANCHORS = ['optimize'];

const M11_DISTRIBUTION_ANCHORS = ['jStat.laplace.inv'];

const M11_CORE_ANCHORS = ['setRandom', 'rand'];

function assertDifferenceOfProportionsBullet(bullet) {
  assert.match(bullet, /`oneSidedDifferenceOfProportions`[\s\S]*`twoSidedDifferenceOfProportions`/);
  assert.match(bullet, /`\[0, 1\]` inclusive/);
  assert.match(
    bullet,
    /return `NaN` when both proportions are `0` or both are `1` \(zero pooled standard error\)/i
  );
  assert.match(bullet, /`< 0`[\s\S]*`> 1`/);
  assert.match(bullet, /Error\('Proportions should be between 0 and 1, inclusive'\)/);
}

function assertAnchorPair(html, fileName, anchor) {
  assert.equal(html.includes(`id="${anchor}"`), true, `${fileName} must render id="${anchor}"`);
  assert.equal(html.includes(`href="#${anchor}"`), true, `${fileName} must render #${anchor} TOC`);
}

function verifyCoreRenderedPage(html, fileName) {
  for (const anchor of M11_CORE_ANCHORS) {
    assertAnchorPair(html, fileName, anchor);
  }
  const codeBlocks = Array.from(
    html.matchAll(/<pre><code>([\s\S]*?)<\/code><\/pre>/g),
    (m) => m[1]
  );
  assert.equal(
    codeBlocks.some(
      (block) =>
        block.includes('jStat.setRandom(') && block.includes('jStat.setRandom( Math.random )')
    ),
    true,
    `${fileName} must render setRandom example inside a <pre><code> block`
  );
}

const STALE_DOC_RULES = [
  { label: 'legacy j$ global', pattern: /\bj\$/ },
  { label: 'legacy Vows test runner', pattern: /\bvows\b/i },
  {
    label: 'stale sumsqrd(true) === 650 example',
    pattern: /sumsqrd\s*\(\s*true\s*\)\s*===\s*650|result\s*===\s*650/,
  },
  { label: 'legacy RequireJS shim', pattern: /\bRequireJS\b/i },
  { label: 'legacy msysgit reference', pattern: /\bmsysgit\b/i },
  { label: 'legacy Cygwin reference', pattern: /\bCygwin\b/i },
  { label: 'legacy irc.freenode.net reference', pattern: /irc\.freenode\.net/i },
  { label: 'legacy Node.js 0.2 reference', pattern: /Node\.js\s+0\.2\b/i },
  { label: 'removed make jstat target', pattern: /\bmake\s+jstat\b/ },
  { label: 'ES2022 Object.hasOwn reference', pattern: /\bObject\.hasOwn\b/ },
  { label: 'internal ADR reference', pattern: /\bADR-\d+\b/ },
  { label: 'internal AC reference', pattern: /\bAC-\d+\b/ },
  { label: 'internal REQ reference', pattern: /\bREQ-\d+\b/ },
  { label: 'internal Setsumei reference', pattern: /\bsetsumei\b/i },
  { label: 'internal code factory reference', pattern: /\bcode[_ ]factory\b/i },
  { label: 'internal .factory path reference', pattern: /\.factory\b/ },
];

function readDoc(relPath) {
  return fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
}

function sliceSection(doc, startHeading, endHeading) {
  const start = doc.indexOf(startHeading);
  assert.ok(start >= 0, `expected section heading "${startHeading}"`);
  const end = endHeading ? doc.indexOf(endHeading, start + startHeading.length) : doc.length;
  assert.ok(
    end > start,
    `expected closing heading "${String(endHeading)}" after "${startHeading}"`
  );
  return doc.slice(start, end);
}

function findStaleMatches(filePath, content, rules) {
  const violations = [];
  for (const rule of rules) {
    const match = rule.pattern.exec(content);
    if (match) {
      violations.push({ file: filePath, label: rule.label, match: match[0] });
    }
  }
  return violations;
}

function findBrokenTocAnchors(html) {
  const tocMatch = /<div id="toc">([\s\S]*?)<\/div>/.exec(html);
  if (!tocMatch) {
    return [];
  }
  const headingIds = new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g), (m) => m[1]));
  const tocHrefs = Array.from(tocMatch[1].matchAll(/href="#([^"]+)"/g), (m) => m[1]);
  return tocHrefs.filter((href) => !headingIds.has(href));
}

function renderDocPage(mdPath, outPath) {
  const result = spawnSync(process.execPath, [DOCTOOL_PATH, TEMPLATE_PATH, mdPath, outPath], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
    timeout: 30_000,
  });
  assert.equal(result.error, undefined, `doctool spawn error: ${String(result.error)}`);
  const html = fs.existsSync(outPath) ? fs.readFileSync(outPath, 'utf8') : '';
  return {
    status: result.status,
    stderr: result.stderr ?? '',
    html,
  };
}

describe('README.md v2.0.0 documentation and migration guide', () => {
  const readme = readDoc('README.md');

  test('documents v2.0.0 architecture, runtime floors, loading modes, and TypeScript support', () => {
    assert.match(readme, new RegExp(`\\bv?${PKG_VERSION.replaceAll('.', '\\.')}\\b`));
    assert.match(readme, /zero[- ]dependency|zero runtime dependencies/i);
    assert.match(readme, /\bES2020\b/);
    assert.match(readme, /Node\.js 14\+/);
    assert.match(readme, /Node\.js 22\+/);

    // ESM default + tree-shakeable named exports + ADR-006 pure-core signatures
    assert.match(readme, /import jStat[\s\S]*from 'jstat'/);
    for (const sym of ['mean', 'stdev', 'normal', 'gammafn', 'ols', 'rungekutta']) {
      assert.match(readme, new RegExp(`\\b${sym}\\b`), `README must document named export ${sym}`);
    }
    assert.match(readme, /\brng\b/);
    assert.match(readme, /\{\s*f,\s*h,\s*p,\s*t0,\s*u0,\s*order\s*\}/);
    assert.match(readme, /\bRungeKuttaOptions\b/);

    // CommonJS, Browser UMD / CDN, AMD, and TypeScript per-format declarations
    assert.match(readme, /const jStat = require\('jstat'\)/);
    assert.match(readme, /const \{\s*jStat[^}]*\}\s*=\s*require\('jstat'\)/);
    assert.match(readme, /cdn\.jsdelivr\.net\/npm\/jstat@latest\/dist\/jstat\.min\.js/);
    assert.match(readme, /window\.jStat/);
    assert.match(readme, /define\(\['jstat'\]/);
    assert.match(readme, /dist\/jstat\.d\.ts/);
    assert.match(readme, /dist\/jstat\.d\.mts/);
    assert.match(readme, /dist\/jstat\.d\.cts/);
    assert.match(readme, /import jStat = require\('jstat'\)/);
  });

  test('documents modernized build, test, typecheck, lint, format, and docs commands', () => {
    for (const cmd of [
      'npm ci',
      'npm run build',
      'npm test',
      'npm run typecheck',
      'npm run lint',
      'npm run format:check',
      'make doc',
      'make test',
      'make clean',
    ]) {
      assert.equal(readme.includes(cmd), true, `README.md must document command '${cmd}'`);
    }
  });

  test('documents all AC-01 through AC-10 and ADR-001 through ADR-011 migration items', () => {
    const requiredMigrationPatterns = [
      ['geomean precision', /\bgeomean\b/],
      ['quantiles empty array', /quantiles\([^)]*\[\]\)/],
      ['percentile exclusive clamping & interpolation', /\bpercentile\b[\s\S]*clamp/i],
      ['unique and rank Set/Map safety', /\bunique\b[\s\S]*\brank\b[\s\S]*\bSet\b[\s\S]*\bMap\b/],
      ['antidiag fix', /\bantidiag\b/],
      ['cols([]) guard', /cols\(\[\]\)/],
      ['transpose([]) guard', /transpose\(\[\]\)/],
      ['extend ES2020 own-property guard', /Object\.prototype\.hasOwnProperty\.call/],
      ['fullbool flattening sumsqrd(true) === 30', /sumsqrd\(true\)\s*===\s*30/],
      ['cumsum/cumprod stay row-wise', /cumsum\(true\)[\s\S]*cumprod\(true\)[\s\S]*row-wise/i],
      ['O(n^3) det and det([[5]]) === 5', /det\(\[\[5\]\]\)\s*===\s*5/],
      ['gauss_elimination absolute partial pivoting', /gauss_elimination[\s\S]*Math\.abs/],
      ['subtract NaN propagation', /subtract[\s\S]*NaN/],
      ['householder tridiagonalization', /householder[\s\S]*tridiagonal/i],
      ['gauss_quadrature implementation', /gauss_quadrature\s*\(\s*f,\s*a,\s*b,\s*n\s*\)/],
      ['cubic_spline fix', /cubic_spline/],
      ['randg matrix overload', /randg\s*\(\s*shape,\s*n,\s*m\s*\)/],
      ['kumaraswamy.variance implementation', /kumaraswamy\.variance/],
      ['invgamma.variance contract', /invgamma\.variance/],
      ['uniform.mode and uniform.median', /uniform\.mode[\s\S]*uniform\.median/],
      ['arcsine.mode undefined', /arcsine\.mode[\s\S]*undefined/],
      ['pareto.mean and pareto.median', /pareto\.mean[\s\S]*pareto\.median/],
      ['poisson.sampleLarge honors setRandom', /poisson\.sampleLarge[\s\S]*setRandom/],
      ['regresst n - p DoF', /regresst[\s\S]*n\s*-\s*p/],
      ['anovaftest alias alongside anovaftes', /anovaftest[\s\S]*anovaftes/],
      ['legacy src/*.js removal', /src\/\*\.js/],
      ['safe make clean', /make clean[\s\S]*dist\/docs/],
    ];

    for (const [label, pattern] of requiredMigrationPatterns) {
      assert.match(readme, pattern, `README.md migration guide missing: ${label}`);
    }
  });

  test('documents M08 and M09 additive APIs, updated export counts, and ADR-009 supersession', () => {
    assert.match(readme, /\b188 static keys\b/);
    assert.match(readme, /\b106 enumerable prototype keys\b/);
    assert.match(readme, /\b25 probability distributions\b/);
    assert.match(readme, /\b189 pure-core\b/);
    assert.match(readme, /\b23 samplers\b/);
    assert.match(readme, /\b20 methods across 18 distributions\b/);
    assert.match(readme, /\b211 static distribution methods\b/);

    // M08 APIs and contracts
    assert.match(readme, /\buppRegGamma\b/);
    assert.match(readme, /\bbinomial\.inv\b/);
    assert.match(readme, /1e-12[\s\S]*lower integer count/i);
    assert.doesNotMatch(readme, /Exact discrete binomial quantile matching R/i);
    assert.match(readme, /\bnoncentralt\.inv\b/);
    assert.match(readme, /\bsf\b/);
    assert.match(readme, /\blogpdf\b/);
    assert.match(readme, /1 - tukey\.cdf/);
    assert.match(readme, /tukey[\s\S]*omits[\s\S]*logpdf/i);
    assert.match(readme, /retaining every 1\.x distribution method plus the additive/i);

    // M09 APIs and contracts
    assert.match(readme, /\bskewnormal\b/);
    assert.match(readme, /\bskewnormal\.sample\b/);
    assert.match(readme, /\bnoncentralF\b/);
    assert.match(readme, /\bnoncentralF\.sample\b/);
    assert.match(readme, /noncentralF[\s\S]*omitt(?:ing|s)[\s\S]*median[\s\S]*mode/i);
    assert.match(readme, /\bwelchDof\b/);
    assert.match(readme, /\bwelchttest\b/);
    assert.match(readme, /\bttest2\b/);
    assert.match(readme, /\boptimize\b/);
    assert.match(readme, /\bOptimizeOptions\b/);
    assert.match(readme, /\bOptimizeResult\b/);

    // Reject stale M07 and M08 counts
    assert.doesNotMatch(readme, /\b181 static keys\b/);
    assert.doesNotMatch(readme, /\b182 static keys\b/);
    assert.doesNotMatch(readme, /\b182 pure-core\b/);
    assert.doesNotMatch(readme, /\b183 pure-core\b/);
    assert.doesNotMatch(readme, /\b104 enumerable prototype keys\b/);
    assert.doesNotMatch(readme, /\b23 probability distributions\b/);
    assert.doesNotMatch(readme, /\b21 samplers\b/);
    assert.doesNotMatch(readme, /\b18 methods across 16 distributions\b/);
    assert.doesNotMatch(readme, /\b192 static distribution methods\b/);
    assert.doesNotMatch(readme, /\b210 static distribution methods\b/);
  });

  test('documents M11 laplace.inv and community PR backport fixes', () => {
    const quantileSection = sliceSection(
      readme,
      '#### Upper-Tail Survival, Log-Densities, Quantiles & Regularized Gamma',
      '#### Skew-Normal, Non-Central F, Welch t-Test & 1D Bounded Optimization'
    );
    assert.match(quantileSection, /\blaplace\.inv\(p, mu, b\)/);
    assert.match(quantileSection, /laplace\.inv\(0\.95, -1, 2\)/);

    const migrationSection = sliceSection(
      readme,
      '## Migration Guide (1.x to 2.0)',
      '## Contributing'
    );
    assert.match(migrationSection, /`laplace\.inv`[\s\S]*211 static distribution methods/);
    assert.match(migrationSection, /Distribution method set:\*\*[\s\S]*`laplace\.inv`/);
    assert.match(migrationSection, /`models\.ols\(endog, exog\)`[\s\S]*NIST StRD Filip/i);
    assert.match(migrationSection, /`norm\(arr, p\)`[\s\S]*p = 2[\s\S]*overflow and underflow/i);
    assert.match(migrationSection, /`triangular\.variance\(a, b, c\)`[\s\S]*`6`[\s\S]*overflow/i);
    assert.match(
      migrationSection,
      /single-observation[\s\S]*`sorted\[0\]`[\s\S]*quantiles\(\[7\], \[0, 0\.5, 1\]\)/i
    );
    const hypothesisSection = sliceSection(
      migrationSection,
      '### Hypothesis Tests & Regression',
      '### Packaging, Architecture & Tooling'
    );
    const diffPropBulletMatch =
      /^- \*\*`oneSidedDifferenceOfProportions`[\s\S]*?(?=\n- |\n*$)/m.exec(hypothesisSection);
    assert.ok(
      diffPropBulletMatch,
      'README.md must include differenceOfProportions migration bullet'
    );
    const diffPropBullet = diffPropBulletMatch[0];
    assertDifferenceOfProportionsBullet(diffPropBullet);

    // Regression checks: dropping either identical endpoint, pooled SE, or broadening to all inputs must fail
    assert.throws(() =>
      assertDifferenceOfProportionsBullet(
        diffPropBullet.replace(
          'when both proportions are `0` or both are `1`',
          'when both proportions are `1`'
        )
      )
    );
    assert.throws(() =>
      assertDifferenceOfProportionsBullet(
        diffPropBullet.replace(
          'when both proportions are `0` or both are `1`',
          'when both proportions are `0`'
        )
      )
    );
    assert.throws(() =>
      assertDifferenceOfProportionsBullet(
        diffPropBullet.replace(
          'when both proportions are `0` or both are `1` (zero pooled standard error)',
          'for all inputs'
        )
      )
    );
    assert.throws(() =>
      assertDifferenceOfProportionsBullet(
        diffPropBullet.replace(' (zero pooled standard error)', '')
      )
    );
  });
});

describe('doc/md/*.md v2 API documentation updates and hygiene', () => {
  test('updated doc/md pages cover required v2 contracts and corrected examples', () => {
    const overview = readDoc('doc/md/overview.md');
    assert.match(overview, /import jStat,[\s\S]*from 'jstat'/);
    assert.match(overview, /require\('jstat'\)/);
    assert.match(overview, /window\.jStat/);
    assert.match(overview, /\brng\b/);
    assert.match(overview, /rungekutta/);
    assert.match(overview, /Migration from 1\.x to 2\.0/);
    assert.doesNotMatch(overview, /\bcore\.js\b/);

    const vector = readDoc('doc/md/vector.md');
    assert.match(vector, /sumsqrd\(\s*true\s*\)\s*===\s*30/);
    assert.match(vector, /sumsqerr\(\s*true\s*\)\s*===\s*5/);
    assert.match(vector, /meansqerr\(\s*true\s*\)\s*===\s*1\.25/);
    assert.match(vector, /quantiles\(\[1, 2, 3\], \[\]\)/);
    assert.match(vector, /percentile\(\[15, 20, 35, 40, 50\], 0, true\)\s*===\s*15/);
    assert.match(vector, /percentile\(\[1, 2, 3, 4\], 0\.9\)/);
    assert.match(vector, /cumsum\(true\)[\s\S]*cumprod\(true\)[\s\S]*row-wise/i);

    const distributions = readDoc('doc/md/distributions.md');
    assert.match(distributions, /jStat\.uniform\.mode/);
    assert.match(distributions, /jStat\.uniform\.median/);
    assert.match(distributions, /jStat\.arcsine\.mode[\s\S]*undefined/);
    assert.match(distributions, /jStat\.kumaraswamy\.variance[\s\S]*beta \* betafn/);
    assert.match(distributions, /jStat\.invgamma\.variance[\s\S]*shape > 2/);
    assert.match(distributions, /jStat\.pareto\.mean[\s\S]*shape \* scale \/ \(shape - 1\)/);
    assert.match(distributions, /jStat\.pareto\.median[\s\S]*Math\.pow\(2, 1 \/ shape\)/);
    assert.match(distributions, /jStat\.poisson\.sampleLarge[\s\S]*PTRS[\s\S]*setRandom/);
    assert.doesNotMatch(distributions, /Atkinson/i);
    assert.match(distributions, /normal\.sample\(\s*0,\s*1,\s*Math\.random\s*\)/);

    const linearAlgebra = readDoc('doc/md/linear-algebra.md');
    assert.match(linearAlgebra, /gauss_quadrature\(\s*f,\s*a,\s*b,\s*n\s*\)/);
    assert.match(linearAlgebra, /O\(n\^3\)/);
    assert.match(linearAlgebra, /det\(\[\[5\]\]\)\s*===\s*5/);
    assert.match(linearAlgebra, /gauss_elimination[\s\S]*Math\.abs/);
    assert.match(linearAlgebra, /subtract[\s\S]*NaN/);
    assert.match(linearAlgebra, /cubic_spline\(\s*X,\s*F,\s*value\s*\)/);
    assert.match(linearAlgebra, /householder[\s\S]*tridiagonal/i);
    assert.match(linearAlgebra, /RungeKuttaOptions/);

    const testDoc = readDoc('doc/md/test.md');
    assert.match(testDoc, /jStat\.fn\.anovaftest/);
    assert.match(testDoc, /jStat\.fn\.anovaftes/);
    assert.match(testDoc, /^## Tukey Range Test$/m);
    assert.doesNotMatch(testDoc, /regression is not included/i);
  });

  test('documents M08 special-function and distribution APIs with heading hygiene', () => {
    const special = readDoc('doc/md/special-functions.md');
    const lowIdx = special.indexOf('### lowRegGamma(a, x)');
    const uppIdx = special.indexOf('### uppRegGamma( a, x )');
    const invIdx = special.indexOf('### gammapinv( p, a )');
    assert.ok(lowIdx >= 0 && uppIdx > lowIdx && invIdx > uppIdx);
    assert.match(special, /Q\(a, x\) = 1 - P\(a, x\)/);
    assert.match(special, /cancellation-free/i);
    assert.match(special, /jStat\.uppRegGamma\(\s*2,\s*161\.1336015828745\s*\/\s*2\s*\)/);
    assert.match(special, /import \{\s*uppRegGamma\s*\} from 'jstat'/);

    const distributions = readDoc('doc/md/distributions.md');
    for (const name of ALL_DISTRIBUTIONS) {
      assert.match(
        distributions,
        new RegExp(`^#### jStat\\.${name}\\.sf\\(`, 'm'),
        `distributions.md must document jStat.${name}.sf`
      );
      if (name !== 'tukey') {
        assert.match(
          distributions,
          new RegExp(`^#### jStat\\.${name}\\.logpdf\\(`, 'm'),
          `distributions.md must document jStat.${name}.logpdf`
        );
      }
    }
    assert.doesNotMatch(distributions, /^#### jStat\.tukey\.logpdf/m);
    assert.match(distributions, /^#### jStat\.binomial\.inv\( p, n, prob \)$/m);
    assert.match(distributions, /min \{ k in 0\.\.n : P\(X <= k\) >= p \}/);
    assert.match(distributions, /1e-12[\s\S]*lower integer count/i);
    assert.doesNotMatch(distributions, /Returns the exact discrete quantile/i);
    assert.match(distributions, /\bqbinom\b/);
    assert.match(
      distributions,
      /uppRegGamma\(dof \/ 2, x \/ 2\)` for `x >= 0` \(and `1` for `x < 0` with valid `dof > 0`\)/
    );
    assert.match(
      distributions,
      /uppRegGamma\(shape, x \/ scale\)` for `x >= 0` \(and `1` for `x < 0` with valid `shape > 0` and `scale > 0`\)/
    );
    assert.match(distributions, /^#### jStat\.noncentralt\.inv\( p, dof, ncp \)$/m);
    assert.match(distributions, /\bqt\(/);
    assert.match(distributions, /\bnct\.ppf\b/);
    assert.match(distributions, /jStat\.chisquare\(\s*4\s*\)\.sf\(/);
    assert.match(distributions, /normal\(\s*0,\s*1\s*\)\.logpdf\(\)/);
    assert.match(distributions, /1 - (?:jStat\.)?tukey\.cdf/);
    assert.match(distributions, /tukey[\s\S]*omits[\s\S]*logpdf/i);
  });

  test('documents M09 distributions, Welch two-sample t-tests, and optimize APIs', () => {
    assert.equal(ALL_DISTRIBUTIONS.length, 25);

    const distributions = readDoc('doc/md/distributions.md');
    assert.match(distributions, /\b25 distributions\b/);
    assert.match(
      distributions,
      /\b24 continuous and discrete distributions with direct tail evaluators\b/
    );
    assert.match(distributions, /\bAll 24 distributions that define `pdf` also define `logpdf`/);
    assert.match(distributions, /\bother 24 distributions\b/);
    assert.doesNotMatch(distributions, /\b23 distributions\b/);
    assert.doesNotMatch(distributions, /\b22 continuous and discrete distributions\b/);
    assert.doesNotMatch(distributions, /\bAll 22 distributions\b/);
    assert.doesNotMatch(distributions, /\bother 22 distributions\b/);

    // skewnormal: section + all 10 method headings + qualified alpha === 0 reduction + rng note
    const skewnormalSection = sliceSection(
      distributions,
      '### jStat.skewnormal( location, scale, alpha )',
      '### jStat.pareto( scale, shape )'
    );
    const skewnormalInvSection = sliceSection(
      skewnormalSection,
      '#### jStat.skewnormal.inv( p, location, scale, alpha )',
      '#### jStat.skewnormal.mean( location, scale, alpha )'
    );
    assert.match(skewnormalSection, /^### jStat\.skewnormal\( location, scale, alpha \)$/m);
    for (const method of [
      'pdf',
      'logpdf',
      'cdf',
      'sf',
      'inv',
      'mean',
      'median',
      'mode',
      'sample',
      'variance',
    ]) {
      assert.match(
        skewnormalSection,
        new RegExp(`^#### jStat\\.skewnormal\\.${method}\\(`, 'm'),
        `distributions.md must document jStat.skewnormal.${method}`
      );
    }
    assert.match(skewnormalSection, /alpha === 0[\s\S]*jStat\.normal/);
    assert.match(skewnormalSection, /0 < p < 1[\s\S]*-Infinity[\s\S]*Infinity/);
    assert.doesNotMatch(skewnormalSection, /all methods reduce to `jStat\.normal/);
    assert.match(
      skewnormalInvSection,
      /`-Infinity` at `p === 0`, `Infinity` at `p === 1`[\s\S]*normal\.inv` for `0 < p < 1` when `alpha === 0`/
    );
    assert.doesNotMatch(skewnormalInvSection, /reduces to `normal\.inv` when `alpha === 0`/);
    assert.match(skewnormalSection, /skewnormal\.sample\(\s*0,\s*1,\s*4,\s*Math\.random\s*\)/);
    assert.match(skewnormalSection, /skewnormal\(\s*0,\s*1,\s*4\s*\)\.logpdf\(\)/);

    // noncentralF: section + all 8 method headings + omitted median/mode + reduction + rng note
    const noncentralFSection = sliceSection(
      distributions,
      '### jStat.noncentralF( df1, df2, ncp )',
      '### jStat.cauchy( local, scale )'
    );
    assert.match(noncentralFSection, /^### jStat\.noncentralF\( df1, df2, ncp \)$/m);
    for (const method of ['pdf', 'logpdf', 'cdf', 'sf', 'inv', 'mean', 'sample', 'variance']) {
      assert.match(
        noncentralFSection,
        new RegExp(`^#### jStat\\.noncentralF\\.${method}\\(`, 'm'),
        `distributions.md must document jStat.noncentralF.${method}`
      );
    }
    assert.doesNotMatch(noncentralFSection, /^#### jStat\.noncentralF\.median/m);
    assert.doesNotMatch(noncentralFSection, /^#### jStat\.noncentralF\.mode/m);
    assert.match(noncentralFSection, /ncp === 0[\s\S]*jStat\.centralF/);
    assert.match(noncentralFSection, /noncentralF[\s\S]*omits[\s\S]*median[\s\S]*mode/i);
    assert.match(noncentralFSection, /noncentralF\.sample\(\s*5,\s*10,\s*4,\s*Math\.random\s*\)/);

    // test.md: Welch / ttest2 under ## T Statistics with per-section NaN & degenerate contracts
    const testDoc = readDoc('doc/md/test.md');
    const tStatsSection = sliceSection(testDoc, '## T Statistics', '## F Statistics');
    const welchArrSection = sliceSection(
      tStatsSection,
      '### jStat.welchDof( array1, array2 )',
      '### jStat.welchDof( s1, n1, s2, n2 )'
    );
    const welchSummarySection = sliceSection(
      tStatsSection,
      '### jStat.welchDof( s1, n1, s2, n2 )',
      '### jStat.welchttest( array1, array2, sides )'
    );
    const welchTSection = sliceSection(
      tStatsSection,
      '### jStat.welchttest( array1, array2, sides )',
      '### jStat.ttest2( array1, array2, sides, equalVar )'
    );
    const ttest2Section = sliceSection(
      tStatsSection,
      '### jStat.ttest2( array1, array2, sides, equalVar )',
      null
    );

    assert.match(welchArrSection, /unrounded Welch-Satterthwaite/i);
    assert.match(welchArrSection, /Returns `NaN`[\s\S]*length `< 2`/);
    assert.match(welchArrSection, /non-finite[\s\S]*both samples have zero variance/i);

    assert.match(welchSummarySection, /unrounded Welch-Satterthwaite/i);
    assert.match(
      welchSummarySection,
      /Returns `NaN` if `s1 < 0`, `s2 < 0`, `n1 < 2`, `n2 < 2`[\s\S]*non-finite[\s\S]*`s1 === 0 && s2 === 0`/
    );

    assert.match(welchTSection, /unrounded Welch-Satterthwaite/i);
    assert.match(welchTSection, /`sides` defaults to `2`/);
    assert.match(welchTSection, /mean1 === mean2 \? 1 : 0/);
    assert.match(welchTSection, /Returns `NaN`[\s\S]*length `< 2`[\s\S]*non-finite/i);

    assert.match(ttest2Section, /sides = 2[\s\S]*equalVar = false/);
    assert.match(ttest2Section, /equalVar === true[\s\S]*pooled/i);
    assert.match(ttest2Section, /mean1 === mean2 \? 1 : 0/);
    assert.match(ttest2Section, /invalid-input `NaN` guards[\s\S]*length `< 2`[\s\S]*non-finite/i);
    assert.match(ttest2Section, /\[0, 5, 29, 3, 4\]/);
    assert.match(ttest2Section, /4\.154605213705262/);

    // linear-algebra.md: scoped optimize section, options/result fields, NaN contract, all examples
    const linearAlgebra = readDoc('doc/md/linear-algebra.md');
    const optimizeSection = sliceSection(
      linearAlgebra,
      '### optimize( f, lower, upper, options )',
      '### PCA()'
    );
    assert.match(optimizeSection, /^### optimize\( f, lower, upper, options \)$/m);
    assert.match(optimizeSection, /Brent/i);
    assert.match(optimizeSection, /stats::optimize/);
    assert.match(optimizeSection, /number shorthand for `\{ tol: number \}`/);
    assert.match(optimizeSection, /\bOptimizeOptions\b/);
    for (const optField of ['tol', 'maximum', 'maxIter']) {
      assert.match(
        optimizeSection,
        new RegExp(`^\\* \`${optField}\``, 'm'),
        `optimize section must document OptimizeOptions.${optField}`
      );
    }
    assert.match(
      optimizeSection,
      /`OptimizeResult`[\s\S]*`\{ x, objective, minimum, maximum, iterations, converged \}`/
    );
    for (const resField of ['x', 'objective', 'minimum', 'maximum', 'iterations', 'converged']) {
      assert.match(
        optimizeSection,
        new RegExp(`^\\* \`${resField}\`:`, 'm'),
        `optimize section must document OptimizeResult.${resField}`
      );
    }
    assert.match(optimizeSection, /\bRangeError\b/);
    assert.match(optimizeSection, /lower === upper/);
    assert.match(
      optimizeSection,
      /If `f` returns `NaN`[\s\S]*terminates immediately with `converged: false`[\s\S]*best prior iterate[\s\S]*`objective` can be infinite/
    );
    assert.doesNotMatch(optimizeSection, /best prior finite iterate/);
    assert.match(
      optimizeSection,
      /jStat\.optimize\(\s*function\(\s*x\s*\)\s*\{\s*return Math\.pow\(\s*x - 1 \/ 3,\s*2\s*\);\s*\},\s*0,\s*1\s*\);/
    );
    assert.match(
      optimizeSection,
      /jStat\.optimize\(\s*function\(\s*x\s*\)\s*\{\s*return jStat\.normal\.pdf\(\s*x,\s*2\.5,\s*1\.2\s*\);\s*\},\s*-5,\s*10,\s*\{\s*maximum:\s*true\s*\}\s*\);/
    );
    assert.match(
      optimizeSection,
      /optimize\(\s*\(\s*x\s*\)\s*=>\s*Math\.cos\(\s*x\s*\),\s*0,\s*2 \* Math\.PI,\s*1e-10\s*\);/
    );
  });

  test('documents M10 cancellation-free models.ols evaluation under ### ols( endog, exog )', () => {
    const models = readDoc('doc/md/models.md');
    const olsSection = sliceSection(models, '### ols( endog, exog )', null);

    assert.match(olsSection, /^### ols\( endog, exog \)$/m);
    assert.match(olsSection, /\* `SSE` is the \*\*Explained\*\*/);
    assert.match(olsSection, /\* `SSR` is the \*\*Residual\*\*/);
    assert.match(olsSection, /\* `SST = SSE \+ SSR` is the \*\*Total\*\*/);
    assert.match(olsSection, /jStat\.models\.ols\(b,A\)/);

    // Coefficient standard errors (sub.SSR, NIST StRD Filip, exact collinearity Infinity)
    assert.match(olsSection, /`t\.se`[\s\S]*`sigmaHat \/ Math\.sqrt\(sub\.SSR\)`/);
    assert.match(olsSection, /`sub\.SSR`[\s\S]*`1 - sub\.R2`[\s\S]*cancellation/i);
    assert.match(olsSection, /NIST StRD Filip/);
    assert.match(olsSection, /`sub\.SSR === 0`[\s\S]*collinearity[\s\S]*`Infinity`/i);

    // Two-sided t-test p-values (studentt.sf, ADR-019 non-finite NaN parity)
    assert.match(olsSection, /`t\.p`[\s\S]*`2 \* studentt\.sf\(Math\.abs\(t\), df_resid\)`/);
    assert.match(
      olsSection,
      /`2 \* studentt\.sf\(Math\.abs\(t\), df_resid\)`[\s\S]*`1 - cdf` cancellation/i
    );
    assert.match(olsSection, /Non-finite `t`[\s\S]*`NaN`[\s\S]*exact zero-residual fits/i);

    // Overall F-test (SSE / SSR ratio, centralF.sf, non-finite NaN parity)
    assert.match(olsSection, /`f\.F_statistic`[\s\S]*`\(SSE \/ df_model\) \/ \(SSR \/ df_resid\)`/);
    assert.match(olsSection, /`f\.pvalue`[\s\S]*`centralF\.sf\(F_statistic, df_model, df_resid\)`/);
    assert.match(olsSection, /`1 - R2` cancellation[\s\S]*`1 - betaCdf` cancellation/i);
    assert.match(
      olsSection,
      /Non-finite `F_statistic`[\s\S]*`NaN`[\s\S]*exact zero-residual fits/i
    );

    // Adjusted R^2 (SSR / SST Wherry/Ezekiel formula matching R summary.lm)
    assert.match(
      olsSection,
      /`adjust_R2`[\s\S]*`1 - \(SSR \/ SST\) \* \(\(nobs - 1\) \/ df_resid\)`/
    );
    assert.match(olsSection, /Wherry[\s\S]*Ezekiel[\s\S]*`summary\.lm`/);
    assert.match(
      olsSection,
      /`1 - \(SSR \/ SST\) \* \(\(nobs - 1\) \/ df_resid\)`[\s\S]*`1 - R2` cancellation/i
    );
  });

  test('documents M11 core.md (#329), distributions.md (laplace.inv), vector.md (#322), and test.md (#306) updates', () => {
    // core.md: ones() typo fixes, setRandom() immediately before rand(), and uniform rand()
    const coreDoc = readDoc('doc/md/core.md');
    const onesIdx = coreDoc.indexOf('### ones()');
    const setRandomIdx = coreDoc.indexOf('### setRandom()');
    const randIdx = coreDoc.indexOf('### rand()');
    const copyIdx = coreDoc.indexOf('### copy()');
    assert.ok(
      onesIdx >= 0 && setRandomIdx > onesIdx && randIdx > setRandomIdx && copyIdx > randIdx
    );

    const onesSection = sliceSection(coreDoc, '### ones()', '### setRandom()');
    assert.match(onesSection, /jStat\.ones\(\s*2\s*\);/);
    assert.match(onesSection, /\/\/ returns \[\[1,1\],\[1,1\]\]/);
    assert.match(onesSection, /\/\/ returns jStat\(\[\[1,1\],\[1,1\]\]\)/);
    assert.doesNotMatch(onesSection, /jStat\.zeros/);
    assert.doesNotMatch(onesSection, /\[\[0,0\],\[0,0\]\]/);

    const setRandomSection = sliceSection(coreDoc, '### setRandom()', '### rand()');
    assert.doesNotMatch(
      setRandomSection.slice('### setRandom()'.length),
      /^#{1,6}\s/m,
      '### setRandom() must appear immediately before ### rand()'
    );
    assert.match(setRandomSection, /^### setRandom\(\)$/m);
    assert.match(setRandomSection, /jStat\.setRandom\(\s*fn\s*\)/);
    assert.match(setRandomSection, /uniformly distributed[\s\S]*\[0, 1\)/i);
    assert.match(setRandomSection, /\bTypeError\b/);
    assert.match(setRandomSection, /non-function[\s\S]*numeric seed/i);
    assert.match(
      setRandomSection,
      /try\s*\{[\s\S]*jStat\.setRandom\([\s\S]*\}\s*finally\s*\{[\s\S]*jStat\.setRandom\(\s*Math\.random\s*\)/
    );
    assert.match(setRandomSection, /side-effect-free[\s\S]*explicit `rng` parameter/i);
    assert.match(setRandomSection, /\brng\b/);

    const randSection = sliceSection(coreDoc, '### rand()', '### copy()');
    assert.match(
      randSection,
      /Creates a matrix of uniformly distributed random numbers in \[0, 1\) \(using the generator configured via setRandom, defaulting to Math\.random\)\./
    );
    assert.doesNotMatch(randSection, /normally distributed/i);

    // distributions.md: jStat.laplace.inv( p, mu, b )
    const distributions = readDoc('doc/md/distributions.md');
    const laplaceSection = sliceSection(
      distributions,
      '### jStat.laplace( mu, b )',
      '### jStat.lognormal( mu, sigma )'
    );
    assert.match(laplaceSection, /^#### jStat\.laplace\.inv\( p, mu, b \)$/m);
    const laplaceInvSection = sliceSection(
      laplaceSection,
      '#### jStat.laplace.inv( p, mu, b )',
      null
    );
    assert.match(laplaceInvSection, /`mu \+ b \* ln\(2 \* p\)`[\s\S]*`p < 0\.5`/);
    assert.match(laplaceInvSection, /`mu - b \* ln\(2 \* \(1 - p\)\)`[\s\S]*`p > 0\.5`/);
    assert.match(laplaceInvSection, /`mu` at `p === 0\.5`/);
    assert.match(laplaceInvSection, /`1 - 2 \* \|p - 0\.5\|` cancellation/i);
    assert.match(laplaceInvSection, /`-Infinity` at `p === 0`/);
    assert.match(laplaceInvSection, /`Infinity` at `p === 1`/);
    assert.match(
      laplaceInvSection,
      /`b <= 0`[\s\S]*non-finite `mu` or `b`[\s\S]*`p < 0`[\s\S]*`p > 1`[\s\S]*`NaN`/
    );
    assert.match(laplaceInvSection, /jStat\.laplace\.inv\(\s*0\.01,\s*0,\s*1\s*\)/);
    assert.match(laplaceInvSection, /jStat\.laplace\(\s*-1,\s*2\s*\)\.inv\(\s*0\.95\s*\)/);
    assert.match(laplaceInvSection, /import \{\s*laplace\s*\} from 'jstat'/);
    assert.match(laplaceInvSection, /laplace\.inv\(\s*0\.99,\s*-1,\s*3\s*\)/);

    // vector.md: quantiles() single-observation handling
    const vector = readDoc('doc/md/vector.md');
    const quantilesSection = sliceSection(vector, '### quantiles()', '### percentile()');
    assert.match(quantilesSection, /dataArray\.length === 1/);
    assert.match(quantilesSection, /`sorted\[0\]`/);
    assert.match(quantilesSection, /`NaN`/);
    assert.match(quantilesSection, /jStat\.quantiles\(\[1, 2, 3\], \[\]\)/);
    assert.match(quantilesSection, /jStat\.quantiles\(\[7\], \[0, 0\.5, 1\]\)/);

    // test.md: differenceOfProportions [0, 1] inclusive bounds & (0, 0)/(1, 1) NaN
    const testDoc = readDoc('doc/md/test.md');
    const diffPropSection = sliceSection(
      testDoc,
      '### jStat.fn.twoSidedDifferenceOfProportions( p1, n1, p2, n2 )',
      '## Critical Values and Correlation p-Values'
    );
    assert.match(
      diffPropSection,
      /`oneSidedDifferenceOfProportions`[\s\S]*`twoSidedDifferenceOfProportions`/
    );
    assert.match(diffPropSection, /`\[0, 1\]` inclusive/);
    assert.match(diffPropSection, /`0`[\s\S]*`1`[\s\S]*pooled standard error[\s\S]*`NaN`/i);
    assert.match(diffPropSection, /`< 0`[\s\S]*`> 1`/);
    assert.match(diffPropSection, /Error\('Proportions should be between 0 and 1, inclusive'\)/);
  });

  test('README.md and doc/md/*.md contain zero stale references or fences in doc/md', () => {
    const mdFiles = fs
      .readdirSync(DOC_MD_DIR)
      .filter((name) => name.endsWith('.md'))
      .sort();
    assert.equal(mdFiles.length, 11);

    const allDocPaths = [
      'README.md',
      ...mdFiles.map((name) => path.join('doc', 'md', name)),
      'dist/jstat.d.ts',
      'dist/jstat.d.mts',
      'dist/jstat.d.cts',
    ];
    const staleViolations = [];
    for (const relPath of allDocPaths) {
      const content = readDoc(relPath);
      staleViolations.push(...findStaleMatches(relPath, content, STALE_DOC_RULES));
    }
    assert.deepEqual(
      staleViolations,
      [],
      `Unexpected stale doc tokens: ${JSON.stringify(staleViolations)}`
    );

    const pkg = JSON.parse(readDoc('package.json'));
    assert.equal(pkg.license, 'MIT');
    assert.equal(Object.hasOwn(pkg, 'licenses'), false);
    assert.deepEqual(pkg.engines, { node: '>=14' });
    assert.equal(pkg.homepage, 'https://github.com/jstat/jstat');
    assert.equal(pkg.repository.url, 'https://github.com/jstat/jstat.git');

    for (const name of mdFiles) {
      const relPath = path.join('doc', 'md', name);
      const content = readDoc(relPath);
      assert.equal(
        /^\s*```/m.test(content),
        false,
        `${relPath} must use 4-space indented code blocks instead of triple-backtick fences`
      );
      assert.equal(
        /^#{1,6}\s+.*`/m.test(content),
        false,
        `${relPath} headings must not contain inline backticks`
      );
    }
  });
});

describe('build/doctool.js isolated HTML rendering verification', () => {
  test('renders all doc/md/*.md pages into os.tmpdir() with v2.0.0 and valid TOC anchors', () => {
    const mdFiles = fs
      .readdirSync(DOC_MD_DIR)
      .filter((name) => name.endsWith('.md'))
      .sort();
    assert.equal(mdFiles.length, 11);

    const expectedVersionTag = `v${PKG_VERSION}`;
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-docs-verify-'));

    try {
      for (const fileName of mdFiles) {
        const mdPath = path.join(DOC_MD_DIR, fileName);
        const outPath = path.join(tmpDir, fileName.replace(/\.md$/, '.html'));
        const { status, stderr, html } = renderDocPage(mdPath, outPath);

        assert.equal(status, 0, `${fileName} doctool exited with ${String(status)}: ${stderr}`);
        assert.equal(stderr.trim(), '', `${fileName} doctool emitted stderr: ${stderr}`);
        assert.ok(html.length > 0, `${fileName} rendered empty HTML`);
        assert.equal(
          html.includes(expectedVersionTag),
          true,
          `${fileName} rendered HTML must include ${expectedVersionTag}`
        );
        assert.doesNotMatch(
          html,
          /\{\{(?:version|content|section)\}\}/,
          `${fileName} rendered HTML contains unresolved template placeholder`
        );
        assert.equal(
          html.includes('```'),
          false,
          `${fileName} rendered HTML contains raw triple-backtick fence`
        );

        const baseName = path.basename(fileName, '.md');
        if (baseName !== '_toc' && baseName !== 'index') {
          assert.equal(
            html.includes('<div id="toc">'),
            true,
            `${fileName} rendered HTML must include TOC`
          );
          const brokenAnchors = findBrokenTocAnchors(html);
          assert.deepEqual(
            brokenAnchors,
            [],
            `${fileName} has broken TOC anchors: ${brokenAnchors.join(', ')}`
          );
        }

        if (baseName === 'special-functions' || baseName === 'all') {
          assertAnchorPair(html, fileName, 'uppRegGamma');
          const codeBlocks = Array.from(
            html.matchAll(/<pre><code>([\s\S]*?)<\/code><\/pre>/g),
            (m) => m[1]
          );
          assert.equal(
            codeBlocks.some((block) => block.includes('uppRegGamma')),
            true,
            `${fileName} must render uppRegGamma inside a <pre><code> block`
          );
        }

        if (baseName === 'core' || baseName === 'all') {
          verifyCoreRenderedPage(html, fileName);
        }

        if (baseName === 'distributions' || baseName === 'all') {
          for (const anchor of [
            ...M08_DISTRIBUTION_ANCHORS,
            ...M09_DISTRIBUTION_ANCHORS,
            ...M11_DISTRIBUTION_ANCHORS,
          ]) {
            assertAnchorPair(html, fileName, anchor);
          }
          assert.equal(
            html.includes('id="jStat.noncentralF.median"'),
            false,
            `${fileName} must not render id="jStat.noncentralF.median"`
          );
          assert.equal(
            html.includes('id="jStat.noncentralF.mode"'),
            false,
            `${fileName} must not render id="jStat.noncentralF.mode"`
          );
          const codeBlocks = Array.from(
            html.matchAll(/<pre><code>([\s\S]*?)<\/code><\/pre>/g),
            (m) => m[1]
          );
          assert.equal(
            codeBlocks.some((block) => block.includes('skewnormal')),
            true,
            `${fileName} must render skewnormal inside a <pre><code> block`
          );
          assert.equal(
            codeBlocks.some((block) => block.includes('noncentralF')),
            true,
            `${fileName} must render noncentralF inside a <pre><code> block`
          );
        }

        if (baseName === 'test' || baseName === 'all') {
          for (const anchor of M09_TEST_ANCHORS) {
            assertAnchorPair(html, fileName, anchor);
          }
          const codeBlocks = Array.from(
            html.matchAll(/<pre><code>([\s\S]*?)<\/code><\/pre>/g),
            (m) => m[1]
          );
          for (const sym of ['welchDof', 'welchttest', 'ttest2']) {
            assert.equal(
              codeBlocks.some((block) => block.includes(sym)),
              true,
              `${fileName} must render ${sym} inside a <pre><code> block`
            );
          }
        }

        if (baseName === 'linear-algebra' || baseName === 'all') {
          for (const anchor of M09_LINALG_ANCHORS) {
            assertAnchorPair(html, fileName, anchor);
          }
          const codeBlocks = Array.from(
            html.matchAll(/<pre><code>([\s\S]*?)<\/code><\/pre>/g),
            (m) => m[1]
          );
          assert.equal(
            codeBlocks.some((block) =>
              block.includes(
                'jStat.optimize( function( x ) { return Math.pow( x - 1 / 3, 2 ); }, 0, 1 );'
              )
            ),
            true,
            `${fileName} must render optimize minimization example inside a <pre><code> block`
          );
          assert.equal(
            codeBlocks.some((block) =>
              /jStat\.optimize\(\s*function\(\s*x\s*\)\s*\{\s*return jStat\.normal\.pdf\(\s*x,\s*2\.5,\s*1\.2\s*\);\s*\},\s*-5,\s*10,\s*\{\s*maximum:\s*true\s*\}\s*\);/.test(
                block
              )
            ),
            true,
            `${fileName} must render optimize maximization example inside a <pre><code> block`
          );
          assert.equal(
            codeBlocks.some((block) =>
              block.includes('optimize( ( x ) =&gt; Math.cos( x ), 0, 2 * Math.PI, 1e-10 );')
            ),
            true,
            `${fileName} must render optimize numeric tolerance shorthand example inside a <pre><code> block`
          );
        }

        if (baseName === 'overview' || baseName === 'all') {
          const codeBlocks = Array.from(
            html.matchAll(/<pre><code>([\s\S]*?)<\/code><\/pre>/g),
            (m) => m[1]
          );
          assert.equal(
            codeBlocks.some((block) => block.includes('-2 * t * u')),
            true,
            `${fileName} must render the Runge-Kutta expression '-2 * t * u' inside a code block`
          );
          assert.equal(
            codeBlocks.some((block) => block.includes('const jStat = require(&#39;jstat&#39;);')),
            true,
            `${fileName} must render loading mode examples inside code blocks`
          );
          assert.doesNotMatch(
            html,
            /-2\s*<em>\s*t\s*<\/em>\s*u/,
            `${fileName} must not corrupt '-2 * t * u' into emphasis markup`
          );
        }

        if (baseName === 'models') {
          assertAnchorPair(html, fileName, 'ols');
          const codeBlocks = Array.from(
            html.matchAll(/<pre><code>([\s\S]*?)<\/code><\/pre>/g),
            (m) => m[1]
          );
          assert.equal(
            codeBlocks.some(
              (block) =>
                block.includes('jStat.models.ols(b,A)') &&
                block.includes('model.t.p') &&
                block.includes('model.f.pvalue')
            ),
            true,
            `${fileName} must render the models.ols example inside a <pre><code> block`
          );
          for (const expectedSnippet of [
            '<code>sigmaHat / Math.sqrt(sub.SSR)</code>',
            '<code>2 * studentt.sf(Math.abs(t), df_resid)</code>',
            '<code>(SSE / df_model) / (SSR / df_resid)</code>',
            '<code>centralF.sf(F_statistic, df_model, df_resid)</code>',
            '<code>1 - (SSR / SST) * ((nobs - 1) / df_resid)</code>',
            '<code>adjust_R2</code>',
          ]) {
            assert.equal(
              html.includes(expectedSnippet),
              true,
              `${fileName} must render ${expectedSnippet}`
            );
          }
        }
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
