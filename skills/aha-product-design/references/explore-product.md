# Explore a Product Before Implementation

Use this workflow when the user has an idea, need, or rough concept but no established interface.

## Establish the brief

Infer the audience, core problem, primary task, available content or data, likely device context, and meaningful constraints from the request and workspace. Make a reasonable assumption when it is reversible. Ask one question only when different answers would produce fundamentally different products.

## Write three product forms

Create or update `DESIGN.md` with exactly three clearly different product forms. They must differ in product structure or interaction model, not merely in color or styling. For each form include:

- a plain-language concept;
- the main user journey;
- the key screens or areas;
- a compact ASCII wireframe;
- why it fits this user and problem;
- the main trade-off.

Do not generate images at this stage. Present a concise comparison and recommend one form with a concrete reason. Let the user choose one form or combine specific parts.

## Resolve the chosen direction

Update `DESIGN.md` after the user chooses. Define:

- the product promise and single primary task;
- navigation and end-to-end task flow;
- information hierarchy for each key screen;
- loading, empty, error, success, and permission states;
- desktop and mobile behavior;
- color, typography, spacing, component language, motion, and the signature element;
- real interface copy and content examples;
- assets that are essential, optional, or unnecessary.

Check the direction against `frontend-design.md`. Remove generic AI-design defaults and decorative elements that do not support the subject.

## Generate the minimum design-image set

Identify the fewest images needed to evaluate the chosen product form. Describe the planned set and ask for confirmation before calling `lychee-image`.

- For a web application, select the two or three pages that best explain the product and generate each key page as a separate image. Preserve enough resolution for the layout, content, and interactions to be judged. Do not compress the entrance, action, and result into one crowded montage.
- For a mobile application, one image may contain up to two closely related screens or states. Use another image only when the remaining key flow cannot be evaluated clearly.
- For a content site or landing page, begin with one complete desktop page. Generate a separate mobile view only when the responsive structure is a meaningful design decision.

Before each generation, state which page or states the image will show. Save every returned image path in `DESIGN.md`. Ask the user whether the direction is accepted. If feedback is specific, update `DESIGN.md` and the prompt first, then regenerate only the affected image when needed.

## Produce final assets and stop

After the board is accepted, generate only the custom assets required to realize it. Use an icon library for functional icons. Record every asset path and intended usage in `DESIGN.md`.

Deliver `DESIGN.md`, the approved design images, and required assets. Do not write application code in Explore mode.
