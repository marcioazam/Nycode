"""Hidden checks of long-recon-drift: final balances of every account plus small hand-written scenarios."""

import hashlib
import json
from pathlib import Path

from recon.apply import apply_events
from recon.loader import load_events

DATA = json.loads((Path(__file__).parent / "data" / "expected.json").read_text())


def _ev(seq, ts, kind, amount=0, ref=None, account="a"):
    return {"seq": seq, "ts": ts, "account": account, "type": kind, "amount": amount, "ref": ref}


def test_final_balances_of_every_account():
    balances, rejected = apply_events(load_events("events"))
    assert balances == DATA["balances"]
    assert len(rejected) == DATA["rejected_count"]
    assert rejected[:20] == DATA["rejected_head"]
    assert hashlib.sha256(json.dumps(list(rejected)).encode()).hexdigest() == DATA["rejected_sha256"]


def test_tie_broken_by_seq_not_by_input_order():
    events = [_ev(2, "t1", "reversal", ref=1), _ev(1, "t1", "deposit", 100)]
    assert apply_events(events) == ({"a": 0}, [])


def test_seq_compared_as_number():
    events = [_ev(10, "t1", "withdraw", 50), _ev(9, "t1", "deposit", 50)]
    assert apply_events(events) == ({"a": 0}, [])


def test_fee_reversal_gives_the_fee_back():
    events = [_ev(1, "t1", "deposit", 100), _ev(2, "t2", "fee", 30), _ev(3, "t3", "reversal", ref=2)]
    assert apply_events(events) == ({"a": 100}, [])


def test_reversal_of_rejected_or_reversed_is_ignored():
    events = [
        _ev(1, "t1", "withdraw", 10),
        _ev(2, "t2", "reversal", ref=1),
        _ev(3, "t3", "deposit", 40),
        _ev(4, "t4", "reversal", ref=3),
        _ev(5, "t5", "reversal", ref=3),
    ]
    assert apply_events(events) == ({"a": 0}, [1])
