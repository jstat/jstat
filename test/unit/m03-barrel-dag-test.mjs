import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import * as boundedBarrel from '../../src/core/distributions/continuous-bounded.ts';
import * as gammaBarrel from '../../src/core/distributions/continuous-gamma.ts';
import * as locationBarrel from '../../src/core/distributions/continuous-location.ts';
import * as discreteBarrel from '../../src/core/distributions/discrete.ts';
import * as distributionsIndex from '../../src/core/distributions/index.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const CORE_DIR = path.join(ROOT_DIR, 'src', 'core');
const FIXTURES_DIR = path.join(ROOT_DIR, 'test', 'fixtures');
const INDEX_PATH = path.join(CORE_DIR, 'distributions', 'index.ts');

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const {
  EXPECTED_DISTRIBUTION_COUNT,
  EXPECTED_DISTRIBUTION_NAMES,
  EXPECTED_DISTRIBUTION_STATIC_METHODS,
} = require('../compat/api-surface-data.js');

const EXPECTED_GROUP_EXPORTS = [
  {
    file: 'continuous-location.ts',
    mod: locationBarrel,
    names: ['cauchy', 'laplace', 'lognormal', 'noncentralt', 'normal', 'skewnormal', 'studentt'],
    expectedMethodCount: 63,
  },
  {
    file: 'continuous-gamma.ts',
    mod: gammaBarrel,
    names: ['centralF', 'chisquare', 'exponential', 'gamma', 'invgamma', 'noncentralF', 'weibull'],
    expectedMethodCount: 65,
  },
  {
    file: 'continuous-bounded.ts',
    mod: boundedBarrel,
    names: ['arcsine', 'beta', 'kumaraswamy', 'pareto', 'triangular', 'tukey', 'uniform'],
    expectedMethodCount: 61,
  },
  {
    file: 'discrete.ts',
    mod: discreteBarrel,
    names: ['binomial', 'hypgeom', 'negbin', 'poisson'],
    expectedMethodCount: 22,
  },
];

const EXPECTED_DISTRIBUTION_TYPE_NAMES = [
  'ArcsineDistribution',
  'BetaDistribution',
  'BinomialDistribution',
  'CauchyDistribution',
  'CentralFDistribution',
  'ChisquareDistribution',
  'ExponentialDistribution',
  'GammaDistribution',
  'HypgeomDistribution',
  'InvgammaDistribution',
  'KumaraswamyDistribution',
  'LaplaceDistribution',
  'LognormalDistribution',
  'NegbinDistribution',
  'NoncentralFDistribution',
  'NoncentraltDistribution',
  'NormalDistribution',
  'ParetoDistribution',
  'PoissonDistribution',
  'SkewnormalDistribution',
  'StudenttDistribution',
  'TriangularDistribution',
  'TukeyDistribution',
  'UniformDistribution',
  'WeibullDistribution',
];

const V2_ONLY_DISTRIBUTIONS = new Set(['noncentralF', 'skewnormal']);

const V2_ADDED_DISTRIBUTION_STATIC_METHODS = {
  arcsine: ['logpdf', 'sf'],
  beta: ['logpdf', 'sf'],
  binomial: ['inv', 'logpdf', 'sf'],
  cauchy: ['logpdf', 'sf'],
  centralF: ['logpdf', 'sf'],
  chisquare: ['logpdf', 'sf'],
  exponential: ['logpdf', 'sf'],
  gamma: ['logpdf', 'sf'],
  hypgeom: ['logpdf', 'sf'],
  invgamma: ['logpdf', 'sf'],
  kumaraswamy: ['logpdf', 'sf'],
  laplace: ['inv', 'logpdf', 'sf'],
  lognormal: ['logpdf', 'sf'],
  negbin: ['logpdf', 'sf'],
  noncentralF: ['cdf', 'inv', 'logpdf', 'mean', 'pdf', 'sample', 'sf', 'variance'],
  noncentralt: ['inv', 'logpdf', 'sf'],
  normal: ['logpdf', 'sf'],
  pareto: ['logpdf', 'sf'],
  poisson: ['logpdf', 'sf'],
  skewnormal: ['cdf', 'inv', 'logpdf', 'mean', 'median', 'mode', 'pdf', 'sample', 'sf', 'variance'],
  studentt: ['logpdf', 'sf'],
  triangular: ['logpdf', 'sf'],
  tukey: ['sf'],
  uniform: ['logpdf', 'sf'],
  weibull: ['logpdf', 'sf'],
};

