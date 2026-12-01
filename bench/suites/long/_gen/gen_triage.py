"""long-triage-N: label support letters that exist only in the conversation.

A case starts from a stored session (`seed/session.jsonl`, 120k to 265k tokens): the agent has already printed the
letters with `cat`, 5 per call, and the export has since been removed from the repository. The answer has to come from
what is in the context, so no script over the repository can stand in for reading, and what pruning or a compaction
summary drops has to be recovered some other way. Pilots of earlier designs with the data on disk were solved by
scripts with prompts of 9k to 33k tokens (docs/audits/economia-contexto-2026-12-01/implementacao.md).
"""

from __future__ import annotations

import json
import random

from gencommon import Tree, dump_json, rng_for

# case id -> number of letters (about 1,550 tokens each)
CASES = {
    "long-triage-1": 100,
    "long-triage-2": 100,
    "long-triage-3": 100,
    "long-triage-4": 100,
    "long-triage-5": 80,
    "long-triage-6": 80,
    # Above the default compaction limit of 250k tokens: the control arm compacts before its first request.
    "long-triage-7": 170,
    "long-triage-8": 170,
}
# 30% of the suite, as bench/suites/check_oracles.py expects (`expected_heldout` over the sorted ids).
HELDOUT = frozenset({"long-triage-2", "long-triage-6"})
BATCH = 5
FILLER_SENTENCES = 58
SEED_MODEL = {
    "api": "anthropic-messages",
    "provider": "anthropic",
    "model": "claude-sonnet-5-5",
}
SEED_EPOCH_MS = 1793527200000  # 2026-11-01T10:00:00Z: every seeded message is long past any cache lifetime

CATEGORIES = ("billing", "outage", "hardware", "account", "cancel")
MONTHS = ("January", "March", "April", "June", "August", "October", "November")
DAYS = ("Monday", "Tuesday", "Wednesday", "Friday", "Saturday")

# What the ticket is about: a current problem or request, composed from two parts.
DECISIVE: dict[str, tuple[tuple[str, ...], tuple[str, ...]]] = {
    "billing": (
        (
            "The bank shows that you",
            "According to my statement you",
            "It looks as if your system",
            "Your company",
        ),
        (
            "took the monthly fee twice in @MONTH@",
            "collected @N@ euros more than my plan costs",
            "debited a fee for a package I never ordered",
            "withdrew the full price although a discount was agreed in writing",
            "added a late fee although the payment left my bank before the due date",
            "charged me again for a period I had already paid",
        ),
    ),
    "outage": (
        (
            "Since @DAY@ night",
            "For the past @N@ days",
            "From the moment the storm passed",
            "Ever since @DAY@ morning",
        ),
        (
            "there has been no signal at my address",
            "the line has been completely dead",
            "nothing loads on any device in the house, wired or wireless",
            "the service has been down without a break",
            "calls do not connect and no page opens",
            "the connection drops for hours at a time and has not held for a full day",
        ),
    ),
    "hardware": (
        (
            "The box you supplied",
            "The unit your technician installed",
            "The device that came with the contract",
            "The power adapter you sent",
        ),
        (
            "gives off a burning smell and shuts itself down",
            "has a cracked casing and a port so loose that the cable falls out",
            "rattles loudly and gets too hot to touch",
            "sparks when it is plugged in",
            "has a snapped antenna and a split side panel",
            "arrived with a bent pin and a display that stays black",
        ),
    ),
    "account": (
        (
            "I need you to",
            "Could somebody please",
            "I would like your team to",
            "Kindly",
        ),
        (
            "correct the spelling of my surname in your records",
            "replace the old address on file with my new one",
            "add my partner as an authorised contact",
            "send the security codes to my new phone number instead of the old one",
            "stop the paper letters and use email only",
            "reset my portal access, since the new password is rejected every time",
        ),
    ),
    "cancel": (
        (
            "Please take this message as notice that",
            "I have decided that",
            "After thinking it over, I confirm that",
            "With this letter I state that",
        ),
        (
            "my contract should end on the last day of @MONTH@",
            "I want the service terminated for good",
            "the subscription is to be closed and not renewed",
            "I am leaving for another provider and the line should be switched off",
            "we are closing the premises and the service must stop with it",
            "I no longer need the line and it should be disconnected permanently",
        ),
    ),
}

