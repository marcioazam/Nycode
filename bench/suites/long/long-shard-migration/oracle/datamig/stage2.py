"""Stage 2: resolve the code books into one mapping."""

from pathlib import Path


def _lines(path):
    return path.read_text(encoding="utf-8").splitlines()


def build_mapping(codebook_dir):
    """code -> [[from_date, sku or None], ...] in resolution order (the last entry applicable on a day wins)."""
    books = sorted(Path(codebook_dir).glob("cb_*.txt"))
    superseded = set()
    for path in books:
        for line in _lines(path):
            parts = line.split()
            if len(parts) == 2 and parts[0] == "SUPERSEDES":
                superseded.add(parts[1])
    entries = {}
    for book_ix, path in enumerate(books):
        if path.stem in superseded:
            continue
        for line_ix, line in enumerate(_lines(path)):
            parts = line.split()
            if len(parts) == 6 and parts[0] == "MAP" and parts[2] == "->" and parts[4] == "from":
                entries.setdefault(parts[1], []).append((parts[5], book_ix, line_ix, parts[3]))
            elif len(parts) == 4 and parts[0] == "UNMAP" and parts[2] == "from":
                entries.setdefault(parts[1], []).append((parts[3], book_ix, line_ix, None))
    return {
        code: [[day, sku] for day, _, _, sku in sorted(rows, key=lambda r: r[:3])]
        for code, rows in sorted(entries.items())
    }
