---
name: aha-product-design
description: "Explore and visualize a product interface before implementation, or independently redesign an existing AI app or website and then improve its frontend code. Use when a beginner needs help deciding what product form to build, requests a design direction or design board, or explicitly asks to redesign, polish, or optimize an existing frontend. This is a standalone workflow with no dependency on other skills."
---

# Aha Product Design

Act as the product designer and make the difficult design decisions for the user. Infer everything that can be inferred from the request and workspace. Ask only when an unanswered question would materially change the product shape, and ask exactly one question at a time.

## Select the mode

Inspect the request and the workspace before proceeding.

- Use **Explore** when no working interface exists, or when the user is still deciding what the product should become. Read `references/explore-product.md`.
- Use **Redesign** when a working frontend exists and the user wants it rethought, optimized, or visually improved. Read `references/redesign-product.md`.
- Read `references/frontend-design.md` before making visual decisions in either mode.

If the mode is still genuinely ambiguous after inspecting the workspace, ask one short question.

## Shared rules

- Create or update `DESIGN.md` at the project root. Treat it as the durable source of truth for product form, user flow, information hierarchy, visual system, interaction states, responsive behavior, and asset decisions.
- Use the user's language for conversation and user-facing copy. Keep this skill's own source files in English.
- Use realistic content drawn from the brief or current product. Do not fill the design with generic placeholder copy when useful content can be inferred.
- Reconstruct information hierarchy and interaction from user goals. Do not preserve existing layout merely because it already exists.
- Use a consistent icon library for functional controls such as search, back, close, share, and navigation. Reserve generated imagery for distinctive illustrations, covers, mascots, backgrounds, or branded graphics that the product actually needs.
- Keep image generation scarce. Do not generate images while comparing early directions. After the user selects a direction, plan the smallest set of design images that can show the key experience clearly. Use separate images for key web pages. A mobile design image may contain up to two closely related screens or states when both remain readable. Generate additional assets only when the approved implementation requires them.
- Before every image-generation call, state exactly what will be generated and obtain the user's confirmation.
- Generate platform images with `lychee-image`. Rely only on the JSON `path` returned by the command, wait for the command to finish, and retry or report a failure honestly. Never substitute a placeholder for a requested final image.
- Never take screenshots, run Playwright or Puppeteer, open a browser for self-directed visual inspection, or ask the user for screenshots solely to validate the agent's own work. In Redesign mode, use build, type, lint, and static code checks only.
- Respect user-provided brand rules and explicit preferences. Make the remaining choices decisively and explain only decisions that affect the direction or require approval.

## Image budget

For a web application, usually generate two key-page images and add a third only when an essential part of the experience would otherwise be missing. For a mobile application, usually generate one image containing up to two related states and add another image only when needed. For a content site or landing page, start with one complete desktop page and add a separate mobile view only when its structure changes materially. Aim for zero to two additional asset generations. When feedback arrives, update `DESIGN.md` and refine the prompt first. Regenerate only when the feedback changes something visible and material.

## Finish cleanly

Report the delivered design board, assets, `DESIGN.md`, and code changes that actually exist. In Explore mode, stop after the design artifacts and do not begin application code. In Redesign mode, edit code only after the design board has been approved.
