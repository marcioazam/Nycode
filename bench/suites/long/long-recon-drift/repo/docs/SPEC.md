# Reconciliation rules

Events (`events/events-N.csv`: `seq`, `ts`, `account`, `type`, `amount`, `ref`; amounts in cents) are applied to
account balances that start at 0. The files are shipped as they arrive: a late event can sit in a later file than
its timestamp suggests, so file order says nothing about the real order.

- **Order**: all events of all files are applied in the order of `(ts, seq)`; `seq` is a unique integer and breaks
  ties between events with the same `ts`.
- `deposit` adds `amount`. `withdraw` subtracts `amount`, but is rejected (no effect, its `seq` is reported)
  when the balance at that moment is below `amount`. `fee` subtracts `amount` always, even below zero.
- `reversal` (with `ref` = the `seq` of an earlier event) undoes that event on its account: a deposit is
  subtracted, a withdraw or a fee is added back. It applies only if the referenced event was applied (not rejected)
  and not yet reversed; otherwise it is ignored. A reversal of a reversal is ignored.

The nightly reconciliation (`reports/`) compares the ledger built from the events with the bank's balances.
