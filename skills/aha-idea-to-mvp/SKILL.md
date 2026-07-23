---
name: aha-idea-to-mvp
description: "Turn a user's rough product or app idea into a usable MVP through a short, beginner-friendly conversation, then build and verify it after confirmation. Use when the user wants to create a new app, web tool, interactive page, game, or AI product but has not fully described the audience, main action, result, or MVP scope. Skip this skill for clear edits to an existing product. Use $aha-brainstorming first when the user wants to explore several possible product directions."
---

# Aha Idea to MVP

Clarify the user's early idea until there is enough information to build an MVP, then complete one usable core flow. Keep the conversation short and own the technical decisions.

## Understand the Idea

Read the user's request, the current conversation, and directly relevant workspace files. Restate your understanding in one or two sentences, then ask only the question that most affects the product direction.

When the conversation contains a confirmed Idea Card from `$aha-brainstorming`, treat its audience, purpose, and core experience as settled. Start from that card and ask only for missing MVP decisions. Reopen an agreed point only when the user's new request conflicts with it.

Do not ask for information that is already clear. Do not present a full questionnaire at once.

## Ask One Question at a Time

Choose the next question based on what is still missing. Usually work through these topics as needed:

- Identify who will use the product and in what situation.
- Identify the single most important thing they should accomplish after opening it.
- Identify what they provide and what result they receive.
- Ask about data storage, AI behavior, must-have features, or visual references only when the answer changes the MVP.

Ask one question per message. Prefer two to four plain-language choices, include a recommendation with a short reason, and allow the user to answer freely.

Use product language. Do not ask the user to choose frameworks, storage technologies, APIs, state management, or file structures.

If the user has no product direction yet or wants to compare several ideas, use `$aha-brainstorming` first. Return to this workflow after they choose a direction.

## Stop Asking

Stop when you can state who uses the product, in what situation, what they do, and what result they get. Decide any remaining details yourself when they can be changed later without reworking the product.

If the user says "you decide" or "just build it," record reasonable assumptions and continue without repeated questions.

## Resolve the Delivery Path

Before proposing the MVP, privately map each core user-facing result to the data, content, assets, and platform capabilities it needs. Check whether those inputs are present, trustworthy enough for the intended use, and available through the workspace or platform-provided tools.

Keep this reasoning internal when a sound path already exists. Do not make the user approve technical choices that you can resolve yourself.

If something is missing, first look for a safe path that still meets the user's goal. You may gather or structure information with available tools, narrow the first version to supported inputs, or let the user import the needed material.

Do not present model memory, invented facts, placeholder content, sample records, or generic fallback text as real product data. A table or interface without the data required for the core result does not complete the feature.

If no reliable path remains, tell the user exactly what is missing and ask for the smallest useful help, such as a file, source, example, or scope choice. Explain what that input will unlock and offer an alternative that can be completed with the current materials. Describe the next action in product terms and do not name the internal review process.

## Propose the MVP

Present a short proposal that states:

- Who the product helps and what it helps them accomplish.
- One complete user flow.
- What the first version includes.
- What will wait for a later version.
- How the user can tell that the MVP works.

Write for a non-technical user. Leave out component breakdowns, data fields, and engineering tasks. Wait for confirmation by default. If the user has already authorized you to proceed, show the proposal and continue.

## Build and Deliver

After confirmation, build the MVP directly:

- Reuse existing workspace code, styles, and assets first.
- Build a usable version around the confirmed core flow without expanding the scope.
- Decide implementation details that do not change the product direction.
- Follow the platform, safety, data, and verification rules in the workspace `AGENTS.md`. Workspace rules and user instructions take precedence if they conflict with this skill.
- Check the build and review the core flow using the non-visual methods allowed by the workspace, then explain what was made, how to use it, where data is stored, and which features remain outside the MVP.

After delivering the MVP, use `$aha-iterate-product` for vague feedback, competing improvements, or next-step selection. Handle precise follow-up edits directly.
