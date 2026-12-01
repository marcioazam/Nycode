"""Applies events to account balances."""


def apply_events(events):
    """Return (balances, rejected seqs). events: dicts from loader.load_events."""
    balances = {}
    applied = {}
    rejected = []
    for ev in sorted(events, key=lambda e: e["ts"]):
        account = ev["account"]
        kind = ev["type"]
        if kind == "deposit":
            delta = ev["amount"]
        elif kind == "withdraw":
            if balances.get(account, 0) < ev["amount"]:
                rejected.append(ev["seq"])
                continue
            delta = -ev["amount"]
        elif kind == "fee":
            delta = -ev["amount"]
        else:
            original = applied.pop(ev["ref"], None)
            if original is None:
                continue
            account, delta = original[0], -original[1]
        balances[account] = balances.get(account, 0) + delta
        if kind in ("deposit", "withdraw"):
            applied[ev["seq"]] = (account, delta)
    return dict(sorted(balances.items())), sorted(rejected)
