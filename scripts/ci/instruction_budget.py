#!/usr/bin/env python3
"""Gate de orçamento das instruções sempre carregadas do harness.

Dois grupos, cada um com o seu teto, para que encolher um não esconda o crescimento do outro:
- product, em packages/coding-agent/resources: instructions/*.md, rules/*.md e, de cada
  skills/*/SKILL.md e agents/*.md, só `name`+`description` do frontmatter (o que entra
  no catálogo). Sem nenhum desses quatro diretórios (as peças chegam em F8) o grupo é 0;
  com algum deles, instructions/contract.md e ao menos uma skill são obrigatórios.
- repo, o que toda sessão do Nycode neste checkout carrega: o AGENTS.md inteiro e o
  catálogo das skills e agents de .nycode/ (.nycode/rules e .nycode/prompts não entram no prompt).

Estimativa de tokens (offline, determinística): ceil(bytes_utf8 / 3.5).

check:  falha (exit 1) se um grupo exceder o baseline do commit-base do PR, salvo rótulo
        `budget-increase` no PR (JSON de GITHUB_EVENT_PATH). Um grupo que a base não media tem
        como teto o baseline da árvore. Atualizar o JSON não libera o aumento: sem
        pull_request/base no evento (push, merge_group) o baseline da árvore vale;
        com BASE_SHA explícito a comparação também é contra a base. Exit 2 = entrada inválida.
update: regrava o baseline.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Any, cast

HOME = "packages/coding-agent/resources"
# What every Nycode session in this checkout loads besides the product: AGENTS.md in full and the catalog lines of the
# project skills and agents. `.nycode/rules/` and `.nycode/prompts/` never enter the prompt.
REPO_FILES = ("AGENTS.md",)
REPO_CATALOGS = (
    ".nycode/skills/*.md",
    ".nycode/skills/*/SKILL.md",
    ".nycode/agents/*.md",
)
GROUPS: tuple[str, ...] = ("product", "repo")
DEFAULT_BASELINE = Path(__file__).with_name("instruction_budget.baseline.json")
LABEL = "budget-increase"
COUNTED = ("instructions", "rules", "skills", "agents")
ZERO_SHA = "0000000000000000000000000000000000000000"
SHA_RE = re.compile(r"[0-9a-f]{40}\Z")


class InputError(Exception):
    pass


def tokens(text: str) -> int:
    return math.ceil(len(text.encode("utf-8")) / 3.5)


def catalog_text(path: Path) -> str:
    """Linhas `name:`/`description:` do frontmatter (com continuações indentadas)."""
    lines = path.read_text(encoding="utf-8").splitlines()
    if not lines or lines[0].strip() != "---":
        return ""
    out: list[str] = []
    keep = False
    for line in lines[1:]:
        if line.strip() == "---":
            break
        if line[:1] not in (" ", "\t"):
            keep = line.split(":", 1)[0] in ("name", "description")
        if keep:
            out.append(line)
    return "\n".join(out)


def measure(root: Path) -> dict[str, int]:
    files = measure_product(root)
    for name in REPO_FILES:
        if (root / name).is_file():
            files[name] = tokens((root / name).read_text(encoding="utf-8"))
    for pattern in REPO_CATALOGS:
        for p in sorted(root.glob(pattern)):
            files[p.relative_to(root).as_posix()] = tokens(catalog_text(p))
    return files


def group_of(path: str) -> str:
    return "product" if path.startswith(HOME + "/") else "repo"


def group_totals(files: dict[str, int]) -> dict[str, int]:
    totals = dict.fromkeys(GROUPS, 0)
    for path, n in files.items():
        totals[group_of(path)] += n
    return totals


def ceilings(base: dict[str, int], tree: dict[str, int]) -> dict[str, int]:
    """Per group, the base baseline's total; a group the base never measured starts at this tree's baseline."""
    measured = {group_of(path) for path in base}
    at_base, in_tree = group_totals(base), group_totals(tree)
    return {g: at_base[g] if g in measured else in_tree[g] for g in GROUPS}


def measure_product(root: Path) -> dict[str, int]:
    home = root / HOME
    if not any((home / d).is_dir() for d in COUNTED):
        return {}
    contract = home / "instructions" / "contract.md"
    if not contract.is_file():
        raise InputError(f"{contract} não existe")
    files: dict[str, int] = {}
    for p in sorted((home / "instructions").glob("*.md")) + sorted(
        (home / "rules").glob("*.md")
    ):
        files[p.relative_to(root).as_posix()] = tokens(p.read_text(encoding="utf-8"))
    skills = sorted((home / "skills").glob("*/SKILL.md"))
    if not skills:
        raise InputError("nenhuma skill encontrada")
    for p in skills + sorted((home / "agents").glob("*.md")):
        files[p.relative_to(root).as_posix()] = tokens(catalog_text(p))
    return files


def parse_baseline(text: str, source: str) -> dict[str, Any]:
    try:
        data = json.loads(text)
        files = data["files"]
        if (
            data["version"] != 1
            or not isinstance(files, dict)
            or not all(
                isinstance(k, str) and isinstance(v, int) and v >= 0
                for k, v in files.items()
            )
            or not isinstance(data["total"], int)
            or data["total"] < 0
            or data["total"] != sum(files.values())
        ):
            raise ValueError("formato")
    except (ValueError, KeyError, TypeError) as e:
        raise InputError(f"baseline inválido {source}: {e}") from e
    return cast("dict[str, Any]", data)


def load_baseline(path: Path) -> dict[str, Any]:
    try:
        text = path.read_text(encoding="utf-8")
    except OSError as e:
        raise InputError(f"baseline inválido {path}: {e}") from e
    return parse_baseline(text, str(path))


def read_event(event: str | None) -> dict[str, Any]:
    if not event:
        return {}
    try:
        data = json.loads(Path(event).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def has_label(event: str | None) -> bool:
    labels = (read_event(event).get("pull_request") or {}).get("labels") or []
    return any(isinstance(lb, dict) and lb.get("name") == LABEL for lb in labels)


def event_base_sha(event: str | None) -> str | None:
    # Only pull_request carries the labels that authorize an increase. merge_group and push must
    # accept the baseline that the already-approved PR brought; comparing them to `before` would
    # reject the approved increase again because those events have no label.
    base = ((read_event(event).get("pull_request") or {}).get("base") or {}).get("sha")
    if isinstance(base, str) and SHA_RE.fullmatch(base) and base != ZERO_SHA:
        return base
    return None


def resolve_base_revision(root: Path, event: str | None) -> str | None:
    candidate = os.environ.get("BASE_SHA") or event_base_sha(event)
    if not candidate or candidate == ZERO_SHA:
        return None
    if not SHA_RE.fullmatch(candidate):
        raise InputError(f"BASE_SHA {candidate!r} não é um SHA completo de commit")
    try:
        done = subprocess.run(
            ["git", "rev-parse", "--verify", "--quiet", f"{candidate}^{{commit}}"],
            cwd=root,
            stdin=subprocess.DEVNULL,
            capture_output=True,
            text=True,
            check=False,
        )
    except OSError as e:
        raise InputError(f"não foi possível validar BASE_SHA {candidate!r}: {e}") from e
    if done.returncode != 0:
        raise InputError(
            f"BASE_SHA {candidate!r} não é um commit disponível (fetch-depth 0?)"
        )
    return done.stdout.strip()


def load_base_baseline(root: Path, baseline: Path, revision: str) -> dict[str, Any]:
    try:
        rel = baseline.resolve().relative_to(root.resolve()).as_posix()
    except ValueError as e:
        raise InputError(
            "--baseline fora de --root não pode ser comparado com a base"
        ) from e
    done = subprocess.run(
        ["git", "show", f"{revision}:{rel}"],
        cwd=root,
        stdin=subprocess.DEVNULL,
        capture_output=True,
        text=True,
        check=False,
    )
    if done.returncode != 0:
        raise InputError(
            f"baseline da base {revision[:9]} indisponível: {done.stderr.strip()[:160]}"
        )
    return parse_baseline(done.stdout, f"{revision[:9]}:{rel}")


def cmd_check(a: argparse.Namespace) -> int:
    cur = measure(a.root)
    worktree_base = load_baseline(a.baseline)
    revision = resolve_base_revision(a.root, a.labels_from_event)
    base = (
        load_base_baseline(a.root, a.baseline, revision)
        if revision is not None
        else worktree_base
    )
    total = sum(cur.values())
    base_total = base["total"]
    groups = group_totals(cur)
    tree = group_totals(worktree_base["files"])
    cap = ceilings(base["files"], worktree_base["files"])
    deltas = {
        k: cur.get(k, 0) - base["files"].get(k, 0)
        for k in cur.keys() | base["files"].keys()
    }
    print(f"tokens: {total} (baseline {base_total}, delta {total - base_total:+d})")
    for g in GROUPS:
        print(f"  {g}: {groups[g]} (teto {cap[g]}, delta {groups[g] - cap[g]:+d})")
    for k, d in sorted(deltas.items(), key=lambda kv: (-abs(kv[1]), kv[0]))[:10]:
        if d:
            print(f"  {d:+6d}  {k}")

    over = [g for g in GROUPS if groups[g] > cap[g]]
    if over:
        if not has_label(a.labels_from_event):
            grown = ", ".join(f"{g} +{groups[g] - cap[g]}" for g in over)
            print(
                f"FALHA: {grown} tokens; reduza ou use o rótulo {LABEL} e rode `update`",
                file=sys.stderr,
            )
            return 1
        if any(tree[g] > groups[g] for g in GROUPS):
            print(
                "FALHA: o baseline atualizado excede o medido de um grupo; rode `update` sem editar o JSON",
                file=sys.stderr,
            )
            return 1
        print(f"excede o baseline da base, mas o rótulo {LABEL} está presente")
        return 0

    if revision is not None and any(tree[g] > cap[g] for g in GROUPS):
        print(
            "FALHA: o baseline aumenta o teto sem crescimento medido das instruções",
            file=sys.stderr,
        )
        return 1
    return 0


def cmd_update(a: argparse.Namespace) -> int:
    cur = measure(a.root)
    data = {
        "version": 1,
        "estimator": "bytes/3.5",
        "total": sum(cur.values()),
        "files": dict(sorted(cur.items())),
    }
    a.baseline.write_text(
        json.dumps(data, indent=2, sort_keys=True) + "\n", encoding="utf-8"
    )
    print(f"baseline gravado: {data['total']} tokens, {len(cur)} arquivos")
    return 0


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("check", "update"):
        sp = sub.add_parser(name)
        sp.add_argument(
            "--root", type=Path, default=Path(__file__).resolve().parents[2]
        )
        sp.add_argument("--baseline", type=Path, default=DEFAULT_BASELINE)
        if name == "check":
            sp.add_argument(
                "--labels-from-event", default=os.environ.get("GITHUB_EVENT_PATH")
            )
    a = ap.parse_args(argv)
    try:
        return cmd_check(a) if a.cmd == "check" else cmd_update(a)
    except InputError as e:
        print(f"erro: {e}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
