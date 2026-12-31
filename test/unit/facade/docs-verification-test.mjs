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
  'kumaraswamy laplace lognormal negbin noncentralt normal pareto poisson studentt ' +
  'triangular tukey uniform weibull'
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

function assertAnchorPair(html, fileName, anchor) {
  assert.equal(html.includes(`id="${anchor}"`), true, `${fileName} must render id="${anchor}"`);
  assert.equal(html.includes(`href="#${anchor}"`), true, `${fileName} must render #${anchor} TOC`);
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
];

function readDoc(relPath) {
  return fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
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

  test('documents M08 additive APIs, updated export counts, and ADR-009 supersession', () => {
    assert.match(readme, /\b182 static keys\b/);
    assert.match(readme, /\b183 pure-core\b/);
    assert.match(readme, /\buppRegGamma\b/);
    assert.match(readme, /\bbinomial\.inv\b/);
    assert.match(readme, /1e-12[\s\S]*lower integer count/i);
    assert.doesNotMatch(readme, /Exact discrete binomial quantile matching R/i);
    assert.match(readme, /\bnoncentralt\.inv\b/);
    assert.match(readme, /\bsf\b/);
    assert.match(readme, /\blogpdf\b/);
    assert.match(readme, /1 - tukey\.cdf/);
    assert.match(readme, /tukey[\s\S]*omits[\s\S]*logpdf/i);
    assert.match(readme, /supersed(?:es|ing)\s+`ADR-009`/i);

    assert.doesNotMatch(readme, /\b181 static keys\b/);
    assert.doesNotMatch(readme, /\b182 pure-core\b/);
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
    assert.match(distributions, /jStat\.kumaraswamy\.variance[\s\S]*ADR-001/);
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

  test('README.md and doc/md/*.md contain zero stale references or fences in doc/md', () => {
    const mdFiles = fs
      .readdirSync(DOC_MD_DIR)
      .filter((name) => name.endsWith('.md'))
      .sort();
    assert.equal(mdFiles.length, 11);

    const allDocPaths = ['README.md', ...mdFiles.map((name) => path.join('doc', 'md', name))];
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

        if (baseName === 'distributions' || baseName === 'all') {
          for (const anchor of M08_DISTRIBUTION_ANCHORS) {
            assertAnchorPair(html, fileName, anchor);
          }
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
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
