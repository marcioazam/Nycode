import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import readme_blocks as rb


def repo(tmp: Path, exts: list[str]) -> Path:
    for name, private in (("a", False), ("b", True)):
        d = tmp / "packages" / name
        d.mkdir(parents=True)
        (d / "package.json").write_text(
            json.dumps(
                {"name": f"@x/{name}", "description": f"pkg {name}", "private": private}
            )
        )
    idx = tmp / rb.EXT_INDEX
    idx.parent.mkdir(parents=True, exist_ok=True)
    idx.write_text(
        "".join(f'import e from "./{e}/index.ts";\n' for e in exts)
        + 'import x from "../core/x.ts";\n'
    )
    (tmp / "README.md").write_text(
        "top\n<!-- readme:packages -->\nold\n<!-- /readme:packages -->\nmid\n"
        "<!-- readme:extensions -->\nold\n<!-- /readme:extensions -->\nend\n"
    )
    return tmp


CAT = {
    "groups": ["G1", "G2"],
    "extensions": {"goal": ["G1", "goals"], "todo": ["G2", "todos"]},
}


def test_packages_block_skips_private_packages(tmp_path: Path) -> None:
    out = rb.packages_block(repo(tmp_path, []))
    assert "**[@x/a](packages/a)** | pkg a" in out and "@x/b" not in out


def test_extensions_block_groups_registered_extensions(tmp_path: Path) -> None:
    out = rb.extensions_block(repo(tmp_path, ["todo", "goal"]), CAT)
    assert out.startswith("2 extensions")
    assert (
        out.index("**G1**")
        < out.index("- `goal`: goals")
        < out.index("**G2**")
        < out.index("- `todo`: todos")
    )


def test_catalogue_drift_fails_both_ways(tmp_path: Path) -> None:
    root = repo(tmp_path, ["goal", "todo", "new-one"])
    try:
        rb.extensions_block(root, CAT)
    except ValueError as e:
        assert "new-one" in str(e)
    else:
        raise AssertionError("an unlisted extension must fail")
    cat = {"groups": ["G1"], "extensions": {"goal": ["G1", "g"], "gone": ["G1", "x"]}}
    try:
        rb.extensions_block(repo(tmp_path / "r2", ["goal"]), cat)
    except ValueError as e:
        assert "gone" in str(e)
    else:
        raise AssertionError("a removed extension must fail")


def test_check_fails_on_stale_blocks_and_write_fixes_them(tmp_path: Path) -> None:
    root = repo(tmp_path, ["goal", "todo"])
    cat_f = tmp_path / "cat.json"
    cat_f.write_text(json.dumps(CAT))
    args = ["--root", str(root), "--catalogue", str(cat_f)]
    assert rb.main(args) == 1
    assert rb.main([*args, "--write"]) == 0
    text = (root / "README.md").read_text()
    assert text.startswith("top\n") and text.endswith("end\n") and "old" not in text
    assert rb.main(args) == 0


def test_missing_block_marker_fails(tmp_path: Path) -> None:
    root = repo(tmp_path, ["goal", "todo"])
    (root / "README.md").write_text("no blocks\n")
    cat_f = tmp_path / "cat.json"
    cat_f.write_text(json.dumps(CAT))
    assert rb.main(["--root", str(root), "--catalogue", str(cat_f)]) == 1


def test_repository_readme_is_current() -> None:
    root = Path(__file__).resolve().parents[4]
    assert rb.main(["--root", str(root)]) == 0
