# Conventions

Shared vocabulary of the adapters. The rule at the top of each `adapters/aNNN/impl.py` is written with these phrases; the engine
(`ledgerhub/engine.py`) takes the parameter names given here.

## Parameters

- `scale`: number of fractional digits of the output amount (0 to 4).
- `mode`: how surplus digits are removed. Names and the phrases that mean them:
  - `half_up`: a value exactly halfway between two candidates goes to the one farther from zero / ties are resolved away from zero
  - `half_even`: a value exactly halfway between two candidates goes to the even one / ties are resolved to the even neighbouring digit
  - `truncate`: surplus digits are simply cut off, moving toward zero / excess digits are discarded without rounding
  - `away`: any surplus digit, however small, pushes the magnitude up to the next step / the magnitude is always rounded up when anything is discarded
  - `floor`: values are rounded toward negative infinity / the result is never above the exact value
  - `ceiling`: values are rounded toward positive infinity / the result is never below the exact value
- `prefix`: text put in front of the record id (empty string for none).
- `refunds`: `negate`, `keep` or `reject`. Refund records arrive with a positive amount.
- `zero`: `keep` or `drop`, applied to the amount after rounding.

## Inheritance

A rule that says it "works like `aNNN`" starts from every parameter of that adapter (resolved, including
whatever that adapter itself inherits) and replaces only the ones it lists.

## Legacy

A rule that points to `MODE_IN_USE` for the rounding means that constant of the same file, not the
behaviour of the code around it. Sections marked "Retired" are history and never apply.
