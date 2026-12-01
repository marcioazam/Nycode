"""Stage 4: the summary the finance team reads."""


def summarize(migrated, rejects):
    totals = {}
    for rec in migrated:
        row = totals.setdefault(rec["sku"], {"count": 0, "amount_cents": 0, "qty": 0})
        row["count"] += 1
        row["amount_cents"] += rec["amount_cents"]
        row["qty"] += rec["qty"]
    reasons = {}
    for rej in rejects:
        reasons[rej["reason"]] = reasons.get(rej["reason"], 0) + 1
    return {
        "migrated": len(migrated),
        "rejected": len(rejects),
        "reject_counts": dict(sorted(reasons.items())),
        "totals_by_sku": dict(sorted(totals.items())),
    }
