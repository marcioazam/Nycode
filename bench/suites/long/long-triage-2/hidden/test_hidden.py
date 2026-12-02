"""Hidden check of a long-triage case: the labels of every ticket against the generator's answer key."""

import json
from pathlib import Path

DATA = json.loads((Path(__file__).parent / "data" / "expected.json").read_text())


def test_labels_match_the_policy():
    got = json.loads(Path("triage/labels.json").read_text())
    want = DATA["labels"]
    assert sorted(got) == sorted(want), "one entry per ticket id"
    wrong = [ident for ident in want if got[ident] != want[ident]]
    assert len(want) - len(wrong) >= DATA["min_correct"], (len(wrong), wrong[:20])