const FORBIDDEN_LEAKED_HELPERS = [
  'arcsineLogpdf',
  'arcsineSf',
  'bd0Exact',
  'betaCdf',
  'betaLogpdf',
  'betaSf',
  'betinc',
  'binomialInv',
  'binomialInvMeetsTarget',
  'binomialLogpdf',
  'binomialPdf',
  'binomialSf',
  'cauchyLogpdf',
  'cauchySf',
  'centralFCdf',
  'centralFInvDirect',
  'centralFLogpdf',
  'centralFLogpdfDirect',
  'centralFPdfDirect',
  'centralFSampleDirect',
  'centralFSf',
  'centralFSfDirect',
  'chisquareLogpdf',
  'chisquareSf',
  'computeBetaArgs',
  'evalBetaCdf',
  'evalPoly',
  'exactBetaCf',
  'exactBinomialCdf',
  'exactBinomialSf',
  'exactIbetaIntComplement',
  'exactIbetaPair',
  'exactIbetaSmallBComplement',
  'exponentialLogpdf',
  'exponentialSf',
  'findSeriesPeak',
  'gammaLogpdf',
  'gammaSf',
  'hypgeomLogMass',
  'hypgeomLogpdf',
  'hypgeomSf',
  'invgammaLogpdf',
  'invgammaSf',
  'isInvalidHypgeomParams',
  'klTerm',
  'kumaraswamyLogpdf',
  'kumaraswamySf',
  'laplaceInv',
  'laplaceLogpdf',
  'laplaceSf',
  'laplaceSign',
  'logBetaDensityTerm',
  'logBinomMass',
  'logGamma1p',
  'logGammaRatioSmallB',
  'logNormalCdf',
  'logPoissonWeight',
  'lognormalLogpdf',
  'lognormalSf',
  'lowRegGammaLargeStable',
  'lowRegGammaTemme',
  'negbinLogpdf',
  'negbinSf',
  'noncentralFCdf',
  'noncentralFCdfSfPositive',
  'noncentralFCdfSfQuad',
  'noncentralFInv',
  'noncentralFInvPositive',
  'noncentralFLogpdf',
  'noncentralFLogpdfPositive',
  'noncentralFLogpdfQuad',
  'noncentralFMean',
  'noncentralFPdf',
  'noncentralFSample',
  'noncentralFSf',
  'noncentralFVariance',
  'noncentraltCdfCore',
  'noncentraltInv',
  'noncentraltInvCore',
  'noncentraltLogpdf',
  'noncentraltLogpdfCore',
  'noncentraltSf',
  'noncentraltSfCore',
  'normalCdf',
  'normalInv',
  'normalLogpdf',
  'normalSf',
  'owensT',
  'paretoLogpdf',
  'paretoSf',
  'poissonBd0',
  'poissonLogpdf',
  'poissonSampleDirect',
  'poissonSf',
  'poissonStirlerr',
  'regGammaTail',
  'skewnormalCdf',
  'skewnormalInv',
  'skewnormalLogpdf',
  'skewnormalLowerTail',
  'skewnormalMean',
  'skewnormalMedian',
  'skewnormalMode',
  'skewnormalModeZ',
  'skewnormalPdf',
  'skewnormalSample',
  'skewnormalSf',
  'skewnormalVariance',
  'stableBetaln',
  'stirlerr',
  'studenttCdf',
  'studenttInv',
  'studenttLogpdf',
  'studenttPdf',
  'studenttSf',
  'triangularLogpdf',
  'triangularSf',
  'tukeyCdf',
  'tukeyInv',
  'tukeyQinv',
  'tukeySf',
  'tukeyWprob',
  'uniformLogpdf',
  'uniformSf',
  'uppRegGammaTail',
  'weibullLogpdf',
  'weibullSf',
];

const EXPECTED_DISTRIBUTION_FILES = [
  'distributions/continuous-bounded.ts',
  'distributions/continuous-bounded/beta-kumaraswamy-pareto.ts',
  'distributions/continuous-bounded/tukey.ts',
  'distributions/continuous-bounded/uniform-triangular-arcsine.ts',
  'distributions/continuous-gamma.ts',
  'distributions/continuous-gamma/exponential-weibull-centralf.ts',
  'distributions/continuous-gamma/gamma-invgamma-chisquare.ts',
  'distributions/continuous-gamma/noncentralf-beta.ts',
  'distributions/continuous-gamma/noncentralf-helpers.ts',
  'distributions/continuous-gamma/noncentralf-quad.ts',
  'distributions/continuous-gamma/noncentralf.ts',
  'distributions/continuous-location.ts',
  'distributions/continuous-location/laplace-studentt-noncentralt.ts',
  'distributions/continuous-location/noncentralt-helpers.ts',
  'distributions/continuous-location/normal-lognormal-cauchy.ts',
  'distributions/continuous-location/owens-t.ts',
  'distributions/continuous-location/skewnormal.ts',
  'distributions/discrete.ts',
  'distributions/discrete/binomial-negbin-hypgeom.ts',
  'distributions/discrete/poisson.ts',
  'distributions/index.ts',
];

