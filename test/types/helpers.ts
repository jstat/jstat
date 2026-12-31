/** Compile-time structural equality check (`true` iff `A` and `B` are identical types). */
export type Exact<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

/** Asserts a compile-time `Exact<...>` condition evaluates to `true` and marks values used. */
export function expectType<T extends true>(ok: T, ...values: readonly unknown[]): void {
  void ok;
  void values;
}

/** Asserts that `value` is assignable to target type `T` at compile time. */
export function expectAssignable<T>(value: T): void {
  void value;
}
