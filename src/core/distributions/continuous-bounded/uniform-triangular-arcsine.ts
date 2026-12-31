import type { Rng } from '../../types.ts';
import { invokeRng } from '../../internal/invoke.ts';

/** Pure-core static namespace interface for the continuous Uniform distribution. */
export interface UniformDistribution {
  readonly pdf: (x: number, a: number, b: number) => number;
  readonly cdf: (x: number, a: number, b: number) => number;
  readonly inv: (p: number, a: number, b: number) => number;
  readonly mean: (a: number, b: number) => number;
  readonly median: (a: number, b: number) => number;
  readonly mode: (a: number, b: number) => number;
  readonly sample: (a: number, b: number, rng: Rng) => number;
  readonly variance: (a: number, b: number) => number;
}

/** Pure-core static namespace interface for the Triangular distribution. */
export interface TriangularDistribution {
  readonly pdf: (x: number, a: number, b: number, c: number) => number;
  readonly cdf: (x: number, a: number, b: number, c: number) => number;
  readonly inv: (p: number, a: number, b: number, c: number) => number;
  readonly mean: (a: number, b: number, c: number) => number;
  readonly median: (a: number, b: number, c: number) => number;
  readonly mode: (a: number, b: number, c: number) => number;
  readonly sample: (a: number, b: number, c: number, rng: Rng) => number;
  readonly variance: (a: number, b: number, c: number) => number;
}

/** Pure-core static namespace interface for the Arcsine distribution. */
export interface ArcsineDistribution {
  readonly pdf: (x: number, a: number, b: number) => number;
  readonly cdf: (x: number, a: number, b: number) => number;
  readonly inv: (p: number, a: number, b: number) => number;
  readonly mean: (a: number, b: number) => number;
  readonly median: (a: number, b: number) => number;
  readonly mode: (a?: number, b?: number) => undefined;
  readonly sample: (a: number, b: number, rng: Rng) => number;
  readonly variance: (a: number, b: number) => number;
}

function uniformPdf(x: number, a: number, b: number): number {
  return x < a || x > b ? 0 : 1 / (b - a);
}

function uniformCdf(x: number, a: number, b: number): number {
  if (x < a) {
    return 0;
  }
  if (x < b) {
    return (x - a) / (b - a);
  }
  return 1;
}

function uniformInv(p: number, a: number, b: number): number {
  return a + p * (b - a);
}

function uniformMean(a: number, b: number): number {
  return 0.5 * (a + b);
}

function uniformMedian(a: number, b: number): number {
  return 0.5 * (a + b);
}

function uniformMode(a: number, b: number): number {
  return 0.5 * (a + b);
}

function uniformSample(a: number, b: number, rng: Rng): number {
  return a / 2 + b / 2 + (b / 2 - a / 2) * (2 * invokeRng(rng) - 1);
}

function uniformVariance(a: number, b: number): number {
  return Math.pow(b - a, 2) / 12;
}

/** Pure-core continuous Uniform distribution namespace. */
export const uniform: UniformDistribution = {
  pdf: uniformPdf,
  cdf: uniformCdf,
  inv: uniformInv,
  mean: uniformMean,
  median: uniformMedian,
  mode: uniformMode,
  sample: uniformSample,
  variance: uniformVariance,
};

function triangularPdf(x: number, a: number, b: number, c: number): number {
  if (b <= a || c < a || c > b) {
    return NaN;
  }
  if (x < a || x > b) {
    return 0;
  }
  if (x < c) {
    return (2 * (x - a)) / ((b - a) * (c - a));
  }
  if (x === c) {
    return 2 / (b - a);
  }
  return (2 * (b - x)) / ((b - a) * (b - c));
}

function triangularCdf(x: number, a: number, b: number, c: number): number {
  if (b <= a || c < a || c > b) {
    return NaN;
  }
  if (x <= a) {
    return 0;
  }
  if (x >= b) {
    return 1;
  }
  if (x <= c) {
    return Math.pow(x - a, 2) / ((b - a) * (c - a));
  }
  return 1 - Math.pow(b - x, 2) / ((b - a) * (b - c));
}

function triangularInv(p: number, a: number, b: number, c: number): number {
  if (b <= a || c < a || c > b) {
    return NaN;
  }
  const fc = (c - a) / (b - a);
  if (p <= fc) {
    return a + (b - a) * Math.sqrt(p * fc);
  }
  return a + (b - a) * (1 - Math.sqrt((1 - p) * (1 - fc)));
}

function triangularMean(a: number, b: number, c: number): number {
  return (a + b + c) / 3;
}

function triangularMedian(a: number, b: number, c: number): number {
  if (c <= (a + b) / 2) {
    return b - Math.sqrt((b - a) * (b - c)) / Math.SQRT2;
  }
  if (c > (a + b) / 2) {
    return a + Math.sqrt((b - a) * (c - a)) / Math.SQRT2;
  }
  return NaN;
}

function triangularMode(a: number, b: number, c: number): number {
  return c;
}

function triangularSample(a: number, b: number, c: number, rng: Rng): number {
  const u = invokeRng(rng);
  if (u < (c - a) / (b - a)) {
    return a + Math.sqrt(u * (b - a) * (c - a));
  }
  return b - Math.sqrt((1 - u) * (b - a) * (b - c));
}

function triangularVariance(a: number, b: number, c: number): number {
  const ab = a - b;
  const ac = a - c;
  const bc = b - c;
  return (ab * ab + ac * ac + bc * bc) / 36;
}

/** Pure-core Triangular distribution namespace. */
export const triangular: TriangularDistribution = {
  pdf: triangularPdf,
  cdf: triangularCdf,
  inv: triangularInv,
  mean: triangularMean,
  median: triangularMedian,
  mode: triangularMode,
  sample: triangularSample,
  variance: triangularVariance,
};

function arcsinePdf(x: number, a: number, b: number): number {
  if (b <= a) {
    return NaN;
  }
  if (x <= a || x >= b) {
    return 0;
  }
  return (2 / Math.PI) * Math.pow(Math.pow(b - a, 2) - Math.pow(2 * x - a - b, 2), -0.5);
}

function arcsineCdf(x: number, a: number, b: number): number {
  if (x < a) {
    return 0;
  }
  if (x < b) {
    return (2 / Math.PI) * Math.asin(Math.sqrt((x - a) / (b - a)));
  }
  return 1;
}

function arcsineInv(p: number, a: number, b: number): number {
  const s = Math.sin(0.5 * Math.PI * p);
  return a + s * s * (b - a);
}

function arcsineMean(a: number, b: number): number {
  if (b <= a) {
    return NaN;
  }
  return (a + b) / 2;
}

function arcsineMedian(a: number, b: number): number {
  if (b <= a) {
    return NaN;
  }
  return (a + b) / 2;
}

function arcsineMode(): undefined {
  return undefined;
}

function arcsineSample(a: number, b: number, rng: Rng): number {
  return (a + b) / 2 + ((b - a) / 2) * Math.sin(2 * Math.PI * uniformSample(0, 1, rng));
}

function arcsineVariance(a: number, b: number): number {
  if (b <= a) {
    return NaN;
  }
  return Math.pow(b - a, 2) / 8;
}

/** Pure-core Arcsine distribution namespace. */
export const arcsine: ArcsineDistribution = {
  pdf: arcsinePdf,
  cdf: arcsineCdf,
  inv: arcsineInv,
  mean: arcsineMean,
  median: arcsineMedian,
  mode: arcsineMode,
  sample: arcsineSample,
  variance: arcsineVariance,
};