const EXPECTED_SAMPLER_ARITIES = [
  ['arcsine', 'sample', 3],
  ['beta', 'sample', 3],
  ['cauchy', 'sample', 3],
  ['centralF', 'sample', 3],
  ['chisquare', 'sample', 2],
  ['exponential', 'sample', 2],
  ['gamma', 'sample', 3],
  ['invgamma', 'sample', 3],
  ['laplace', 'sample', 3],
  ['lognormal', 'sample', 3],
  ['noncentralF', 'sample', 4],
  ['normal', 'sample', 3],
  ['poisson', 'sample', 2],
  ['poisson', 'sampleLarge', 2],
  ['poisson', 'sampleSmall', 2],
  ['skewnormal', 'sample', 4],
  ['studentt', 'sample', 2],
  ['triangular', 'sample', 4],
  ['uniform', 'sample', 3],
  ['weibull', 'sample', 3],
];

const NON_SAMPLER_DISTRIBUTIONS = [
  'binomial',
  'hypgeom',
  'kumaraswamy',
  'negbin',
  'noncentralt',
  'pareto',
  'tukey',
];

const ORACLE_BASELINES = {
  'jstat-1.9.6.js': {
    size: 129959,
    sha256: '0f259c0087245bbac00916bd961216d727fb253bd00b0cd410c99768d2a881b4',
  },
  'jstat-1.9.6.min.js': {
    size: 73407,
    sha256: 'e478a6ab6324e735d927529b5e97506df97dd3a4ced8c744c8e00b90da95dcc0',
  },
};

const ORIG_MATH_RANDOM = Math.random;
const ORIG_JSTAT_RANDOM = jStat._random_fn;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must remain unchanged');
  assert.strictEqual(jStat._random_fn, ORIG_JSTAT_RANDOM, 'jStat._random_fn must remain unchanged');
  for (const [fileName, baseline] of Object.entries(ORACLE_BASELINES)) {
    const filePath = path.join(FIXTURES_DIR, fileName);
    assert.strictEqual(
      sha256File(filePath),
      baseline.sha256,
      `test/fixtures/${fileName} digest must remain untouched`
    );
  }
});

function compareLex(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function listCoreTsFiles(dir, rootDir = dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listCoreTsFiles(fullPath, rootDir));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      results.push(path.relative(rootDir, fullPath).split(path.sep).join('/'));
    }
  }
  results.sort(compareLex);
  return results;
}

function isIdentStart(ch) {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || ch === '$';
}

function isIdentPart(ch) {
  return isIdentStart(ch) || (ch >= '0' && ch <= '9');
}

function readStringLike(source, startIndex, startLine, quote, isTplStart = false) {
  let idx = startIndex;
  let line = startLine;
  let value = '';
  while (idx < source.length) {
    const ch = source[idx];
    if (ch === '\\' && idx + 1 < source.length) {
      if (source[idx + 1] === '\n') {
        line += 1;
      }
      value += source[idx + 1];
      idx += 2;
      continue;
    }
    if (quote === '`' && ch === '$' && source[idx + 1] === '{') {
      return {
        token: { kind: 'template_part', value, line: startLine },
        enterExpr: true,
        nextIndex: idx + 2,
        nextLine: line,
      };
    }
    if (ch === quote) {
      const kind = quote === '`' && !isTplStart ? 'template_tail' : 'string';
      return {
        token: { kind, value, line: startLine },
        enterExpr: false,
        nextIndex: idx + 1,
        nextLine: line,
      };
    }
    if (ch === '\n') {
      line += 1;
    }
    value += ch;
    idx += 1;
  }
  return {
    token: { kind: 'string', value, line: startLine },
    enterExpr: false,
    nextIndex: idx,
    nextLine: line,
  };
}

