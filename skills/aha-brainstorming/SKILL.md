---
name: aha-brainstorming
description: "Help a beginner explore product ideas, compare distinct directions, and choose one idea to develop. Use when the user has no clear product direction, has a broad topic but does not know what to make, asks for ideas or alternatives, or wants to compare several possible product concepts. Skip this skill when the user already has a clear idea that can move into MVP definition, or when they request a specific edit to an existing product."
---

# Aha Brainstorming

<!-- Adapted from obra/superpowers brainstorming under the MIT License. -->

Turn an early interest or uncertain product idea into one direction the user wants to pursue. Keep the exchange conversational and do not start implementation during this workflow.

## Explore the Starting Point

Read the user's request, the current conversation, and directly relevant workspace files. Restate your understanding briefly, then identify what the user has not decided yet.

If the idea contains several independent products, help the user choose one part to explore first. Do not refine an oversized idea as a single product.

## Ask One Question at a Time

Ask only the next question that would open useful directions. Focus on the people involved, the situation, what feels difficult or unsatisfying today, the change the user wants, and any real constraints.

Prefer two to four plain-language choices when they make the question easier to answer. Allow a free response as well. Do not ask several questions in one message, and do not make the user complete a questionnaire.

Stop asking once you can propose meaningfully different product directions.

## Explore Directions

Present two to four distinct ideas. Lead with your recommendation and explain why it fits what the user said.

For each direction, state briefly:

- Who it helps.
- What the user mainly does.
- What result they get.
- Why this direction may be worth pursuing.

Make the choices different in purpose or core experience. Do not disguise minor feature, style, or naming changes as separate directions.

## Let the User Shape the Choice

Let the user choose one direction, combine parts of several directions, reject options, or ask for another round.

If none fit, ask what felt wrong before generating more ideas. Use that answer to change the next set rather than renaming the previous options.

When the user leans toward one direction, ask only the questions needed to remove any remaining product-level split. Leave feature lists, data choices, and implementation details for the MVP workflow.

## Confirm the Idea

Summarize the selected direction in a short Idea Card:

```md
Product idea:

Who it is for:

Problem or desire:

Core experience:

Why this direction:
```

Ask the user to confirm or adjust the card. Brainstorming ends when the user chooses a direction and the idea can be explained through its audience, purpose, and core experience.

## Hand Off to MVP

After confirmation, pass the Idea Card to `$aha-idea-to-mvp` as the agreed product direction. Treat its audience, purpose, and core experience as settled so the next workflow does not ask the user to confirm them again.

Do not write code, scaffold a project, create an implementation plan, or expand into technical design during this skill.
