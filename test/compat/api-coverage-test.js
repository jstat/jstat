'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  EXPECTED_STATIC_KEYS,
  EXPECTED_STATIC_TYPE_OVERRIDES,
  EXPECTED_PROTOTYPE_KEYS_V2,
  EXPECTED_PROTOTYPE_TYPE_OVERRIDES,
  EXPECTED_UTILS_KEYS,
  EXPECTED_MODELS_KEYS,
  EXPECTED_DISTRIBUTION_NAMES,
  EXPECTED_DISTRIBUTION_PROTO_METHODS,
  EXPECTED_DISTRIBUTION_STATIC_METHODS,
} = require('./api-surface-data.js');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const TEST_DIR = path.join(ROOT_DIR, 'test');

const EXCLUDED_FILES = new Set([
  'test/compat/api-surface-data.js',
  'test/compat/api-surface-test.js',
  'test/compat/surface-assert.js',
  'test/compat/api-coverage-test.js',
  'test/tooling/baseline-integrity-test.js',
  'test/tooling/suite-hygiene-test.js',
  'test/helpers-test.js',
]);

const EXPECTATIONS_FILE_RE = /^test\/v2-fixes\/expectations\/[^/]+\.js$/;
const JSTAT_ROOT_RE = '(?:jStat|api|mainJStat|minJStat|amdJStat|browserJStat)';
const JSTAT_CALL_OPEN_RE = new RegExp(`(?<!\\.)\\b${JSTAT_ROOT_RE}\\s*\\(`, 'g');
const JSTAT_RHS_RE = new RegExp(`^(?:new\\s+)?${JSTAT_ROOT_RE}\\s*\\(`);
const DIST_DIRECT_RHS_RE = new RegExp(`^(?:new\\s+)?${JSTAT_ROOT_RE}\\.([A-Za-z_$][\\w$]*)\\s*\\(`);
const STRIP_TOKEN_RE =
  /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g;