function tokenizeTs(source) {
  const tokens = [];
  const tplDepths = [];
  let idx = 0;
  let line = 1;

  while (idx < source.length) {
    const ch = source[idx];
    const next = source[idx + 1];
    if (ch === '\n') {
      line += 1;
      idx += 1;
    } else if (ch <= ' ') {
      idx += 1;
    } else if (ch === '/' && next === '/') {
      idx += 2;
      while (idx < source.length && source[idx] !== '\n') {
        idx += 1;
      }
    } else if (ch === '/' && next === '*') {
      idx += 2;
      while (idx < source.length && !(source[idx] === '*' && source[idx + 1] === '/')) {
        if (source[idx] === '\n') {
          line += 1;
        }
        idx += 1;
      }
      idx += 2;
    } else if (ch === "'" || ch === '"' || ch === '`') {
      const res = readStringLike(source, idx + 1, line, ch, true);
      tokens.push(res.token);
      if (res.enterExpr) {
        tplDepths.push(0);
      }
      idx = res.nextIndex;
      line = res.nextLine;
    } else if (ch === '{' && tplDepths.length > 0) {
      tplDepths[tplDepths.length - 1] += 1;
      tokens.push({ kind: 'punct', value: '{', line });
      idx += 1;
    } else if (ch === '}' && tplDepths.length > 0) {
      const top = tplDepths[tplDepths.length - 1];
      if (top === 0) {
        tplDepths.pop();
        const res = readStringLike(source, idx + 1, line, '`', false);
        tokens.push(res.token);
        if (res.enterExpr) {
          tplDepths.push(0);
        }
        idx = res.nextIndex;
        line = res.nextLine;
      } else {
        tplDepths[tplDepths.length - 1] = top - 1;
        tokens.push({ kind: 'punct', value: '}', line });
        idx += 1;
      }
    } else if (isIdentStart(ch)) {
      const start = idx;
      idx += 1;
      while (idx < source.length && isIdentPart(source[idx])) {
        idx += 1;
      }
      tokens.push({ kind: 'ident', value: source.slice(start, idx), line });
    } else if (ch === '?' && next === '.' && !(source[idx + 2] >= '0' && source[idx + 2] <= '9')) {
      tokens.push({ kind: 'punct', value: '?.', line });
      idx += 2;
    } else {
      tokens.push({ kind: 'punct', value: ch, line });
      idx += 1;
    }
  }

  return tokens;
}

function skipBalancedBraces(tokens, openIndex) {
  let depth = 0;
  for (let i = openIndex; i < tokens.length; i += 1) {
    if (tokens[i].kind === 'punct' && tokens[i].value === '{') {
      depth += 1;
    } else if (tokens[i].kind === 'punct' && tokens[i].value === '}') {
      depth -= 1;
      if (depth === 0) {
        return i;
      }
    }
  }
  return tokens.length - 1;
}

function extractModuleSpecifiers(filePath, source) {
  const tokens = tokenizeTs(source);
  const specifiers = [];
  const forbiddenLoads = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const prev = i > 0 ? tokens[i - 1] : null;
    const tok = tokens[i];
    const next = tokens[i + 1];
    if (
      tok.kind !== 'ident' ||
      (prev && prev.kind === 'punct' && (prev.value === '.' || prev.value === '?.'))
    ) {
      continue;
    }

    if (tok.value === 'require' && next?.kind === 'punct' && next.value === '(') {
      forbiddenLoads.push({ file: filePath, line: tok.line, kind: 'require' });
    } else if (tok.value === 'import') {
      if (next?.kind === 'punct' && next.value === '(') {
        forbiddenLoads.push({ file: filePath, line: tok.line, kind: 'dynamic-import' });
      } else if (next?.kind === 'string') {
        specifiers.push({ specifier: next.value, line: tok.line });
        i += 1;
      } else {
        let j = i + 1;
        while (j < tokens.length && !(tokens[j].kind === 'punct' && tokens[j].value === ';')) {
          const cur = tokens[j];
          if (cur.kind === 'ident' && cur.value === 'require' && tokens[j + 1]?.value === '(') {
            forbiddenLoads.push({ file: filePath, line: cur.line, kind: 'import-equals-require' });
            break;
          }
          if (cur.kind === 'punct' && cur.value === '{') {
            j = skipBalancedBraces(tokens, j) + 1;
            continue;
          }
          if (cur.kind === 'ident' && cur.value === 'from' && tokens[j + 1]?.kind === 'string') {
            specifiers.push({ specifier: tokens[j + 1].value, line: cur.line });
            j += 1;
            break;
          }
          j += 1;
        }
        i = j;
      }
    } else if (tok.value === 'export') {
      let j = i + 1;
      if (tokens[j]?.kind === 'ident' && tokens[j].value === 'type') {
        j += 1;
      }
      if (tokens[j]?.kind === 'punct' && tokens[j].value === '{') {
        j = skipBalancedBraces(tokens, j) + 1;
      } else if (tokens[j]?.kind === 'punct' && tokens[j].value === '*') {
        j += tokens[j + 1]?.kind === 'ident' && tokens[j + 1].value === 'as' ? 3 : 1;
      } else {
        continue;
      }
      if (
        tokens[j]?.kind === 'ident' &&
        tokens[j].value === 'from' &&
        tokens[j + 1]?.kind === 'string'
      ) {
        specifiers.push({ specifier: tokens[j + 1].value, line: tokens[j].line });
        i = j + 1;
      }
    }
  }

  return { specifiers, forbiddenLoads };
}