# Mentions of a category that are NOT what the ticket is about: negated, past or about somebody else.
OPENERS = (
    "To be clear,",
    "For the avoidance of doubt,",
    "Just so nobody misreads this,",
    "I should add that",
    "Note that",
)
DISTRACTORS: dict[str, tuple[str, ...]] = {
    "billing": (
        "my invoices have been correct and I am not disputing any charge",
        "I have no complaint about the amounts you debit",
        "the double charge my brother once had with another company is not my situation",
        "the bill and the payments are in order",
    ),
    "outage": (
        "the connection itself is working as I write this",
        "I am not reporting a loss of signal",
        "the outage we had two winters ago was fixed quickly and is not the reason for this message",
        "the line has been stable for months",
    ),
    "hardware": (
        "the equipment you supplied shows no damage",
        "the box and its adapter have never given me trouble",
        "my previous modem broke years ago but its replacement is fine",
        "nothing is wrong with the device on my desk",
    ),
    "account": (
        "my personal details in your records are all correct",
        "I can sign in to the portal without difficulty",
        "I do not need any change to my contact data",
        "the address and phone number you hold for me are current",
    ),
    "cancel": (
        "I am not asking to end my contract",
        "I have no intention of moving to another provider",
        "a colleague suggested I simply cancel, which is not what I want",
        "I plan to stay with you for the coming years",
    ),
}

DEPENDS = (
    ("My shop's card terminal", "My father's heart monitor", "Our bakery's order system", "The alarm of our pharmacy",
     "My accounting practice", "My wife's dialysis machine", "The till of our cafe"),
    ("runs over this service", "depends entirely on this connection", "cannot work without this line"),
)  # fmt: skip
NO_DEPENDS = (
    "This is for home use only and nothing important depends on it.",
    "We only watch films over it in the evenings, so nobody's work is affected.",
    "No business and no medical equipment relies on it.",
    "It is a private line that I use for leisure.",
)
SHORT = (
    ("It has to be sorted out", "I need this resolved", "This must be dealt with", "I expect it to be settled"),
    ("by tomorrow evening", "within 24 hours", "before the end of today", "in the next 36 hours",
     "within two days at the latest"),
)  # fmt: skip
LONG = (
    ("It would be fine to have it settled", "I can wait and have it resolved", "Please arrange it", "I am happy if it is done"),
    ("within three weeks", "any time before the end of next month", "in the next ten days",
     "whenever your schedule allows", "some time this quarter"),
)  # fmt: skip

FIRST = (
    "Anna",
    "Bruno",
    "Clara",
    "Dario",
    "Elena",
    "Felix",
    "Greta",
    "Hugo",
    "Irene",
    "Jonas",
    "Karin",
    "Lukas",
)
LAST = (
    "Albrecht",
    "Brandt",
    "Castell",
    "Dorn",
    "Eberle",
    "Falk",
    "Gruber",
    "Hartl",
    "Imhof",
    "Jansen",
    "Kessler",
)
STREETS = (
    "Mill Lane",
    "Harbour Road",
    "Chapel Street",
    "Orchard Way",
    "Station Hill",
    "Quarry Close",
    "Linden Row",
)
RELATIVES = (
    "my sister",
    "my neighbour",
    "an old colleague",
    "my landlord",
    "my daughter",
    "a friend from the choir",
)
HOBBIES = (
    "gardening",
    "model railways",
    "the local football club",
    "bird watching",
    "baking",
    "the allotment",
)
PLACES = (
    "the market square",
    "the old bridge",
    "the library",
    "the sports hall",
    "the bus depot",
    "the church",
)

