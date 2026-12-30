import { gammafn, gammaln } from './gamma.ts';

/**
 * Evaluates the natural logarithm of the factorial `ln(n!)`. Returns `NaN` for `n < 0`.
 */
export function factorialln(n: number): number {
  return n < 0 ? NaN : gammaln(n + 1);
}

/**
 * Evaluates the factorial `n! = Gamma(n + 1)`. Returns `NaN` for `n < 0`.
 */
export function factorial(n: number): number {
  return n < 0 ? NaN : gammafn(n + 1);
}

/**
 * Evaluates the natural logarithm of the binomial coefficient `ln(C(n, m))`.
 */
export function combinationln(n: number, m: number): number {
  return factorialln(n) - factorialln(m) - factorialln(n - m);
}

/**
 * Evaluates the binomial coefficient `C(n, m)`. Uses the logarithmic branch when `n > 170 || m > 170`.
 */
export function combination(n: number, m: number): number {
  return n > 170 || m > 170
    ? Math.exp(combinationln(n, m))
    : factorial(n) / factorial(m) / factorial(n - m);
}

/**
 * Evaluates the permutation count `P(n, m) = n! / (n - m)!`.
 * Avoids numerator overflow when `n > 170` via direct product (finite integer counts) or log-domain.
 */
export function permutation(n: number, m: number): number {
  if (n < 0 || n - m < 0) {
    return NaN;
  }
  if (n > 170) {
    if (m === 0) {
      return 1;
    }
    if (Number.isInteger(n) && Number.isInteger(m) && m > 0) {
      let prod = 1;
      for (let k = 0; k < m; k += 1) {
        prod *= n - k;
        if (!Number.isFinite(prod)) {
          return prod;
        }
      }
      return prod;
    }
    return Math.exp(factorialln(n) - factorialln(n - m));
  }
  return factorial(n) / factorial(n - m);
}