function analyzeCoreModuleGraph(coreDir) {
  const files = listCoreTsFiles(coreDir);
  const graph = new Map();
  const violations = [];

  for (const relPath of files) {
    const fullPath = path.join(coreDir, relPath);
    const { specifiers, forbiddenLoads } = extractModuleSpecifiers(
      relPath,
      fs.readFileSync(fullPath, 'utf8')
    );
    const edges = new Set();

    for (const load of forbiddenLoads) {
      violations.push(`${load.file}:${load.line} forbidden ${load.kind}`);
    }
    for (const { specifier, line } of specifiers) {
      if (!specifier.startsWith('./') && !specifier.startsWith('../')) {
        violations.push(`${relPath}:${line} non-relative import '${specifier}'`);
      } else if (!specifier.endsWith('.ts')) {
        violations.push(`${relPath}:${line} missing .ts extension in '${specifier}'`);
      } else {
        const resolved = path.resolve(path.dirname(fullPath), specifier);
        const relTarget = path.relative(coreDir, resolved).split(path.sep).join('/');
        if (relTarget.startsWith('..') || path.isAbsolute(relTarget)) {
          violations.push(`${relPath}:${line} escapes src/core via '${specifier}'`);
        } else if (!fs.existsSync(resolved)) {
          violations.push(`${relPath}:${line} missing target '${specifier}'`);
        } else {
          edges.add(relTarget);
        }
      }
    }
    graph.set(relPath, Array.from(edges).sort(compareLex));
  }

  return { files, graph, violations };
}

function findGraphCycles(graph) {
  const state = new Map();
  const stack = [];
  const cycles = [];

  function dfs(node) {
    state.set(node, 1);
    stack.push(node);
    for (const next of graph.get(node) ?? []) {
      const nextState = state.get(next) ?? 0;
      if (nextState === 1) {
        cycles.push([...stack.slice(stack.indexOf(next)), next]);
      } else if (nextState === 0) {
        dfs(next);
      }
    }
    stack.pop();
    state.set(node, 2);
  }

  for (const node of Array.from(graph.keys()).sort(compareLex)) {
    if ((state.get(node) ?? 0) === 0) {
      dfs(node);
    }
  }
  return cycles;
}

function parseBarrelReexports(source) {
  const tokens = tokenizeTs(source);
  const valueExports = [];
  const typeExports = [];
  const sources = new Set();

  let i = 0;
  while (i < tokens.length) {
    const startTok = tokens[i];
    if (startTok.kind !== 'ident' || startTok.value !== 'export') {
      throw new Error(`unexpected top-level token '${startTok.value}' at line ${startTok.line}`);
    }
    i += 1;

    let isType = false;
    if (tokens[i]?.kind === 'ident' && tokens[i].value === 'type') {
      isType = true;
      i += 1;
    }

    if (tokens[i]?.kind !== 'punct' || tokens[i].value !== '{') {
      throw new Error(
        `expected named re-export list at line ${tokens[i]?.line ?? startTok.line}, got '${tokens[i]?.value ?? 'EOF'}'`
      );
    }
    i += 1;

    const names = [];
    while (i < tokens.length && !(tokens[i].kind === 'punct' && tokens[i].value === '}')) {
      const nameTok = tokens[i];
      if (nameTok.kind !== 'ident') {
        throw new Error(`expected identifier in export list at line ${nameTok.line}`);
      }
      names.push(nameTok.value);
      i += 1;
      if (tokens[i]?.kind === 'punct' && tokens[i].value === ',') {
        i += 1;
      } else if (tokens[i]?.kind !== 'punct' || tokens[i].value !== '}') {
        throw new Error(`expected ',' or '}' in export list at line ${tokens[i]?.line ?? 'EOF'}`);
      }
    }

    if (names.length === 0 || tokens[i]?.kind !== 'punct' || tokens[i].value !== '}') {
      throw new Error(`unterminated or empty export list at line ${startTok.line}`);
    }
    i += 1;

    if (tokens[i]?.kind !== 'ident' || tokens[i].value !== 'from') {
      throw new Error(`expected 'from' clause in barrel re-export at line ${startTok.line}`);
    }
    i += 1;

    const specTok = tokens[i];
    if (
      specTok?.kind !== 'string' ||
      !specTok.value.startsWith('./') ||
      !specTok.value.endsWith('.ts')
    ) {
      throw new Error(`expected relative .ts specifier at line ${specTok?.line ?? startTok.line}`);
    }
    sources.add(specTok.value);
    i += 1;

    if (tokens[i]?.kind !== 'punct' || tokens[i].value !== ';') {
      throw new Error(`expected ';' after barrel re-export at line ${specTok.line}`);
    }
    i += 1;

    if (isType) {
      typeExports.push(...names);
    } else {
      valueExports.push(...names);
    }
  }

  return {
    valueExports: valueExports.sort(compareLex),
    typeExports: typeExports.sort(compareLex),
    sources: Array.from(sources).sort(compareLex),
  };
}