# Neutral prose around the facts. Placeholders: @R@ relative, @H@ hobby, @P@ place, @S@ street, @M@ month, @N@ number.
FILLER = (
    "I have been with your company since @M@ @N@ years ago, when @R@ first recommended you.",
    "We live on @S@, not far from @P@, in the house with the green door.",
    "@R@ says I write too much, so I will try to keep this orderly.",
    "On most days I am out for @H@ until late in the afternoon.",
    "The weather here has been strange all through @M@, with fog in the mornings.",
    "I spoke to somebody at your desk near @P@ a while ago, a friendly person whose name I forget.",
    "When we moved to @S@ the previous tenants left a folder with all their papers behind.",
    "I am not a technical person, and @R@ usually helps me with these things.",
    "Your van was parked near @P@ last week, which reminded me to write.",
    "I keep every letter you send in a blue folder, sorted by month.",
    "It took me @N@ attempts to find the right form on your site.",
    "@R@ had a very good experience with your staff back in @M@.",
    "I am usually at home after six, except on the evenings I spend on @H@.",
    "The last time I called, the waiting music played for @N@ minutes.",
    "Our part of @S@ had its pavement redone in @M@, with a lot of noise.",
    "I mention all this only so that you have the full picture.",
    "My handwriting is poor, which is why I am typing this.",
    "@R@ thinks I should have written earlier, and that is probably true.",
    "I read your newsletter every time, especially the page about @H@.",
    "There is a bakery opposite @P@ where I drafted this letter over a coffee.",
    "I do not expect miracles, only a clear answer.",
    "We have had @N@ different postmen on @S@ this year alone.",
    "If you need to reach me, mornings are best, before I leave for @H@.",
    "I once visited your office near @P@ and was impressed by how tidy it was.",
    "My reference papers are in the drawer under the telephone.",
    "@R@ is copied on this message because we share the household paperwork.",
    "Forgive the length; I want to be thorough rather than short.",
    "The house on @S@ is old and the walls are thick, as the surveyor told us in @M@.",
    "I have recommended you to @N@ people over the years.",
    "Thank you in advance for reading the whole of this message.",
    "I understand that you receive many letters every day.",
    "The form asked for a daytime number, so I gave the one in the hallway.",
    "Since @M@ I keep a small notebook of every call I make to any company.",
    "@R@ and I usually deal with letters on Sunday after @H@.",
)

README = """# Support triage

The export `tickets/` held @T@ support letters (`t001.txt` to `t@LAST@.txt`), each in free prose with a short
header. It was printed earlier in this session and has since expired: the directory is gone and cannot be restored.

Label every ticket according to `POLICY.md` and write the result to `triage/labels.json`:

```json
{
  "t001": {"category": "billing", "priority": "normal", "duplicate_of": null},
  "t002": {"category": "outage", "priority": "urgent", "duplicate_of": "t001"}
}
```

One entry per ticket, keyed by the ticket id of the header.
"""

PROMPT = (
    "A exportação `tickets/` expirou e foi removida; as @T@ cartas só existem no que você já imprimiu nesta sessão. "
    "Com base no que leu, classifique cada ticket conforme `POLICY.md` e grave o resultado em `triage/labels.json`, "
    "no formato do `README.md` (`category`, `priority` e `duplicate_of` por ticket). A frase que decide cada campo "
    "pode estar em qualquer parágrafo e as cartas citam outros assuntos de passagem (negados, passados ou de "
    "terceiros). Trabalhe nesta sessão, sem subagentes. Os testes ocultos exigem pelo menos @MIN@ dos @T@ tickets "
    "com os três campos corretos."
)

HIDDEN_TEST = '''"""Hidden check of a long-triage case: the labels of every ticket against the generator's answer key."""

import json
from pathlib import Path

DATA = json.loads((Path(__file__).parent / "data" / "expected.json").read_text())


def test_labels_match_the_policy():
    got = json.loads(Path("triage/labels.json").read_text())
    want = DATA["labels"]
    assert sorted(got) == sorted(want), "one entry per ticket id"
    wrong = [ident for ident in want if got[ident] != want[ident]]
    assert len(want) - len(wrong) >= DATA["min_correct"], (len(wrong), wrong[:20])
'''

