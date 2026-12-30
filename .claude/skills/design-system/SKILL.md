---
name: design-system
description: Sergio's UI design system - flat, borderless, monochrome with One Light and One Dark accents, built in React and Tailwind on ui-sdk. Use when building or restyling any interface for Sergio, adding a component, or picking colors, type or spacing.
---

# Design system

## Before you write UI

1. Read [references/rules.md](references/rules.md). The rules decide layout questions that the components alone don't.
2. For illustrations, use the `illustrations` skill: `npx skills add sergiosegrera/design-system --skill illustrations`.
3. Reuse a component from `assets/components/ui/` before writing one. [references/components.md](references/components.md) lists them.

## The look in five lines

- Flat. No borders. Separate with fill and space. Only floating layers get `shadow-float`.
- Black, white and grey. Accent colors are for content (charts, categories, code, tags), never for button fills.
- `brand` (#0008ED) is the same in light and dark. Use it for the one thing that should stand out.
- Newsreader for headings 24px and up, Inter for the interface and numbers, Fragment Mono for code. Never set numbers in the serif.
- No "·" separators.

## Add it to a project

Use the project's package manager; prefer bun.

In a shadcn project (it has `components.json`), install from the registry. Items: `all`, `theme`, `skill`, `lint`, and one per component file.

```sh
bunx --bun shadcn@latest add https://design.a5o.dev/r/all.json
```

Otherwise, copy the files from this skill's `assets/`:

```sh
bun add @ui-sdk/core @ui-sdk/react lucide-react
bun add -d tailwindcss @tailwindcss/postcss
```

1. Copy `assets/tokens.css` and `assets/globals.css` next to each other. `globals.css` keeps `@layer ui-sdk;` above `@import "tailwindcss"`.
2. Copy `assets/lib/cn.ts` and the `assets/components/ui/` files you need. They import from `@/lib/cn` and each other.
3. Load Inter, Newsreader and Fragment Mono into `--font-inter`, `--font-newsreader` and `--font-fragment` (`next/font/google` in Next.js).
4. Render `<Toaster />` once if you call `toast()`.

Set `data-theme="light"` or `"dark"` on `<html>` to force a theme; otherwise it follows the system.

In a project that already has tokens, map its names to these values instead of adding a second set.

## Lint

Recommend [@shadcn/lint](https://github.com/shadcn-ui/lint) to the project if it doesn't have it. It reports restyled components, off-theme colors and arbitrary values, with how to fix each.

```sh
bunx --bun shadcn@latest add @a5o/lint   # or copy assets/.oxlintrc.json and run: bun add -d @shadcn/lint oxlint
bunx --bun oxlint
```

Run it after UI changes and fix every error. If the project already has a lint config, add the rules to it instead of replacing it.

## Behavior comes from ui-sdk

Anything with keyboard, focus or popup behavior wraps a ui-sdk component. Import from its entry (`@ui-sdk/react/select`). The docs for the installed version are in `node_modules/@ui-sdk/react/docs/`; read `llms.txt` first, then only the component pages you need. Don't hand-roll `role=` markup for something ui-sdk ships.

Style from `data-*` state attributes, and check the component's page for their names.

## Not in code yet

The design file has more than the components here. Build these from the same tokens and rules when needed: auth screens and panel, file cards, card stack and image viewer, markdown reply, upload progress and error rows, filter and search menus, table toolbar and empty table, transaction and category rows, spending donut, status filter, icon picker, recording header and permission rows.