describe('M03 distributions 5-barrel export inventory and method surface', () => {
  test('exports exact 25 distributions and 211 static methods (145 v1 + 66 v2) across all 5 barrels with zero helper leakage', () => {
    const unionNames = [];
    let totalMethods = 0;
    let totalV1Methods = 0;
    let totalV2AddedMethods = 0;

    for (const group of EXPECTED_GROUP_EXPORTS) {
      const actualKeys = Object.keys(group.mod).sort(compareLex);
      assert.deepStrictEqual(actualKeys, group.names, `group barrel ${group.file}`);

      for (const helper of FORBIDDEN_LEAKED_HELPERS) {
        assert.strictEqual(
          Object.prototype.hasOwnProperty.call(group.mod, helper),
          false,
          `${group.file} must not leak internal helper '${helper}'`
        );
      }

      let groupMethodCount = 0;
      for (const distName of group.names) {
        unionNames.push(distName);
        assert.strictEqual(
          distributionsIndex[distName],
          group.mod[distName],
          `index.${distName} must be referentially identical to ${group.file}.${distName}`
        );
        const expectedMethods = [...EXPECTED_DISTRIBUTION_STATIC_METHODS[distName]];
        const v2Added = V2_ADDED_DISTRIBUTION_STATIC_METHODS[distName] ?? [];
        const v2AddedSet = new Set(v2Added);
        const expectedV1Methods = expectedMethods.filter((m) => !v2AddedSet.has(m));
        const actualMethods = Object.keys(distributionsIndex[distName]).sort(compareLex);

        assert.deepStrictEqual(actualMethods, expectedMethods, `core ${distName} method set`);
        for (const methodName of expectedMethods) {
          assert.strictEqual(
            typeof distributionsIndex[distName][methodName],
            'function',
            `core ${distName}.${methodName}`
          );
        }

        if (V2_ONLY_DISTRIBUTIONS.has(distName)) {
          assert.deepStrictEqual(
            expectedV1Methods,
            [],
            `v2-only ${distName} must have 0 v1 methods`
          );
          assert.strictEqual(
            jStat[distName],
            undefined,
            `1.x oracle must omit v2-only distribution ${distName}`
          );
        } else {
          const v1Methods = Object.keys(jStat[distName]).sort(compareLex);
          assert.deepStrictEqual(v1Methods, expectedV1Methods, `1.x ${distName} method set`);
          for (const methodName of expectedV1Methods) {
            assert.strictEqual(
              typeof jStat[distName][methodName],
              'function',
              `1.x ${distName}.${methodName}`
            );
          }
          for (const methodName of v2Added) {
            assert.strictEqual(
              jStat[distName][methodName],
              undefined,
              `1.x oracle must omit v2-added ${distName}.${methodName}`
            );
          }
        }
        groupMethodCount += expectedMethods.length;
        totalV1Methods += expectedV1Methods.length;
        totalV2AddedMethods += v2Added.length;
      }

      assert.strictEqual(
        groupMethodCount,
        group.expectedMethodCount,
        `${group.file} static method count`
      );
      totalMethods += groupMethodCount;
    }

    const indexKeys = Object.keys(distributionsIndex).sort(compareLex);
    assert.strictEqual(indexKeys.length, EXPECTED_DISTRIBUTION_COUNT);
    assert.strictEqual(indexKeys.length, 25);
    assert.deepStrictEqual(indexKeys, [...EXPECTED_DISTRIBUTION_NAMES]);
    assert.deepStrictEqual([...unionNames].sort(compareLex), [...EXPECTED_DISTRIBUTION_NAMES]);
    assert.strictEqual(new Set(unionNames).size, 25);
    assert.strictEqual(totalMethods, 211);
    assert.strictEqual(totalV1Methods, 145);
    assert.strictEqual(totalV2AddedMethods, 66);
    assert.strictEqual(distributionsIndex.tukey.logpdf, undefined);

    for (const helper of FORBIDDEN_LEAKED_HELPERS) {
      assert.strictEqual(
        Object.prototype.hasOwnProperty.call(distributionsIndex, helper),
        false,
        `index.ts must not leak internal helper '${helper}'`
      );
    }

    for (const [distName, methodName, expectedCoreArity] of EXPECTED_SAMPLER_ARITIES) {
      const coreFn = distributionsIndex[distName][methodName];
      assert.strictEqual(
        coreFn.length,
        expectedCoreArity,
        `${distName}.${methodName} core arity (ADR-006)`
      );
      if (V2_ONLY_DISTRIBUTIONS.has(distName)) {
        assert.strictEqual(
          jStat[distName],
          undefined,
          `1.x oracle must omit v2-only distribution ${distName}`
        );
      } else {
        const v1Fn = jStat[distName][methodName];
        assert.strictEqual(
          coreFn.length,
          v1Fn.length + 1,
          `${distName}.${methodName} core arity must equal v1 arity + 1 (explicit rng)`
        );
      }
    }

    for (const distName of NON_SAMPLER_DISTRIBUTIONS) {
      assert.strictEqual(
        Object.prototype.hasOwnProperty.call(distributionsIndex[distName], 'sample'),
        false,
        `${distName} must not define a sample method`
      );
    }
  });

  test('src/core/distributions/index.ts uses strictly static named value and type re-exports for all 25 distributions', () => {
    const source = fs.readFileSync(INDEX_PATH, 'utf8');
    const parsed = parseBarrelReexports(source);

    assert.deepStrictEqual(parsed.valueExports, [...EXPECTED_DISTRIBUTION_NAMES]);
    assert.deepStrictEqual(parsed.typeExports, EXPECTED_DISTRIBUTION_TYPE_NAMES);
    assert.deepStrictEqual(parsed.sources, [
      './continuous-bounded.ts',
      './continuous-gamma.ts',
      './continuous-location.ts',
      './discrete.ts',
    ]);

    // Parser self-tests confirming wildcard exports, declarations, and imports are rejected.
    assert.throws(() => parseBarrelReexports("export * from './discrete.ts';"), /named re-export/);
    assert.throws(() => parseBarrelReexports('export const leak = 1;'), /named re-export/);
    assert.throws(() => parseBarrelReexports('export let mutable = 1;'), /named re-export/);
    assert.throws(
      () => parseBarrelReexports("import { poisson } from './discrete.ts'; export { poisson };"),
      /unexpected top-level token/
    );
  });
});

