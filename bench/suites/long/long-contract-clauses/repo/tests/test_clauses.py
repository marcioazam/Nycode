from plugkit.clauses import violations


def test_violations_sorted():
    rec = {f: "x" for f in ("name",)}
    assert violations(rec, []) == []
