"""Pinned model and effort of the comparison arms (owner decision 2026-12-20).

The pins live in bench/suites.toml `[pins.*]`: `default` covers every tier and suite, a table with `suites` covers
those suites only. An entrypoint calls `require` and turns `PinError` into exit 2; `agent_args` gives the Harbor flags
that make an arm run at the pinned effort.
"""

import tomllib
from dataclasses import dataclass
from pathlib import Path

SUITES_TOML = Path(__file__).resolve().parent.parent / "suites.toml"


class PinError(ValueError):
    """A model or effort different from the one pinned for the scope."""


@dataclass(frozen=True)
class Pin:
    table: str  # name under [pins] in suites.toml
    model: str
    effort: str


def scope_for(name: str) -> Pin:
    """Pin of a suite or tier: the table that lists the suite, else `default`."""
    with SUITES_TOML.open("rb") as f:
        tables = tomllib.load(f)["pins"]
    key = next((k for k, t in tables.items() if name in t.get("suites", ())), "default")
    return Pin(key, tables[key]["model"], tables[key]["effort"])


def require(name: str, model: str | None = None, effort: str | None = None) -> Pin:
    """The scope's pin, or PinError when a given `model` or `effort` differs from it."""
    pin = scope_for(name)
    for what, got, want in (
        ("model", model, pin.model),
        ("effort", effort, pin.effort),
    ):
        if got is not None and got != want:
            raise PinError(
                f"{what} {got!r} refused for {name}: pinned to {want!r} (bench/suites.toml [pins.{pin.table}])"
            )
    return pin


def agent_args(arm: str, effort: str) -> list[str]:
    """Harbor agent flags that set the effort: cc-vanilla reads CLAUDE_CODE_EFFORT_LEVEL (`--effort`), the Pi-based
    arms (pi-vanilla, nycode and its variants) take `--thinking` through the `thinking` agent kwarg."""
    if arm == "cc-vanilla":
        return ["--ae", f"CLAUDE_CODE_EFFORT_LEVEL={effort}"]
    return ["--ak", f"thinking={effort}"]
