---
name: higiene-comentarios-codigo
description: "Trigger: write code, modify code, refactor, fix bug, migrate, clean comments, remove comments, review PR, audit comments, coding style rules for agents. Strict, safe comment hygiene: zero noise comments, never delete critical constraints blindly."
license: Apache-2.0
metadata:
  author: facundogayoso
  version: "1.0"
---

## Activation Contract

Apply whenever you write, edit, refactor, review, or audit source code, or author agent rules (AGENTS.md, CLAUDE.md, .cursorrules). Goal: remove comments that bias future agents without erasing constraints that tests or types do not cover.

## Hard Rules

- Zero comments by default. Never describe WHAT code does; rename or extract a well-named function instead.
- Prefer code over text: express constraints as types, signatures, assertions, tests, or lint rules when possible.
- A comment is allowed only if it matches the whitelist:
  1. External contract / public API docs (JSDoc, ApexDoc, docstrings) consumed by others.
  2. Third-party bug or limitation workaround, with a verifiable reference (issue, URL, version) and a removal condition.
  3. Non-obvious business, platform, or performance constraint a mocked unit test would not catch (governor limits, init order, regulatory rules).
  4. Deliberate counter-intuitive decision that avoids a known failure.
- Never delete blindly: no regex or bulk comment removal.
- No orphan comments: every behavior change requires checking adjacent comments.
- Never copy a workaround comment (timers, arbitrary retries, emergency flags) elsewhere without confirming the root cause still exists.
- Keep allowed comments short and factual; no long persuasive justifications.
- Tie-breaker: when unsure whether a comment protects something, KEEP it and report it.

## Decision Gates

| Comment found or proposed | Action |
| --- | --- |
| Restates the code, commented-out dead code, decorative separator, history note | Delete silently |
| Describes a validation, type, or invariant that code/tests can express | Convert to code or test, then delete |
| Whitelisted and still accurate | Keep untouched |
| Whitelisted but outdated by your change | Rewrite to match new behavior |
| Not whitelisted and outdated | Delete |
| Critical warning you cannot verify is still valid | Keep; list it in the final report |

## Execution Steps

1. New code: before writing any comment, match it to a whitelist item; if none, do not write it.
2. Modified code: for every touched function, read comments inside and directly above it, check they still describe the new behavior, then apply the gates.
3. Audit/cleanup: classify each comment with the gates before touching it; use `references/examples.md` for gray zones.
4. Do not stop mid-task to ask about comments. Batch doubts into the final report.

## Output Contract

Before delivering, confirm:
- No new comment describes what a line or block does.
- Every new comment is whitelisted and explains an external WHY.
- No comment near edited code contradicts the new logic.
- No critical warning was removed without test coverage or a report.

When any comment was kept for uncertainty or a critical one was removed, end the reply with a `Comments to review` list: `path:line — reason`. Omit the list when empty.

## References

- `references/examples.md` — keep / delete / convert examples for Apex, LWC, and JS.
