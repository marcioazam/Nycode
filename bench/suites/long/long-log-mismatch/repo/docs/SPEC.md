# Pricing rules

An order has lines (`qty`, `unit_minor`: the unit price in minor units of the region's currency) and a region.
`price_order(order, regions)` returns `net`, `tax` and `total`, all integers in minor units.

- **Rate**: `tax_bp` is the region's tax rate in basis points (1900 = 19%).
- **Included or not**: when prices include tax, `total` is the sum of the line totals and the tax is the part of it
  that is tax, `line_total * bp / (10000 + bp)`; `net` is `total - tax`. Otherwise `net` is the sum of the line
  totals, the tax is `line_total * bp / 10000` and `total` is `net + tax`.
- **Scope**: with scope `line` the tax is rounded per line and summed; with scope `order` it is computed on the
  sum of the lines and rounded once. A region without a scope uses `order`.
- **Rounding**: every division rounds half up (ties go up) to a whole minor unit.

Region settings live in `config/regions/*.json`, one file per region. The regional teams edit their own files, and the
files of different teams were exported in different years: the same setting can be spelled differently in
different files. The meaning is what this document says.

The nightly audit (`logs/audit-*.txt`) prices a sample of real orders with the engine and compares with the amounts
the billing system booked.
