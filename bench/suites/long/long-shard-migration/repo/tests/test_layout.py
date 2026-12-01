from pathlib import Path


def test_data_layout():
    assert len(list(Path("data/shards").glob("s*.jsonl"))) == 40
    assert len(list(Path("data/codebooks").glob("cb_*.txt"))) == 44