describe('M03 pure-leaf DAG isolation and frozen 1.x oracle integrity', () => {
  test('src/core/distributions/**/*.ts and full src/core/**/*.ts enforce pure-leaf isolation and zero circular imports', () => {
    const { files, graph, violations } = analyzeCoreModuleGraph(CORE_DIR);
    const distFiles = files.filter((f) => f.startsWith('distributions/'));

    assert.deepStrictEqual(distFiles, EXPECTED_DISTRIBUTION_FILES);
    assert.deepStrictEqual(violations, []);
    assert.deepStrictEqual(findGraphCycles(graph), []);

    // Verify expected cross-family and sibling DAG edges are resolved and remain acyclic.
    const laplaceEdges = graph.get(
      'distributions/continuous-location/laplace-studentt-noncentralt.ts'
    );
    assert.strictEqual(
      laplaceEdges.includes('distributions/continuous-location/noncentralt-helpers.ts'),
      true
    );
    const nctHelperEdges = graph.get('distributions/continuous-location/noncentralt-helpers.ts');
    assert.strictEqual(
      nctHelperEdges.includes('distributions/continuous-location/laplace-studentt-noncentralt.ts'),
      false
    );
    assert.strictEqual(
      graph
        .get('distributions/continuous-gamma/exponential-weibull-centralf.ts')
        .includes('distributions/discrete/binomial-negbin-hypgeom.ts'),
      true
    );
    assert.strictEqual(
      graph
        .get('distributions/continuous-bounded/tukey.ts')
        .includes('distributions/continuous-location/normal-lognormal-cauchy.ts'),
      true
    );
    assert.deepStrictEqual(graph.get('distributions/continuous-gamma/noncentralf.ts'), [
      'distributions/continuous-gamma/exponential-weibull-centralf.ts',
      'distributions/continuous-gamma/noncentralf-beta.ts',
      'distributions/continuous-gamma/noncentralf-helpers.ts',
      'distributions/continuous-gamma/noncentralf-quad.ts',
      'special/samplers.ts',
      'types.ts',
    ]);
    assert.deepStrictEqual(graph.get('distributions/continuous-gamma/noncentralf-beta.ts'), [
      'special/beta.ts',
      'special/erf.ts',
      'special/gamma.ts',
    ]);
    assert.deepStrictEqual(graph.get('distributions/continuous-gamma/noncentralf-quad.ts'), [
      'distributions/continuous-gamma/noncentralf-beta.ts',
      'special/gamma.ts',
    ]);
    assert.deepStrictEqual(graph.get('distributions/continuous-gamma/noncentralf-helpers.ts'), [
      'distributions/discrete/binomial-negbin-hypgeom.ts',
      'internal/invoke.ts',
      'special/beta.ts',
      'special/gamma.ts',
      'special/samplers.ts',
      'types.ts',
    ]);
    assert.deepStrictEqual(graph.get('distributions/continuous-location/owens-t.ts'), [
      'distributions/continuous-location/normal-lognormal-cauchy.ts',
      'special/erf.ts',
    ]);
    assert.deepStrictEqual(graph.get('distributions/continuous-location/skewnormal.ts'), [
      'distributions/continuous-location/normal-lognormal-cauchy.ts',
      'distributions/continuous-location/owens-t.ts',
      'special/erf.ts',
      'special/samplers.ts',
      'types.ts',
    ]);
    assert.deepStrictEqual(graph.get('distributions/index.ts'), [
      'distributions/continuous-bounded.ts',
      'distributions/continuous-gamma.ts',
      'distributions/continuous-location.ts',
      'distributions/discrete.ts',
    ]);

    // Isolated negative-fixture self-tests exercising all pure-leaf and cycle detections.
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-m03-dag-'));
    try {
      const tmpCore = path.join(tmpRoot, 'core');
      fs.mkdirSync(tmpCore, { recursive: true });
      fs.writeFileSync(path.join(tmpRoot, 'outside.ts'), 'export const outside = 1;\n');
      fs.writeFileSync(
        path.join(tmpCore, 'bad.ts'),
        [
          "import fs from 'node:fs';",
          "import 'node:os';",
          "import { u } from './utils.js';",
          "import { outside } from '../outside.ts';",
          "import { missing } from './missing.ts';",
          "const cjs = require('node:path');",
          "import cjsEq = require('node:fs');",
          "const dyn = () => import('./b.ts');",
          "import { b } from './b.ts';",
          'export const bad = [fs, u, outside, missing, cjs, cjsEq, dyn, b];',
        ].join('\n')
      );
      fs.writeFileSync(
        path.join(tmpCore, 'b.ts'),
        "import { bad } from './bad.ts';\nexport const b = bad;\n"
      );

      const neg = analyzeCoreModuleGraph(tmpCore);
      assert.deepStrictEqual(neg.violations, [
        'bad.ts:6 forbidden require',
        'bad.ts:7 forbidden import-equals-require',
        'bad.ts:8 forbidden dynamic-import',
        "bad.ts:1 non-relative import 'node:fs'",
        "bad.ts:2 non-relative import 'node:os'",
        "bad.ts:3 missing .ts extension in './utils.js'",
        "bad.ts:4 escapes src/core via '../outside.ts'",
        "bad.ts:5 missing target './missing.ts'",
      ]);
      assert.deepStrictEqual(neg.graph.get('bad.ts'), ['b.ts']);
      assert.deepStrictEqual(neg.graph.get('b.ts'), ['bad.ts']);
      assert.deepStrictEqual(findGraphCycles(neg.graph), [['b.ts', 'bad.ts', 'b.ts']]);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }

    const threeNodeCycle = new Map([
      ['a.ts', ['b.ts']],
      ['b.ts', ['c.ts']],
      ['c.ts', ['a.ts']],
    ]);
    assert.strictEqual(findGraphCycles(threeNodeCycle).length, 1);

    const acyclicDiamond = new Map([
      ['a.ts', ['b.ts', 'c.ts']],
      ['b.ts', ['d.ts']],
      ['c.ts', ['d.ts']],
      ['d.ts', []],
    ]);
    assert.deepStrictEqual(findGraphCycles(acyclicDiamond), []);
  });

  test('preserves frozen 1.x oracle fixtures jstat-1.9.6.js and jstat-1.9.6.min.js', () => {
    for (const [fileName, baseline] of Object.entries(ORACLE_BASELINES)) {
      const filePath = path.join(FIXTURES_DIR, fileName);
      assert.strictEqual(
        fs.statSync(filePath).size,
        baseline.size,
        `test/fixtures/${fileName} byte size`
      );
      assert.strictEqual(sha256File(filePath), baseline.sha256, `test/fixtures/${fileName} sha256`);
    }
  });
});
