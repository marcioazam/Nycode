# Migration v1 to v2

Four stages, one module each in `datamig/` (stubs raise `NotImplementedError`; `run.py` already chains them).

1. `stage1.discover(shards_dir)`: for every shard file `sNNN.jsonl`, read the header (first line, a JSON object with
   `_unit`) and count the data records after it. Result: `{shard: {"unit": ..., "count": ...}}`.
2. `stage2.build_mapping(codebook_dir)`: merge the code books `cb_NN.txt` into
   `{code: [[from_date, sku_or_None], ...]}`.
3. `stage3.migrate(shards_dir, discovered, mapping)`: convert each record and return `(migrated, rejects)`.
4. `stage4.summarize(migrated, rejects)`: the totals (already written in `docs/SUMMARY.md`).

## Shards

Every shard starts with a header line `{"_schema": 1, "_unit": "units" | "cents", "_shard": "sNNN"}`, then one JSON
record per line: `id`, `ts` (UTC, ISO), `code` (legacy product code), `amt`, `qty`. In a `units` shard `amt` is a
string with two decimals ("12.50"); in a `cents` shard it is an integer (1250). Migrated amounts are integer cents.

An `id` may appear in more than one shard; the copy in the higher-numbered shard is the valid one, and every earlier
copy is rejected with reason `duplicate` (reported with the shard it came from).

## Code books

Lines of a code book, one per line (anything else, including lines that start with `#` or `NOTE`, is a comment):

- `MAP <code> -> <sku> from <YYYY-MM-DD>`: from that day on (inclusive) the code maps to the SKU.
- `UNMAP <code> from <YYYY-MM-DD>`: from that day on the code is retired.
- `SUPERSEDES <book>`: the named book (for example `cb_07`) is void: none of its lines count. A SUPERSEDES line counts
  even when the book that carries it is itself superseded. A `SUPERSEDES` that is not the first word of a line is a
  comment (proposals that were never approved).

For one code, entries are ordered by `from` date, then by book number, then by line number; for a record dated D the
last entry with `from <= D` decides (a record's date is the first 10 characters of `ts`). No entry yet: reject with
reason `unknown_code`. The deciding entry is an UNMAP: reject with reason `retired`.

## Output of stage 3

`migrated`: `{"id", "ts", "sku", "amount_cents", "qty", "shard"}` sorted by `id`. `rejects`:
`{"id", "shard", "reason"}` sorted by `(id, shard, reason)`.
