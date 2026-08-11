# Product Interface Design Standard

Use this standard to make product decisions that are specific, coherent, and usable. Let the user's goal and the subject matter determine the interface instead of applying a familiar visual template.

## Start from the user task

Define the audience, the situation that brings them to the product, the single most important task, and the result they expect. When the brief is incomplete, infer these from the available context and record the assumptions in `DESIGN.md`.

Use the product's real language, content, data, and constraints. Choose metaphors and visual cues from the subject itself only when they improve recognition or meaning.

## Build the information hierarchy

- Make the primary task recognizable within the opening view.
- Order information by decision importance and frequency of use.
- Keep navigation, back behavior, and transitions predictable across the full task.
- Group related content with spacing and structure before adding containers or decoration.
- Use labels, dividers, badges, and numbering only when they communicate a real relationship or state.
- Design loading, empty, error, success, permission, and long-running states as part of the flow.
- Reduce secondary actions until the main path is easy to scan.

## Define a visual language

Create a compact system before generating design images or editing code:

- **Color:** four to six named colors with hex values and explicit roles. Ensure readable contrast.
- **Typography:** assign display, body, and utility roles as needed. Define scale, weight, line height, line length, and spacing.
- **Spacing and shape:** define a small spacing rhythm, corner-radius logic, borders, elevation, and component density.
- **Layout:** explain key page structures with short prose and ASCII wireframes.
- **Signature element:** choose one memorable device that expresses the product's subject or behavior and supports the primary task.

Avoid unexplained visual fashions, generic gradients, decorative cards around every section, excessive pills, and multiple competing accents. Concentrate visual character in the signature element and keep the surrounding system disciplined.

## Design interaction deliberately

Use motion to clarify change, hierarchy, progress, or direct manipulation. Prefer one coherent motion pattern over scattered animation. Respect reduced-motion settings and keep essential actions usable without animation.

Use a consistent icon library for functional controls. Make click and touch targets appropriate to the device. Provide visible keyboard focus and clear selected, disabled, hover, pressed, and loading states.

Treat desktop and mobile as related layouts with different constraints. Reorder, collapse, or relocate interface regions when the task requires it; simple scaling is rarely sufficient.

## Write useful interface copy

Use terms the user recognizes. Name actions by their outcome and keep the same name throughout the flow. Give labels, examples, helper text, and controls one clear responsibility each.

Errors should explain what happened and the next available action. Empty states should show how to begin. Success feedback should confirm the result without interrupting the next task.

## Review the direction

Before generating images or implementing code, check that:

- the design solves the stated task with the real content;
- its hierarchy remains understandable without decoration;
- its memorable choices are connected to this product;
- key states and responsive behavior are defined;
- another unrelated product could not reuse the direction unchanged;
- every generated image and custom asset has a specific decision or implementation purpose.

Revise `DESIGN.md` when any check fails. Validate implementation through build, type, lint, and static code checks. Do not use screenshots, browser automation, or self-directed visual inspection.