const TEST_BLOCK_START_RE =
  /\btest\s*\([^;{}]*(?:\{[^{}]*\}[^;{}]*)?(?:=>|function\s*(?:[A-Za-z_$][\w$]*)?\s*\([^)]*\))\s*\{/g;

const STATIC_ALIAS_COVERING_FILES = Object.freeze(
  Object.assign(Object.create(null), { jStat: 'test/umd/commonjs-test.js' })
);

const UTILS_ALIAS_COVERING_FILES = Object.freeze(
  Object.assign(Object.create(null), {
    calcRdx: 'test/core/utils-test.js',
    isArray: 'test/core/utils-test.js',
    isFunction: 'test/core/utils-test.js',
    isNumber: 'test/core/utils-test.js',
    toVector: 'test/core/utils-test.js',
  })
);

const PROTO_TABLE_DRIVEN_COVERING_FILES = Object.freeze(
  Object.assign(Object.create(null), {
    factorial: 'test/special/prototype-test.js',
    factorialln: 'test/special/prototype-test.js',
    gammafn: 'test/special/prototype-test.js',
    gammaln: 'test/special/prototype-test.js',
  })
);

const DISTRIBUTION_TEST_FILES = Object.freeze(
  Object.assign(Object.create(null), {
    arcsine: 'test/distribution/arcsine-test.js',
    beta: 'test/distribution/beta-test.js',
    binomial: 'test/distribution/binomial-test.js',
    cauchy: 'test/distribution/cauchy-test.js',
    centralF: 'test/distribution/central-f-test.js',
    chisquare: 'test/distribution/chisquare-test.js',
    exponential: 'test/distribution/exponential-test.js',
    gamma: 'test/distribution/gamma-test.js',
    hypgeom: 'test/distribution/hypergeometric-test.js',
    invgamma: 'test/distribution/inverse-gamma-test.js',
    kumaraswamy: 'test/distribution/kumaraswamy-test.js',
    laplace: 'test/distribution/laplace-test.js',
    lognormal: 'test/distribution/lognormal-test.js',
    negbin: 'test/distribution/neg-bin-test.js',
    noncentralF: 'test/distribution/noncentral-f-test.js',
    noncentralt: 'test/distribution/noncentralt-test.js',
    normal: 'test/distribution/normal-test.js',
    pareto: 'test/distribution/pareto-test.js',
    poisson: 'test/distribution/poisson-test.js',
    skewnormal: 'test/distribution/skewnormal-test.js',
    studentt: 'test/distribution/student-t-test.js',
    triangular: 'test/distribution/triangular-test.js',
    tukey: 'test/distribution/tukey-test.js',
    uniform: 'test/distribution/uniform-test.js',
    weibull: 'test/distribution/weibull-test.js',
  })
);

const DIST_PROTO_TABLE_DRIVEN = Object.freeze(
  Object.assign(Object.create(null), {
    cauchy: Object.freeze(['median', 'mode']),
    chisquare: Object.freeze(['mean', 'median', 'mode', 'variance']),
    exponential: Object.freeze(['mean', 'median', 'mode', 'variance']),
    gamma: Object.freeze(['mean', 'variance']),
    invgamma: Object.freeze(['mode']),
    laplace: Object.freeze(['mean', 'median', 'mode', 'variance']),
    lognormal: Object.freeze(['mean', 'median', 'mode', 'variance']),
    normal: Object.freeze(['mean', 'median', 'mode', 'variance']),
    studentt: Object.freeze(['median', 'mode']),
    weibull: Object.freeze(['mean', 'median', 'mode', 'variance']),
  })
);

const CALLABLE_STATIC_KEYS = Object.freeze(
  EXPECTED_STATIC_KEYS.filter((key) => !Object.hasOwn(EXPECTED_STATIC_TYPE_OVERRIDES, key))
);
const CALLABLE_PROTOTYPE_KEYS = Object.freeze(
  EXPECTED_PROTOTYPE_KEYS_V2.filter((key) => !Object.hasOwn(EXPECTED_PROTOTYPE_TYPE_OVERRIDES, key))
);
const DISTRIBUTION_NAME_SET = new Set(EXPECTED_DISTRIBUTION_NAMES);

function compareLex(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findBalancedClose(code, openIdx, openCh, closeCh) {
  if (openIdx < 0 || code[openIdx] !== openCh) {
    return -1;
  }
  let depth = 0;
  for (let i = openIdx; i < code.length; i += 1) {
    if (code[i] === openCh) {
      depth += 1;
    } else if (code[i] === closeCh) {
      depth -= 1;
      if (depth === 0) {
        return i;
      }
    }
  }
  return -1;
}

function classifyRhsKind(code, rhsStart) {
  const slice = code.slice(rhsStart);
  const directDist = DIST_DIRECT_RHS_RE.exec(slice);
  if (directDist && DISTRIBUTION_NAME_SET.has(directDist[1])) {
    const closeIdx = findBalancedClose(code, rhsStart + directDist[0].length - 1, '(', ')');
    if (closeIdx !== -1 && !/^\s*\./.test(code.slice(closeIdx + 1))) {
      return `dist:${directDist[1]}`;
    }
  }
  const jstatCall = JSTAT_RHS_RE.exec(slice);
  if (jstatCall) {
    const close1 = findBalancedClose(code, rhsStart + jstatCall[0].length - 1, '(', ')');
    if (close1 !== -1) {
      const after1 = code.slice(close1 + 1);
      if (!/^\s*\./.test(after1)) {
        return 'jstat';
      }
      const chainDist = /^\s*\.([A-Za-z_$][\w$]*)\s*\(/.exec(after1);
      if (chainDist && DISTRIBUTION_NAME_SET.has(chainDist[1])) {
        const close2 = findBalancedClose(code, close1 + 1 + chainDist[0].length - 1, '(', ')');
        if (close2 !== -1 && !/^\s*\./.test(code.slice(close2 + 1))) {
          return `dist:${chainDist[1]}`;
        }
      }
    }
  }
  return 'other';
}

function addBlockBinding(block, name, index, kind) {
  let list = block.bindings.get(name);
  if (!list) {
    list = [];
    block.bindings.set(name, list);
  }
  list.push({ index, kind });
}

function findInnermostBlock(root, pos) {
  let node = root;
  while (true) {
    let next = null;
    for (const child of node.children) {
      if (pos >= child.start && pos <= child.end) {
        next = child;
        break;
      }
    }
    if (!next) {
      return node;
    }
    node = next;
  }
}

function buildScopeIndex(code) {
  const root = { start: 0, end: code.length, parent: null, children: [], bindings: new Map() };
  const blockByStart = new Map();
  let cur = root;

  for (let i = 0; i < code.length; i += 1) {
    if (code[i] === '{') {
      const node = { start: i, end: code.length, parent: cur, children: [], bindings: new Map() };
      cur.children.push(node);
      blockByStart.set(i, node);
      cur = node;
    } else if (code[i] === '}' && cur.parent) {
      cur.end = i;
      cur = cur.parent;
    }
  }

  for (const m of code.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=(?!=)\s*/g)) {
    addBlockBinding(findInnermostBlock(root, m.index), m[1], m.index, classifyRhsKind(code, m.index + m[0].length));
  }
  for (const m of code.matchAll(/(?:^|[;{}])\s*([A-Za-z_$][\w$]*)\s*=(?!=)\s*/g)) {
    const idPos = m.index + m[0].indexOf(m[1]);
    addBlockBinding(findInnermostBlock(root, idPos), m[1], idPos, classifyRhsKind(code, m.index + m[0].length));
  }
  for (const m of code.matchAll(/\bfor\s*\(\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s+(?:of|in)\b[^)]*\)\s*\{/g)) {
    const braceIdx = m.index + m[0].length - 1;
    const block = blockByStart.get(braceIdx);
    if (block) {
      addBlockBinding(block, m[1], braceIdx, 'other');
    }
  }
  for (const m of code.matchAll(
    /(?:\bfunction(?:\s+[A-Za-z_$][\w$]*)?\s*\(([^()]*)\)|\(([^()]*)\)\s*=>|\b([A-Za-z_$][\w$]*)\s*=>)\s*\{/g
  )) {
    const braceIdx = m.index + m[0].length - 1;
    const block = blockByStart.get(braceIdx);
    const params = m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3] || '';
    if (block && params.trim()) {
      for (const part of params.split(',')) {
        const paramName = part.trim().replace(/^\.\.\./, '').split(/\s*=/)[0].trim();
        if (/^[A-Za-z_$][\w$]*$/.test(paramName)) {
          addBlockBinding(block, paramName, braceIdx, 'other');
        }
      }
    }
  }

  return function resolveBinding(name, pos) {
    let block = findInnermostBlock(root, pos);
    while (block) {
      const list = block.bindings.get(name);
      if (list) {
        let best = null;
        for (const binding of list) {
          if (binding.index < pos && (!best || binding.index > best.index)) {
            best = binding;
          }
        }
        if (best) {
          return best;
        }
      }
      block = block.parent;
    }
    return null;
  };
}

function createFileEntry(relPath, raw) {
  const noComments = raw.replace(STRIP_TOKEN_RE, (match) =>
    match[0] === '/' ? match.replace(/[^\n]/g, ' ') : match
  );
  const code = noComments.replace(STRIP_TOKEN_RE, (match) => match.replace(/[^\n]/g, ' '));
  return { path: relPath, raw, noComments, code, resolveBinding: buildScopeIndex(code) };
}

function loadBehavioralSuiteFiles(testDir = TEST_DIR, rootDir = ROOT_DIR) {
  const relPaths = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.js')) {
        const relPath = path.relative(rootDir, fullPath).split(path.sep).join('/');
        if (!EXCLUDED_FILES.has(relPath) && (relPath.endsWith('-test.js') || EXPECTATIONS_FILE_RE.test(relPath))) {
          relPaths.push(relPath);
        }
      }
    }
  }
  walk(testDir);
  relPaths.sort(compareLex);

  const filesMap = new Map();
  for (const relPath of relPaths) {
    filesMap.set(relPath, createFileEntry(relPath, fs.readFileSync(path.join(rootDir, relPath), 'utf8')));
  }
  return filesMap;
}

