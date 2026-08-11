# Redesign an Existing Product

Use this workflow when a working application or website already exists and the user wants a focused design improvement or a full redesign.

## Inspect before designing

Read the relevant code, routes, components, styles, content, API calls, and project constraints. Treat the current frontend as evidence for:

- functions and user capabilities that must remain;
- real content and data relationships;
- API, framework, and platform constraints;
- existing states and edge cases.

Do not treat its layout, visual hierarchy, navigation, or interaction model as authoritative.

## Reconstruct the product

Assess whether the current experience makes the primary task obvious and efficient. Review hierarchy by importance and frequency, navigation and back behavior, task continuity, feedback states, desktop and mobile structures, accessibility, click targets, and the consistency of typography, color, spacing, components, and motion.

Reuse an existing pattern only when it already supports the intended user task and meets good product practice. Otherwise extract the must-preserve capabilities, reconstruct the user's task flow, and design a new information architecture independently.

Write or update `DESIGN.md` with:

- the user goal and primary task;
- must-preserve functions, content, interfaces, and constraints;
- diagnosed structural problems and their product consequences;
- revised information hierarchy and end-to-end flow;
- key screens with compact ASCII wireframes;
- responsive rules and all meaningful interface states;
- visual tokens and a justified signature element;
- implementation boundaries and asset requirements.

Default to one strong redesign direction. If two genuinely different architectures are both defensible, compare them in text and ask the user to choose before generating imagery.

## Generate an independent design-image set

Use the current UI only as evidence. Do not edit an existing screenshot or use it as the visual foundation. Design a fresh interface from the product requirements and the revised `DESIGN.md`.

Choose the smallest set of images that explains the redesigned flow and ask for confirmation before calling `lychee-image`. For web applications, generate the most important pages as separate images so each layout remains readable. For mobile applications, one image may contain up to two related screens or states; add another only when it carries an essential part of the flow. Save every returned path in `DESIGN.md`, present the set for approval, and revise the document before any necessary regeneration.

## Implement after approval

After the user approves the design images:

- generate only the custom imagery required by the approved design;
- preserve core functions, APIs, content, and data behavior;
- implement the new hierarchy, flow, components, states, and responsive rules in code;
- avoid broad unrelated refactors;
- derive code decisions from `DESIGN.md` rather than improvising a second design during implementation.

Verify with the project's build, type, lint, and static checks. Do not run browser automation, screenshot comparison, or self-directed visual validation. Report what changed in plain language and identify any constraint that prevented the approved design from being implemented exactly.