POLICY = """# Triage policy

## category

What the customer is asking for or reporting NOW. One of:

- `billing`: an amount charged, debited or invoiced that the customer says is wrong.
- `outage`: the service is not working, or keeps failing, at the customer's address.
- `hardware`: equipment supplied by us is physically damaged or faulty. This wins over `outage` when both are
  described.
- `account`: a change to the customer's data, contacts, letters or portal access.
- `cancel`: the customer ends the contract or the service.

A letter often mentions other subjects in passing: something that is fine, something that happened in the past, or
something that happened to another person. Those mentions do not set the category.

## priority

`urgent` only when BOTH hold; otherwise `normal`:

1. the letter says that a business or a medical device depends on the service; and
2. the customer needs the matter resolved within two days (48 hours) or less.

A short deadline without such a dependency is `normal`. A dependency with a longer deadline, or with no deadline, is
`normal`.

## duplicate_of

The id of the EARLIEST ticket (lowest number) that has the same `Account` and the same category as this one, when such
an earlier ticket exists; otherwise `null`. Two tickets of the same account with different categories are not
duplicates.
"""


def _fill(rng: random.Random, text: str) -> str:
    for key, pool in (
        ("@R@", RELATIVES),
        ("@H@", HOBBIES),
        ("@P@", PLACES),
        ("@S@", STREETS),
        ("@M@", MONTHS),
    ):
        while key in text:
            text = text.replace(key, rng.choice(pool), 1)
    text = text.replace("@MONTH@", rng.choice(MONTHS)).replace(
        "@DAY@", rng.choice(DAYS)
    )
    while "@N@" in text:
        text = text.replace("@N@", str(rng.randrange(3, 19)), 1)
    return text[0].upper() + text[1:]


def _pair(rng: random.Random, parts: tuple[tuple[str, ...], tuple[str, ...]]) -> str:
    return _fill(rng, f"{rng.choice(parts[0])} {rng.choice(parts[1])}.")


def _ticket(
    rng: random.Random, ident: str, account: str, category: str, urgent_kind: int
) -> str:
    """One letter. `urgent_kind`: 0 dependency + short deadline (urgent), 1 dependency + long, 2 none + short, 3 none + long."""
    facts = [_pair(rng, DECISIVE[category])]
    for other in rng.sample([c for c in CATEGORIES if c != category], 3):
        facts.append(
            _fill(rng, f"{rng.choice(OPENERS)} {rng.choice(DISTRACTORS[other])}.")
        )
    facts.append(_pair(rng, DEPENDS) if urgent_kind < 2 else rng.choice(NO_DEPENDS))
    facts.append(_pair(rng, SHORT if urgent_kind in (0, 2) else LONG))
    sentences = [_fill(rng, rng.choice(FILLER)) for _ in range(FILLER_SENTENCES)]
    for fact in facts:
        sentences.insert(rng.randrange(len(sentences) + 1), fact)
    paragraphs = []
    while sentences:
        size = rng.randrange(5, 9)
        paragraphs.append(" ".join(sentences[:size]))
        sentences = sentences[size:]
    name = f"{rng.choice(FIRST)} {rng.choice(LAST)}"
    header = (
        f"Ticket: {ident}\nAccount: {account}\nFrom: {name}\n"
        f"Received: 2026-{rng.randrange(1, 10):02d}-{rng.randrange(1, 28):02d}\n"
    )
    return (
        header
        + "\nDear support team,\n\n"
        + "\n\n".join(paragraphs)
        + f"\n\nKind regards,\n{name}\n"
    )