function findDistChainClose(code, openIdx, distRe) {
  const close1 = findBalancedClose(code, openIdx, '(', ')');
  if (close1 === -1) {
    return -1;
  }
  const distMatch = distRe.exec(code.slice(close1 + 1));
  return distMatch ? findBalancedClose(code, close1 + 1 + distMatch[0].length - 1, '(', ')') : -1;
}

function hasDirectJStatChainCall(code, method) {
  const suffixRe = new RegExp(`^\\s*\\.${escapeRegExp(method)}\\s*\\(`);
  for (const match of code.matchAll(JSTAT_CALL_OPEN_RE)) {
    const closeIdx = findBalancedClose(code, match.index + match[0].length - 1, '(', ')');
    if (closeIdx !== -1 && suffixRe.test(code.slice(closeIdx + 1))) {
      return true;
    }
  }
  return false;
}

function hasDirectDistChainCall(code, dist, method) {
  const escapedDist = escapeRegExp(dist);
  const methodSuffixRe = new RegExp(`^\\s*\\.${escapeRegExp(method)}\\s*\\(`);
  const directDistRe = new RegExp(`(?<!\\.)\\b${JSTAT_ROOT_RE}\\.${escapedDist}\\s*\\(`, 'g');
  const chainDistRe = new RegExp(`^\\s*\\.${escapedDist}\\s*\\(`);

  for (const match of code.matchAll(directDistRe)) {
    const closeIdx = findBalancedClose(code, match.index + match[0].length - 1, '(', ')');
    if (closeIdx !== -1 && methodSuffixRe.test(code.slice(closeIdx + 1))) {
      return true;
    }
  }
  for (const match of code.matchAll(JSTAT_CALL_OPEN_RE)) {
    const close2 = findDistChainClose(code, match.index + match[0].length - 1, chainDistRe);
    if (close2 !== -1 && methodSuffixRe.test(code.slice(close2 + 1))) {
      return true;
    }
  }
  return false;
}

function hasScopedMemberCall(file, expectedKind, method) {
  const re = new RegExp(`(?<!\\.)\\b([A-Za-z_$][\\w$]*)\\.${escapeRegExp(method)}\\s*\\(`, 'g');
  for (const match of file.code.matchAll(re)) {
    const binding = file.resolveBinding(match[1], match.index);
    if (binding && binding.kind === expectedKind) {
      return true;
    }
  }
  return false;
}

