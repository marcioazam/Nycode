import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import instruction_budget as ib


def make_root(d: Path) -> None:
    h = d / ib.HOME
    (h / "rules").mkdir(parents=True)
    (h / "instructions").mkdir()
    (h / "skills" / "s").mkdir(parents=True)
    (h / "agents").mkdir()
    (h / "instructions" / "contract.md").write_text("# regras\n" * 20)
    (h / "rules" / "a.md").write_text("regra\n" * 10)
    (h / "skills" / "s" / "SKILL.md").write_text(
        "---\nname: s\ndescription: d\nother: x\n---\ncorpo longo\n" * 1
    )
    (h / "agents" / "g.md").write_text("---\nname: g\ndescription: gg\n---\ncorpo\n")


class T(unittest.TestCase):
    def setUp(self) -> None:
        # The gate exports BASE_SHA (a commit absent from these temp repos); tests that need it set it themselves.
        env = mock.patch.dict(os.environ)
        env.start()
        self.addCleanup(env.stop)
        os.environ.pop("BASE_SHA", None)
        self._t = tempfile.TemporaryDirectory()
        self.root = Path(self._t.name)
        make_root(self.root)
        self.base = self.root / "base.json"
        self.assertEqual(
            ib.main(["update", "--root", str(self.root), "--baseline", str(self.base)]),
            0,
        )

    def tearDown(self) -> None:
        self._t.cleanup()

    def check(self, event: str | None = None) -> int:
        args = ["check", "--root", str(self.root), "--baseline", str(self.base)]
        args += ["--labels-from-event", event or ""]
        return ib.main(args)

    def grow(self) -> None:
        with (self.root / ib.HOME / "instructions" / "contract.md").open("a") as f:
            f.write("x" * 1024)

    def event(self, labels: list[str]) -> str:
        p = self.root / "ev.json"
        p.write_text(
            json.dumps({"pull_request": {"labels": [{"name": n} for n in labels]}})
        )
        return str(p)

    def test_equal(self) -> None:
        self.assertEqual(self.check(), 0)

    def test_increase_fails(self) -> None:
        self.grow()
        self.assertEqual(self.check(), 1)

    def test_label_allows(self) -> None:
        self.grow()
        self.assertEqual(self.check(self.event(["budget-increase"])), 0)

    def test_other_label_fails(self) -> None:
        self.grow()
        self.assertEqual(self.check(self.event(["x"])), 1)

    def test_reduction_passes(self) -> None:
        (self.root / ib.HOME / "instructions" / "contract.md").write_text("x")
        self.assertEqual(self.check(), 0)

    def test_missing_contract(self) -> None:
        (self.root / ib.HOME / "instructions" / "contract.md").unlink()
        self.assertEqual(self.check(), 2)

    def test_no_resources_yet_measures_zero(self) -> None:
        empty = Path(tempfile.mkdtemp(dir=self.root))
        self.assertEqual(ib.measure(empty), {})

    def test_resources_without_skills_is_invalid(self) -> None:
        (self.root / ib.HOME / "skills" / "s" / "SKILL.md").unlink()
        self.assertEqual(self.check(), 2)

    def test_bad_baseline(self) -> None:
        self.base.write_text("{")
        self.assertEqual(self.check(), 2)

    def test_update_rewrites(self) -> None:
        self.grow()
        ib.main(["update", "--root", str(self.root), "--baseline", str(self.base)])
        data = json.loads(self.base.read_text())
        self.assertEqual(data["total"], sum(data["files"].values()))
        self.assertEqual(self.check(), 0)

    def git(self, *args: str) -> str:
        return subprocess.run(
            ["git", "-c", "user.name=t", "-c", "user.email=t@t", *args],
            cwd=self.root,
            check=True,
            capture_output=True,
            text=True,
        ).stdout.strip()

    def commit_baseline_as_base(self) -> str:
        fixed = self.root / "scripts/ci/instruction_budget.baseline.json"
        fixed.parent.mkdir(parents=True)
        fixed.write_text(self.base.read_text())
        self.base = fixed
        self.git("init", "-q", "-b", "main")
        self.git("add", "scripts/ci/instruction_budget.baseline.json")
        self.git("commit", "-q", "-m", "base")
        return self.git("rev-parse", "HEAD")

    def test_updated_baseline_does_not_bypass_the_label_gate(self) -> None:
        """The ceiling is the baseline at the PR base; updating the file alone must not hide growth."""
        base_sha = self.commit_baseline_as_base()

        self.grow()
        self.assertEqual(
            ib.main(["update", "--root", str(self.root), "--baseline", str(self.base)]),
            0,
        )
        with mock.patch.dict(os.environ, {"BASE_SHA": base_sha}):
            self.assertEqual(self.check(), 1)
            self.assertEqual(self.check(self.event(["budget-increase"])), 0)

    def test_baseline_increase_without_measured_growth_fails_even_with_label(
        self,
    ) -> None:
        base_sha = self.commit_baseline_as_base()
        data = json.loads(self.base.read_text())
        key = next(iter(data["files"]))
        data["files"][key] += 1
        data["total"] += 1
        self.base.write_text(json.dumps(data))
        with mock.patch.dict(os.environ, {"BASE_SHA": base_sha}):
            self.assertEqual(self.check(self.event(["budget-increase"])), 1)

    def test_base_sha_must_be_a_full_commit_sha(self) -> None:
        with mock.patch.dict(os.environ, {"BASE_SHA": "--help"}):
            self.assertEqual(self.check(), 2)

    def test_event_base_sha_reads_only_the_pull_request_shape(self) -> None:
        event = self.root / "ev.json"
        sha = "a" * 40
        event.write_text(json.dumps({"pull_request": {"base": {"sha": sha}}}))
        self.assertEqual(ib.event_base_sha(str(event)), sha)
        event.write_text(json.dumps({"merge_group": {"base_sha": sha}}))
        self.assertIsNone(ib.event_base_sha(str(event)))
        event.write_text(json.dumps({"before": sha}))
        self.assertIsNone(ib.event_base_sha(str(event)))

    def test_frontmatter_only(self) -> None:
        self.assertEqual(
            ib.catalog_text(self.root / ib.HOME / "skills/s/SKILL.md"),
            "name: s\ndescription: d",
        )

    def write_repo_harness(self) -> None:
        (self.root / "AGENTS.md").write_text("a" * 35)
        skills = self.root / ".nycode" / "skills"
        (skills / "d").mkdir(parents=True)
        (skills / "flat.md").write_text(
            "---\nname: flat\ndescription: x\n---\n" + "corpo\n" * 100
        )
        (skills / "d" / "SKILL.md").write_text("---\nname: d\ndescription: y\n---\n")
        (self.root / ".nycode" / "agents").mkdir()
        (self.root / ".nycode" / "agents" / "g.md").write_text(
            "---\nname: g\ndescription: z\n---\ncorpo\n"
        )
        for unloaded in ("rules", "prompts"):
            (self.root / ".nycode" / unloaded).mkdir()
            (self.root / ".nycode" / unloaded / "r.md").write_text("x" * 700)

    def shift_baseline(self, k: int) -> None:
        """Move k tokens of ceiling from the product contract to AGENTS.md in the tree baseline; the total stays."""
        data = json.loads(self.base.read_text())
        data["files"]["AGENTS.md"] += k
        data["files"][f"{ib.HOME}/instructions/contract.md"] -= k
        self.base.write_text(json.dumps(data))

    def test_repo_harness_counts_agents_md_and_catalog_lines(self) -> None:
        self.write_repo_harness()
        files = ib.measure(self.root)
        self.assertEqual(files["AGENTS.md"], 10)
        self.assertEqual(
            files[".nycode/skills/flat.md"], ib.tokens("name: flat\ndescription: x")
        )
        self.assertIn(".nycode/skills/d/SKILL.md", files)
        self.assertIn(".nycode/agents/g.md", files)
        self.assertFalse(
            [k for k in files if k.startswith((".nycode/rules", ".nycode/prompts"))]
        )

    def test_repo_growth_cannot_hide_behind_a_product_shrink(self) -> None:
        self.write_repo_harness()
        ib.main(["update", "--root", str(self.root), "--baseline", str(self.base)])
        (self.root / ib.HOME / "instructions" / "contract.md").write_text("x")
        with (self.root / "AGENTS.md").open("a") as f:
            f.write("x" * 7)
        self.assertLess(
            sum(ib.measure(self.root).values()),
            json.loads(self.base.read_text())["total"],
        )
        self.assertEqual(self.check(), 1)

    def test_group_the_base_never_measured_is_capped_by_the_tree_baseline(
        self,
    ) -> None:
        base_sha = self.commit_baseline_as_base()
        self.write_repo_harness()
        ib.main(["update", "--root", str(self.root), "--baseline", str(self.base)])
        with mock.patch.dict(os.environ, {"BASE_SHA": base_sha}):
            self.assertEqual(self.check(), 0)
            with (self.root / "AGENTS.md").open("a") as f:
                f.write("x" * 7)
            self.assertEqual(self.check(), 1)

    def test_tree_baseline_must_measure_the_repo_group(self) -> None:
        """Dropping the repo entries from the JSON leaves the measured repo harness over a zero ceiling."""
        self.write_repo_harness()
        self.assertEqual(self.check(), 1)

    def test_baseline_cannot_move_ceiling_between_groups(self) -> None:
        """Same total, repo entry raised and a product entry lowered: a ceiling raise without growth."""
        self.write_repo_harness()
        ib.main(["update", "--root", str(self.root), "--baseline", str(self.base)])
        base_sha = self.commit_baseline_as_base()
        self.shift_baseline(5)
        with mock.patch.dict(os.environ, {"BASE_SHA": base_sha}):
            self.assertEqual(self.check(self.event(["budget-increase"])), 1)

    def test_labeled_growth_cannot_move_ceiling_between_groups(self) -> None:
        """The label pays for the measured product growth only, not for a repo ceiling moved in the JSON."""
        self.write_repo_harness()
        ib.main(["update", "--root", str(self.root), "--baseline", str(self.base)])
        base_sha = self.commit_baseline_as_base()
        self.grow()
        ib.main(["update", "--root", str(self.root), "--baseline", str(self.base)])
        with mock.patch.dict(os.environ, {"BASE_SHA": base_sha}):
            self.assertEqual(self.check(self.event(["budget-increase"])), 0)
            self.shift_baseline(5)
            self.assertEqual(self.check(self.event(["budget-increase"])), 1)


if __name__ == "__main__":
    unittest.main()