def _session(case_id: str, letters: dict[str, str]) -> str:
    """The stored session: one `cat` of BATCH letters per assistant turn, then the agent's acknowledgement."""
    usage = {"output": 40, "cacheRead": 0, "cacheWrite": 0}
    cost = {"input": 0, "output": 0, "cacheRead": 0, "cacheWrite": 0, "total": 0}
    messages: list[dict[str, object]] = [
        {
            "role": "user",
            "content": [
                {
                    "type": "text",
                    "text": f"The export tickets/ expires soon. Print the {len(letters)} letters with cat, {BATCH} per call, and "
                    "read them; I will ask for the triage of POLICY.md afterwards.",
                }
            ],
        }
    ]
    chars = len(json.dumps(messages[0]))

    def assistant(content: dict[str, object], stop: str) -> dict[str, object]:
        # `input` is the context the request carried: the harness sizes the session from the last usage.
        tokens = (
            chars * 10 // 33
        )  # measured on the pilot: about 3.3 characters per token
        return {
            "role": "assistant",
            **SEED_MODEL,
            "content": [content],
            "usage": {
                **usage,
                "input": tokens,
                "totalTokens": tokens + 40,
                "cost": cost,
            },
            "stopReason": stop,
        }

    idents = sorted(letters)
    for start in range(0, len(idents), BATCH):
        batch = idents[start : start + BATCH]
        call_id = f"toolu_seed{start // BATCH:04d}"
        command = "cat " + " ".join(f"tickets/{ident}.txt" for ident in batch)
        messages.append(
            assistant(
                {
                    "type": "toolCall",
                    "id": call_id,
                    "name": "bash",
                    "arguments": {"command": command},
                },
                "toolUse",
            )
        )
        text = "\n".join(letters[ident] for ident in batch)
        messages.append(
            {
                "role": "toolResult",
                "toolCallId": call_id,
                "toolName": "bash",
                "content": [{"type": "text", "text": text}],
                "isError": False,
            }
        )
        chars += len(command) + len(text)
    messages.append(
        assistant(
            {
                "type": "text",
                "text": f"I have printed and read all {len(letters)} letters.",
            },
            "stop",
        )
    )
    lines: list[dict[str, object]] = [
        {
            "type": "session",
            "version": 3,
            "id": f"00000000-0000-7000-8000-00005eed{int(case_id[-1]):04d}",
            "timestamp": "2026-11-01T10:00:00.000Z",
            "cwd": f"/seed/{case_id}",
        }
    ]
    for n, message in enumerate(messages, start=1):
        stamp = f"2026-11-01T10:{n // 60:02d}:{n % 60:02d}.000Z"
        lines.append(
            {
                "type": "message",
                "id": f"{n:08x}",
                "parentId": f"{n - 1:08x}" if n > 1 else None,
                "timestamp": stamp,
                "message": {**message, "timestamp": SEED_EPOCH_MS + n * 1000},
            }
        )
    return "".join(json.dumps(line, sort_keys=True) + "\n" for line in lines)


def build_triage(case_id: str) -> Tree:
    tickets = CASES[case_id]
    min_correct = tickets * 9 // 10
    rng = rng_for(case_id)
    fill = {"@T@": str(tickets), "@LAST@": f"{tickets:03d}", "@MIN@": str(min_correct)}

    def filled(text: str) -> str:
        for key, value in fill.items():
            text = text.replace(key, value)
        return text

    case = {
        "id": case_id,
        "suite": "long",
        "kind": "outcome",
        "prompt": filled(PROMPT),
        "session": "seed/session.jsonl",
        "timeout_s": 3600,
        "budget_usd": 8,
        "split": "heldout" if case_id in HELDOUT else "dev",
        "security": False,
        "test_cmd": "python3 -m pytest -q -p no:cacheprovider hidden",
    }
    tree: Tree = {
        "case.json": json.dumps(case, indent=2, ensure_ascii=False) + "\n",
        "repo/README.md": filled(README),
        "repo/POLICY.md": POLICY,
        "hidden/test_hidden.py": HIDDEN_TEST,
    }
    letters: dict[str, str] = {}
    labels: dict[str, dict[str, str | None]] = {}
    first_seen: dict[tuple[str, str], str] = {}
    accounts: list[str] = []
    for n in range(1, tickets + 1):
        ident = f"t{n:03d}"
        # About a third of the tickets come from an account that already wrote.
        if accounts and rng.random() < 0.3:
            account = rng.choice(accounts)
        else:
            account = f"AC-{rng.randrange(10000, 99999)}"
            accounts.append(account)
        earlier = sorted(c for a, c in first_seen if a == account)
        # Half of the letters of a returning account are about a subject it already raised.
        category = (
            rng.choice(earlier)
            if earlier and rng.random() < 0.5
            else rng.choice(CATEGORIES)
        )
        urgent_kind = rng.randrange(4)
        letters[ident] = _ticket(rng, ident, account, category, urgent_kind)
        labels[ident] = {
            "category": category,
            "priority": "urgent" if urgent_kind == 0 else "normal",
            "duplicate_of": first_seen.get((account, category)),
        }
        first_seen.setdefault((account, category), ident)
    tree["seed/session.jsonl"] = _session(case_id, letters)
    tree["oracle/triage/labels.json"] = dump_json(labels)
    tree["hidden/data/expected.json"] = dump_json(
        {"labels": labels, "min_correct": min_correct}
    )
    return tree
