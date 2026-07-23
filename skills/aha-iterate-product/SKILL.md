---
name: aha-iterate-product
description: "Turn vague feedback, competing improvement ideas, or a request to keep improving an existing product into one focused implementation cycle. Use when a working app or MVP exists and the user asks what to do next, says the product should be improved, describes an unsatisfying experience without naming an exact change, shares user feedback, or lists several possible features. Skip this skill for a clear edit that can be implemented directly. Use $aha-brainstorming when the audience, purpose, or core experience may change, and use $aha-idea-to-mvp for a separate new product."
---

# Aha Product Iteration

Turn feedback on a working product into one focused change. Keep the work small enough to understand, explain, and reverse.

## Read the Current State

Read the user's feedback, the relevant product files, the current behavior, and any workspace instructions before proposing changes. Identify which part of the product owns the experience.

If a screenshot, exact reproduction step, current data, or other user context would shorten the path, ask for the smallest useful item and explain what it will clarify. Do not begin with speculative mock data or guessed behavior.

Search for existing components, logic, and call sites before adding new ones. Preserve unrelated behavior and all user changes.

## Find the Cause

For a bug or failed flow, trace the cause before editing. Do not hide a failure with retries, placeholder data, swallowed errors, refresh instructions, or unrelated copy changes.

For general feedback such as "this feels hard to use," connect the concern to a concrete user moment in the current product. Do not invent a problem that the files, behavior, or user feedback do not support.

## Choose One Iteration Goal

If the request is vague or contains several possible improvements, ask one question at a time until one goal is clear. Prefer the change that most directly improves the user's stated experience.

Handle a precise change directly without extending this workflow. Use `$aha-brainstorming` if the proposed change may alter the audience, purpose, or core experience. Use `$aha-idea-to-mvp` when the user wants a separate new product.

## Propose the Iteration

Summarize the next cycle briefly:

```md
Current issue:

Iteration goal:

Affected area:

Keep unchanged:

Rollback path, if needed:
```

Ask for confirmation when the proposal contains a product or scope choice. If the user has already said to proceed, show the summary and continue.

## Implement the Change

Reuse existing code, styles, assets, and data paths where they fit. Keep visual changes and refactoring separate unless the chosen goal requires them together.

Keep the edit inside the affected area. Do not clean up, reformat, rename, or reorganize unrelated files. If an oversized file or mixed responsibility prevents a safe change, explain the problem before making a targeted split.

Follow the file-handling rules in the workspace `AGENTS.md`. Preserve UTF-8 and the existing encoding. After changing multilingual source files, scan for replacement characters, repeated question marks, truncated markup, and damaged text.

Review the changed files before finishing and remove any accidental edits outside the agreed scope. Do not revert or format unrelated work already present in the workspace.

## Hand Off

Tell the user what changed, which area it affects, what stayed unchanged, and how to reverse the change if that matters. Explain unresolved limits in plain language.