function hasScopedIndexedCallInLoop(file, openBraceIdx, loopVar, expectedKind) {
  const closeIdx = findBalancedClose(file.code, openBraceIdx, '{', '}');
  if (closeIdx === -1) {
    return false;
  }
  const loopBody = file.code.slice(openBraceIdx, closeIdx + 1);
  const re = new RegExp(`(?<!\\.)\\b([A-Za-z_$][\\w$]*)\\s*\\[\\s*${escapeRegExp(loopVar)}\\s*\\]\\s*\\(`, 'g');
  for (const match of loopBody.matchAll(re)) {
    const binding = file.resolveBinding(match[1], openBraceIdx + match.index);
    if (binding && binding.kind === expectedKind) {
      return true;
    }
  }
  return false;
}

function hasDestructuredJStatCallInTestBlock(code) {
  const destructureRe = /\b(?:const|let|var)\s*\{\s*jStat\s*\}\s*=\s*require\s*\(/g;
  const invokeRe = /(?<!\.)\bjStat\s*\(/;

  for (const match of code.matchAll(TEST_BLOCK_START_RE)) {
    const openIdx = match.index + match[0].length - 1;
    const closeIdx = findBalancedClose(code, openIdx, '{', '}');
    if (closeIdx === -1) {
      continue;
    }
    const blockBody = code.slice(openIdx, closeIdx + 1);
    for (const dMatch of blockBody.matchAll(destructureRe)) {
      if (invokeRe.test(blockBody.slice(dMatch.index + dMatch[0].length))) {
        return true;
      }
    }
  }
  return false;
}

function verifyProtoTableDriven(file, methodName) {
  if (!file) {
    return false;
  }
  const literalRe = new RegExp(`(['"])${escapeRegExp(methodName)}\\1`);
  const declRe = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*\[([^\]]*)\]/g;

  for (const decl of file.noComments.matchAll(declRe)) {
    if (!literalRe.test(decl[2])) {
      continue;
    }
    const loopRe = new RegExp(
      `\\bfor\\s*\\(\\s*(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)\\s+of\\s+${escapeRegExp(decl[1])}\\s*\\)\\s*\\{`,
      'g'
    );
    for (const loopMatch of file.code.matchAll(loopRe)) {
      const declBinding = file.resolveBinding(decl[1], loopMatch.index);
      if (
        declBinding &&
        declBinding.index === decl.index &&
        hasScopedIndexedCallInLoop(file, loopMatch.index + loopMatch[0].length - 1, loopMatch[1], 'jstat')
      ) {
        return true;
      }
    }
  }
  return false;
}

function verifyDistProtoTableDriven(file, dist, methodName) {
  if (!file) {
    return false;
  }
  const literalRe = new RegExp(`(['"])${escapeRegExp(methodName)}\\1`);
  const loopRe = /\bfor\s*\(\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s+of\s*\[([^\]]*)\]\s*\)\s*\{/g;

  for (const loopMatch of file.noComments.matchAll(loopRe)) {
    if (!literalRe.test(loopMatch[2])) {
      continue;
    }
    const openIdx = loopMatch.index + loopMatch[0].length - 1;
    if (hasScopedIndexedCallInLoop(file, openIdx, loopMatch[1], `dist:${dist}`)) {
      return true;
    }
  }
  return false;
}

function findCoveringFile(filesMap, predicate) {
  for (const [relPath, file] of filesMap) {
    if (predicate(file)) {
      return relPath;
    }
  }
  return null;
}

function auditStaticFunctions(filesMap, aliasMap = STATIC_ALIAS_COVERING_FILES) {
  const covered = new Map();
  const uncovered = [];
  const invalidAliases = [];
  const callableSet = new Set(CALLABLE_STATIC_KEYS);

  for (const key of Object.keys(aliasMap)) {
    if (!callableSet.has(key) || !filesMap.has(aliasMap[key])) {
      invalidAliases.push(`${key} -> ${aliasMap[key]}`);
    }
  }

  for (const name of CALLABLE_STATIC_KEYS) {
    const directRe = new RegExp(`\\b${JSTAT_ROOT_RE}\\.${escapeRegExp(name)}\\s*\\(`);
    let coveringFile = findCoveringFile(filesMap, (file) => directRe.test(file.code));

    if (!coveringFile && Object.hasOwn(aliasMap, name)) {
      const aliasPath = aliasMap[name];
      const aliasFile = filesMap.get(aliasPath);
      if (name === 'jStat' && aliasFile && hasDestructuredJStatCallInTestBlock(aliasFile.code)) {
        coveringFile = aliasPath;
      } else {
        invalidAliases.push(`${name} -> ${aliasPath}`);
      }
    }

    if (coveringFile) {
      covered.set(name, coveringFile);
    } else {
      uncovered.push(name);
    }
  }

  return { covered, uncovered, invalidAliases: Array.from(new Set(invalidAliases)).sort(compareLex) };
}

function auditSubNamespaces(filesMap, utilsAliasMap = UTILS_ALIAS_COVERING_FILES) {
  const covered = new Map();
  const uncovered = [];
  const invalidAliases = [];
  const utilsSet = new Set(EXPECTED_UTILS_KEYS);

  for (const key of Object.keys(utilsAliasMap)) {
    if (!utilsSet.has(key) || !filesMap.has(utilsAliasMap[key])) {
      invalidAliases.push(`utils.${key} -> ${utilsAliasMap[key]}`);
    }
  }

  for (const name of EXPECTED_UTILS_KEYS) {
    const directRe = new RegExp(`\\b${JSTAT_ROOT_RE}\\.utils\\.${escapeRegExp(name)}\\s*\\(`);
    let coveringFile = findCoveringFile(filesMap, (file) => directRe.test(file.code));

    if (!coveringFile && Object.hasOwn(utilsAliasMap, name)) {
      const aliasPath = utilsAliasMap[name];
      const aliasFile = filesMap.get(aliasPath);
      const destructureRe = /\b(?:const|let|var)\s*\{\s*utils\s*\}\s*=\s*(?:jStat|api)\b/;
      const callRe = new RegExp(`(?<!\\.)\\butils\\.${escapeRegExp(name)}\\s*\\(`);
      if (aliasFile && destructureRe.test(aliasFile.code) && callRe.test(aliasFile.code)) {
        coveringFile = aliasPath;
      } else {
        invalidAliases.push(`utils.${name} -> ${aliasPath}`);
      }
    }

    if (coveringFile) {
      covered.set(`utils.${name}`, coveringFile);
    } else {
      uncovered.push(`utils.${name}`);
    }
  }

  for (const name of EXPECTED_MODELS_KEYS) {
    const directRe = new RegExp(`\\b(?:jStat|api)\\.models\\.${escapeRegExp(name)}\\s*\\(`);
    const coveringFile = findCoveringFile(filesMap, (file) => directRe.test(file.code));
    if (coveringFile) {
      covered.set(`models.${name}`, coveringFile);
    } else {
      uncovered.push(`models.${name}`);
    }
  }

  return { covered, uncovered, invalidAliases: Array.from(new Set(invalidAliases)).sort(compareLex) };
}

function auditPrototypeMethods(filesMap, tableMap = PROTO_TABLE_DRIVEN_COVERING_FILES) {
  const covered = new Map();
  const uncovered = [];
  const invalidAliases = [];
  const callableSet = new Set(CALLABLE_PROTOTYPE_KEYS);

  for (const key of Object.keys(tableMap)) {
    if (!callableSet.has(key) || !filesMap.has(tableMap[key])) {
      invalidAliases.push(`${key} -> ${tableMap[key]}`);
    }
  }

  const nonDistFiles = [];
  for (const [relPath, file] of filesMap) {
    if (!relPath.startsWith('test/distribution/') && relPath !== 'test/v2-fixes/expectations/distributions.js') {
      nonDistFiles.push({ relPath, file });
    }
  }

  for (const name of CALLABLE_PROTOTYPE_KEYS) {
    let coveringFile = null;
    if (DISTRIBUTION_NAME_SET.has(name)) {
      const distPath = DISTRIBUTION_TEST_FILES[name];
      const distFile = filesMap.get(distPath);
      if (distFile && hasDirectJStatChainCall(distFile.code, name)) {
        coveringFile = distPath;
      }
    } else if (Object.hasOwn(tableMap, name)) {
      const tablePath = tableMap[name];
      if (verifyProtoTableDriven(filesMap.get(tablePath), name)) {
        coveringFile = tablePath;
      } else {
        invalidAliases.push(`${name} -> ${tablePath}`);
      }
    } else {
      const protoDirectRe = new RegExp(`\\b(?:jStat|api)\\.(?:fn|prototype)\\.${escapeRegExp(name)}\\s*\\(`);
      for (const { relPath, file } of nonDistFiles) {
        if (
          protoDirectRe.test(file.code) ||
          hasDirectJStatChainCall(file.code, name) ||
          hasScopedMemberCall(file, 'jstat', name)
        ) {
          coveringFile = relPath;
          break;
        }
      }
    }

    if (coveringFile) {
      covered.set(name, coveringFile);
    } else {
      uncovered.push(name);
    }
  }

  return { covered, uncovered, invalidAliases: Array.from(new Set(invalidAliases)).sort(compareLex) };
}

function auditDistributionStaticMethods(filesMap) {
  const covered = new Map();
  const uncovered = [];

  for (const dist of EXPECTED_DISTRIBUTION_NAMES) {
    const escapedDist = escapeRegExp(dist);
    for (const method of EXPECTED_DISTRIBUTION_STATIC_METHODS[dist]) {
      const key = `${dist}.${method}`;
      const re = new RegExp(`\\b${JSTAT_ROOT_RE}\\.${escapedDist}\\.${escapeRegExp(method)}\\s*\\(`);
      const coveringFile = findCoveringFile(filesMap, (file) => re.test(file.code));
      if (coveringFile) {
        covered.set(key, coveringFile);
      } else {
        uncovered.push(key);
      }
    }
  }

  return { covered, uncovered, invalidAliases: [] };
}

function auditDistributionProtoMethods(filesMap, tableMap = DIST_PROTO_TABLE_DRIVEN) {
  const covered = new Map();
  const uncovered = [];
  const invalidAliases = [];
  const protoMethodSet = new Set(EXPECTED_DISTRIBUTION_PROTO_METHODS);

  for (const dist of Object.keys(tableMap)) {
    const distPath = DISTRIBUTION_TEST_FILES[dist];
    if (!DISTRIBUTION_NAME_SET.has(dist) || !filesMap.has(distPath)) {
      invalidAliases.push(`${dist} -> ${distPath}`);
      continue;
    }
    for (const method of tableMap[dist]) {
      if (!protoMethodSet.has(method)) {
        invalidAliases.push(`${dist}.prototype.${method} -> ${distPath}`);
      }
    }
  }

  for (const dist of EXPECTED_DISTRIBUTION_NAMES) {
    const distPath = DISTRIBUTION_TEST_FILES[dist];
    const distFile = filesMap.get(distPath);
    const tableMethods = new Set(Object.hasOwn(tableMap, dist) ? tableMap[dist] : []);

    for (const method of EXPECTED_DISTRIBUTION_PROTO_METHODS) {
      const key = `${dist}.prototype.${method}`;
      let coveringFile = findCoveringFile(filesMap, (file) => hasDirectDistChainCall(file.code, dist, method));

      if (!coveringFile && distFile && hasScopedMemberCall(distFile, `dist:${dist}`, method)) {
        coveringFile = distPath;
      }
      if (!coveringFile && tableMethods.has(method)) {
        if (verifyDistProtoTableDriven(distFile, dist, method)) {
          coveringFile = distPath;
        } else {
          invalidAliases.push(`${key} -> ${distPath}`);
        }
      }

      if (coveringFile) {
        covered.set(key, coveringFile);
      } else {
        uncovered.push(key);
      }
    }
  }

  return { covered, uncovered, invalidAliases: Array.from(new Set(invalidAliases)).sort(compareLex) };
}

function cloneWithReplacedFile(filesMap, relPath, raw) {
  const next = new Map(filesMap);
  next.set(relPath, createFileEntry(relPath, raw));
  return next;
}

const SUITE_FILES = loadBehavioralSuiteFiles();

describe('public API coverage audit', () => {
  test('excluded surface-data, tooling, and helper self-test files are omitted from scanned sources', () => {
    for (const excluded of EXCLUDED_FILES) {
      assert.equal(SUITE_FILES.has(excluded), false, `expected excluded file ${excluded} to be omitted`);
    }
    assert.equal(SUITE_FILES.has('test/compat/api-gaps-test.js'), true);
    assert.deepEqual(Object.keys(DISTRIBUTION_TEST_FILES).sort(compareLex), EXPECTED_DISTRIBUTION_NAMES);
  });

  test('all 185 callable static functions are covered in the behavioral suite', () => {
    assert.equal(CALLABLE_STATIC_KEYS.length, 185);
    const result = auditStaticFunctions(SUITE_FILES);
    assert.deepEqual(result.invalidAliases, [], `Invalid static aliases: ${result.invalidAliases.join(', ')}`);
    assert.deepEqual(result.uncovered, [], `Uncovered static functions: ${result.uncovered.join(', ')}`);
    assert.equal(result.covered.size, 185);
  });

  test('all 5 utils functions and 1 models function are covered in the behavioral suite', () => {
    const result = auditSubNamespaces(SUITE_FILES);
    assert.deepEqual(result.invalidAliases, [], `Invalid sub-namespace aliases: ${result.invalidAliases.join(', ')}`);
    assert.deepEqual(result.uncovered, [], `Uncovered sub-namespace functions: ${result.uncovered.join(', ')}`);
    assert.equal(result.covered.size, 6);
  });

  test('all 105 callable V2 prototype methods are covered with strict receiver binding', () => {
    assert.equal(CALLABLE_PROTOTYPE_KEYS.length, 105);
    const result = auditPrototypeMethods(SUITE_FILES);
    assert.deepEqual(result.invalidAliases, [], `Invalid prototype table aliases: ${result.invalidAliases.join(', ')}`);
    assert.deepEqual(result.uncovered, [], `Uncovered prototype methods: ${result.uncovered.join(', ')}`);
    assert.equal(result.covered.size, 105);
  });

  test('all 211 distribution static methods are covered in the behavioral suite', () => {
    const result = auditDistributionStaticMethods(SUITE_FILES);
    assert.deepEqual(result.uncovered, [], `Uncovered distribution statics: ${result.uncovered.join(', ')}`);
    assert.equal(result.covered.size, 211);
  });

  test('all 250 distribution prototype methods (25 x 10) are covered in the behavioral suite', () => {
    const result = auditDistributionProtoMethods(SUITE_FILES);
    assert.deepEqual(
      result.invalidAliases,
      [],
      `Invalid distribution prototype table entries: ${result.invalidAliases.join(', ')}`
    );
    assert.deepEqual(result.uncovered, [], `Uncovered distribution prototype methods: ${result.uncovered.join(', ')}`);
    assert.equal(result.covered.size, 250);
  });
});

describe('API coverage guard negative contracts', () => {
  test('flags missing static calls, comments/strings masquerading as calls, and unscoped jStat alias', () => {
    const withoutRandomFn = cloneWithReplacedFile(
      SUITE_FILES,
      'test/compat/api-gaps-test.js',
      SUITE_FILES.get('test/compat/api-gaps-test.js').raw.replace(/jStat\._random_fn\s*\(/g, 'noop(')
    );
    assert.deepEqual(auditStaticFunctions(withoutRandomFn).uncovered, ['_random_fn']);

    const onlyCommentAndString = new Map([
      [
        'test/fake-test.js',
        createFileEntry('test/fake-test.js', "describe('jStat.mean(x)', () => { // jStat.mean([1, 2]);\n});\n"),
      ],
    ]);
    assert.ok(auditStaticFunctions(onlyCommentAndString).uncovered.includes('mean'));

    const splitBlocks = new Map([
      [
        'test/umd/commonjs-test.js',
        createFileEntry(
          'test/umd/commonjs-test.js',
          [
            "test('other block calls jStat', () => {",
            '  const jStat = require(bundlePath);',
            '  jStat([1, 2, 3]).sum();',
            '});',
            "test('destructures without calling afterward', () => {",
            '  jStat([1, 2, 3]).sum();',
            '  const { jStat } = require(bundlePath);',
            '  jStat.mean([2, 4, 6]);',
            '});',
          ].join('\n')
        ),
      ],
    ]);
    const splitResult = auditStaticFunctions(splitBlocks);
    assert.ok(splitResult.uncovered.includes('jStat'));
    assert.ok(splitResult.invalidAliases.includes('jStat -> test/umd/commonjs-test.js'));
  });

  test('flags missing utils alias calls, nonexistent alias files, and unrelated models.ols calls', () => {
    const withoutCalcRdx = new Map([
      [
        'test/core/utils-test.js',
        createFileEntry(
          'test/core/utils-test.js',
          'const { utils } = jStat;\nutils.isArray([]);\nconst ols = () => {};\nols(1, 2);\nother.ols(1, 2);\n'
        ),
      ],
    ]);
    const missingCall = auditSubNamespaces(withoutCalcRdx);
    assert.ok(missingCall.uncovered.includes('utils.calcRdx'));
    assert.ok(missingCall.uncovered.includes('models.ols'));
    assert.ok(missingCall.invalidAliases.includes('utils.calcRdx -> test/core/utils-test.js'));

    const badAliasPath = auditSubNamespaces(withoutCalcRdx, {
      ...UTILS_ALIAS_COVERING_FILES,
      calcRdx: 'test/core/nonexistent-test.js',
    });
    assert.ok(badAliasPath.uncovered.includes('utils.calcRdx'));
    assert.ok(badAliasPath.invalidAliases.includes('utils.calcRdx -> test/core/nonexistent-test.js'));
  });

  test('flags missing distribution static calls when only instance or other-distribution statics exist', () => {
    const synthetic = new Map([
      [
        'test/distribution/normal-test.js',
        createFileEntry(
          'test/distribution/normal-test.js',
          [
            "const desc = 'jStat.normal.pdf(0, 0, 1)'; // jStat.normal.pdf(0, 0, 1)",
            'const d = jStat.normal(0, 1);',
            'd.pdf(0);',
            'jStat.normal(0, 1).pdf(0);',
            'jStat.beta.pdf(0.5, 2, 2);',
          ].join('\n')
        ),
      ],
    ]);
    const result = auditDistributionStaticMethods(synthetic);
    assert.ok(result.uncovered.includes('normal.pdf'));
    assert.equal(result.covered.get('beta.pdf'), 'test/distribution/normal-test.js');
  });

  test('isolates jStat prototype receiver bindings per lexical block and rejects decoy calls and comments', () => {
    const synthetic = new Map([
      [
        'test/core/scoped-receivers-test.js',
        createFileEntry(
          'test/core/scoped-receivers-test.js',
          [
            "describe('lexical isolation', () => {",
            "  test('binds arr to jStat', () => {",
            '    const arr = jStat([1]);',
            '    arr.sum();',
            '  });',
            "  test('reuses arr as plain array in sibling test', () => {",
            '    const arr = [];',
            '    arr.push(1);',
            '  });',
            "  test('shadows outer jStat binding and runs same-line decoys', () => {",
            '    const x = jStat([1, 2]);',
            '    { const x = []; x.splice(0, 1); }',
            '    const plain = jStat([1, 2]).toArray();',
            '    plain.sort();',
            '    assert.equal(jStat([1, 2]).sum(), plain.push(4));',
            '    api.pareto.mean(2, 3);',
            '  });',
            '});',
          ].join('\n')
        ),
      ],
      [
        'test/v2-fixes/expectations/distributions.js',
        createFileEntry('test/v2-fixes/expectations/distributions.js', 'api.pareto.mean(2, 3);\n'),
      ],
      [
        'test/special/prototype-test.js',
        createFileEntry(
          'test/special/prototype-test.js',
          [
            'const mappingMethods = [',
            "  // 'gammaln',",
            "  'gammafn',",
            "  /* 'factorial', */",
            "  'factorialln',",
            '];',
            'for (const method of mappingMethods) {',
            '  const receiver = jStat([1, 2, 3]);',
            '  receiver[method]();',
            '}',
          ].join('\n')
        ),
      ],
    ]);

    const result = auditPrototypeMethods(synthetic);
    assert.equal(result.covered.get('sum'), 'test/core/scoped-receivers-test.js');
    assert.ok(result.uncovered.includes('push'));
    assert.ok(result.uncovered.includes('splice'));
    assert.ok(result.uncovered.includes('sort'));
    assert.ok(result.uncovered.includes('mean'));
    assert.ok(result.uncovered.includes('gammaln'));
    assert.ok(result.uncovered.includes('factorial'));
    assert.equal(result.covered.get('gammafn'), 'test/special/prototype-test.js');
    assert.equal(result.covered.get('factorialln'), 'test/special/prototype-test.js');

    const staticOnlyLoop = cloneWithReplacedFile(
      synthetic,
      'test/special/prototype-test.js',
      [
        "const mappingMethods = ['gammaln', 'gammafn', 'factorial', 'factorialln'];",
        'for (const method of mappingMethods) {',
        '  const receiver = jStat([1, 2, 3]);',
        '  jStat[method](2);',
        '}',
      ].join('\n')
    );
    const loopResult = auditPrototypeMethods(staticOnlyLoop);
    for (const method of ['factorial', 'factorialln', 'gammafn', 'gammaln']) {
      assert.ok(loopResult.uncovered.includes(method), `expected ${method} to be uncovered`);
    }
  });

  test('isolates distribution prototype receivers per block, strips table comments, and rejects static loops', () => {
    const withoutNegbinInv = cloneWithReplacedFile(
      SUITE_FILES,
      'test/compat/api-gaps-test.js',
      SUITE_FILES.get('test/compat/api-gaps-test.js').raw.replace('jStat.negbin(5, 0.25).inv(0.5)', 'null')
    );
    assert.deepEqual(auditDistributionProtoMethods(withoutNegbinInv).uncovered, ['negbin.prototype.inv']);

    const withoutTukeyLogpdf = cloneWithReplacedFile(
      SUITE_FILES,
      'test/compat/api-gaps-test.js',
      SUITE_FILES.get('test/compat/api-gaps-test.js').raw.replace('jStat.tukey(3, 10).logpdf(2)', 'null')
    );
    assert.deepEqual(auditDistributionProtoMethods(withoutTukeyLogpdf).uncovered, ['tukey.prototype.logpdf']);

    const commentedAndScopedNormal = cloneWithReplacedFile(
      SUITE_FILES,
      'test/distribution/normal-test.js',
      [
        "describe('normal scoped negative cases', () => {",
        "  test('binds d to jStat.normal and comments out mean/median in table', () => {",
        '    const d = jStat.normal(0, 1);',
        '    d.pdf(0);',
        '    for (const method of [',
        "      // 'mean',",
        "      /* 'median', */",
        "      'mode',",
        "      'variance',",
        '    ]) {',
        '      d[method]();',
        '    }',
        '  });',
        "  test('reuses d as plain object in sibling test', () => {",
        '    const d = { inv() {}, mean() {} };',
        '    d.inv(0.5);',
        "    for (const method of ['mean']) {",
        '      d[method]();',
        '    }',
        '  });',
        '});',
      ].join('\n')
    );
    const scopedResult = auditDistributionProtoMethods(commentedAndScopedNormal);
    assert.equal(scopedResult.covered.get('normal.prototype.pdf'), 'test/distribution/normal-test.js');
    assert.equal(scopedResult.covered.get('normal.prototype.mode'), 'test/distribution/normal-test.js');
    assert.equal(scopedResult.covered.get('normal.prototype.variance'), 'test/distribution/normal-test.js');
    assert.ok(scopedResult.uncovered.includes('normal.prototype.mean'));
    assert.ok(scopedResult.uncovered.includes('normal.prototype.median'));
    assert.ok(scopedResult.uncovered.includes('normal.prototype.inv'));

    const staticOnlyNormal = cloneWithReplacedFile(
      SUITE_FILES,
      'test/distribution/normal-test.js',
      [
        'const d1 = jStat.normal(0, 1);',
        'const d2 = new jStat.normal(0, 1);',
        "for (const method of ['mean', 'median', 'mode', 'variance']) {",
        '  jStat.normal[method](0, 1);',
        '}',
      ].join('\n')
    );
    const loopResult = auditDistributionProtoMethods(staticOnlyNormal);
    for (const method of ['mean', 'median', 'mode', 'variance']) {
      assert.ok(
        loopResult.uncovered.includes(`normal.prototype.${method}`),
        `expected normal.prototype.${method} to be uncovered`
      );
    }
  });
});
