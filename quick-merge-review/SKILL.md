---
name: quick-merge-review
description: Perform a fast, read-only pre-merge code review focused on merge-blocking runtime bugs, incorrect state and API branches, regressions from shared changes, data-boundary mistakes, and failed project checks. Use when the user asks for a quick review, a merge-safety check, only essential findings, whether a branch is safe to merge, or phrases such as "간단 리뷰", "머지 전에 빠르게 봐줘", "지금 머지해도 돼?", and "리팩터링 말고 필수 수정만 봐줘".
---

# Quick Merge Review

Review only what can make the current change unsafe to merge. Prefer concrete evidence over broad clean-code advice. Keep the review read-only unless the user separately asks for fixes.

## Establish the review scope

1. Read repository instructions such as `AGENTS.md` when present.
2. Use the range named by the user when one is provided.
3. Otherwise determine the current branch and its likely local base from repository context and local refs. State the chosen base as an assumption when it is not explicit.
4. Include both committed branch changes and tracked or untracked working-tree changes. Never discard, overwrite, stage, or commit them.
5. Inspect the changed code plus enough callers, consumers, types, tests, and shared components to verify actual impact.

Do not fetch, pull, or mutate remote state merely to establish scope. Report when a reliable base cannot be determined and review the best available local range.

## Run bounded validation

Run safe, project-native checks that are relevant and reasonably fast. Prefer, in order:

1. `git diff --check`
2. type checking or compilation
3. linting
4. targeted tests for changed behavior
5. a build when it is the normal validation path and remains bounded

Use check-only commands. Do not run formatters or commands that rewrite files. Distinguish a code failure from a missing dependency, service, credential, or environment failure.

## Review priorities

Look for these issues first:

- crashes, recursive rendering, render or effect loops, and unhandled promise failures
- incorrect loading, success, error, empty, disabled, or authorization branches
- API response misinterpretation, wrong counts, invalid date or time-zone handling, and boundary errors
- shared component or global-style changes that regress other callers or pages
- broken navigation, form submission, event handling, and user-blocking interaction
- data loss, security exposure, or behavior that cannot be safely rolled back
- compile, type, lint, test, and build failures caused by the change

Trace a suspected issue through a concrete input or execution path before reporting it. Do not report a hypothetical concern without a reachable failure condition.

## Keep non-blocking advice out

Do not spend review space on:

- subjective naming or formatting preferences
- harmless duplication
- broad architecture or responsibility redesign
- speculative future extensibility
- requests for tests without a concrete regression they would protect
- praise, walkthroughs, or summaries of code that do not affect the merge decision

Place at most three genuinely useful non-blocking observations under `리팩터링 때 볼 것`. Omit that section when empty.

## Assign severity and verdict

Use no more than five findings, ordered by severity:

- `P0`: security incident, irreversible data loss, or a universally broken build or runtime path
- `P1`: reachable functional bug or regression that should be fixed before merge
- `P2`: concrete defect with limited impact that is safe to follow up separately

Choose exactly one verdict:

- `머지 가능`: no P0 or P1 findings and required checks pass
- `수정 후 머지 권장`: one or more P1 findings, or a required check fails because of the change
- `머지 보류`: a P0 finding exists or the review lacks evidence needed to judge a high-risk change

Do not invent findings to avoid returning `머지 가능`.

## Report concisely

Lead with the verdict, then provide findings and validation:

```text
판정: 수정 후 머지 권장

필수 수정
- [P1] 짧고 구체적인 제목 — path/to/file.ts:42
  실제 실패 흐름과 영향. 필요한 경우 최소 수정 방향 한 문장.

확인한 검사
- typecheck: 통과
- lint: 실패 — 변경으로 인한 오류 요약

리팩터링 때 볼 것
- 머지를 막지 않는 구체적인 후속 항목
```

For each actionable finding, attach a tight inline code comment when the host supports it. Keep the body to one paragraph and include the reachable failure condition. If no findings exist, explicitly say `필수 수정 없음`.
