from recon.apply import apply_events


def test_deposit_and_withdraw():
    evs = [
        {"seq": 1, "ts": "t1", "account": "a", "type": "deposit", "amount": 100, "ref": None},
        {"seq": 2, "ts": "t2", "account": "a", "type": "withdraw", "amount": 30, "ref": None},
    ]
    assert apply_events(evs) == ({"a": 70}, [])
