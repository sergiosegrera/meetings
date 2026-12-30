# Rules

## Color

- **Use black, white and grey for the interface.** Add color only when it tells the reader something.
- **Use brand blue for what should stand out.** Use it for one thing on a screen. It is the same blue in light and dark. In dark mode use it as a fill with white on it, not as text.
- **Use light blue for focus and selection.** A thin accent-blue ring around the focused control, and a soft accent-blue fill behind selected text.
- **Use accent colors for content only.** One Light and One Dark Darker, for charts, categories, code and tags. Not for buttons or control backgrounds, except a light tint on status tags and filters, and the focus ring.

## Type

- **Newsreader for headings of 24px and up.** Inter for the interface and numbers, Fragment Mono for code, paths, IDs and keys.
- **Size of paragraphs and descriptions.** Paragraphs and descriptions are 12 on a 20px line (text-xs leading-5). Titles above them are 12 medium and section headings 14.
- **Size of controls, timestamps and badges.** Controls are 14, or 12 when small. Timestamps, badges and keys are 12.
- **Do not use 10px for anything people need to read.** Keep 10 (text-xxs) for tiny decorative text.
- **Use tabular figures for numbers.** Money, counts, dates and times use tabular figures with a little extra letter spacing.

## Spacing

- **Use a 4px grid.** Every gap and padding is 2, 4, 8, 12, 16, 24 or 32. 2 is only for stacked list rows.
- **Put less space inside a group than around it.** This shows which things belong together.
- **Keep the same height in every state.** Loading, done and failed take the same space, so nothing below them moves.
- **Line up icons and text with the card padding.** Do this on both sides of the card.
- **Use four corner sizes.** 4 for checkboxes and keys. 8 for controls and blocks inside content. 12 for cards, menus and dialogs. Full for circles and switches.
- **Use one filled container per block.** A code block or card is a single rounded fill. Data tables fill only the header.
- **Do not add a gap between a title and its detail.** Line height separates them.
- **Use fixed heights.** Controls are 32 by default, 28 when small and 36 when large. Small buttons and chips can be 24. File rows are 56.
- **Do not use borders.** Separate with fill and space.
- **Add shadows to floating layers only.** Menus, dialogs and toasts get one light shadow. Cards, rows and tables stay flat.

## Touch

- **Make tap targets 44px.** On touch screens, small controls take taps across at least 44px without looking bigger (touch-target). Stacked rows and grids grow instead, so their targets do not overlap.

## Gestures

- **Support two-finger swipes on anything you can swipe away.** Swipe it the way it leaves. Content that can still scroll that way scrolls first. Every swipe has a click or key that does the same.
- **Draw handles as a small bar.** 4 by 32px, with a larger area to hit, and only that area is clickable.

## Width

- **Pass fill when a component should take the full width.** Components keep a readable width by default. In a panel, column or pane that should be filled, pass fill. Do not override the cap with a class.

## Pointer

- **Show a pointer on anything clickable.** Options, menu items, tabs and labelled choices as much as buttons and links. Disabled ones do not.

## Sheets

- **Do not show the bottom end of a bottom sheet.** It sits flush with the bottom edge, rounds only its top corners and carries on below, even when dragged up.

## Tooltips

- **Show tooltips when a control is held on touch screens.** Hovering shows a tip with a mouse. On a touch screen, holding the control shows it without pressing.

## States

- **Keep a control selected while it is open.** A select, menu or popover trigger keeps a selected fill for as long as what it opened is showing.

## Motion

- **Animate things from where they come from.** Popups grow from their trigger, toasts rise from the edge, and a selection slides to the new choice. Do not animate for decoration.
- **Keep animations short and ease them out.** 150ms for popups, 200ms for things that move or resize, 300ms for toasts.
- **Animate with CSS only.** Transition from ui-sdk's data-starting-style and data-ending-style. No animation library.
- **Turn off movement for reduced motion.** Do this when the person asks for less motion.

## Sound

- **Keep sound off by default.** Give people a switch and remember the answer. Nothing may depend on hearing it.
- **Only play sounds after an action.** Clicks, choices and results, and a very faint tick when the pointer moves between choices in a list. Never typing, scrolling or something merely appearing.
- **Keep sounds quiet and short.** Under a third of a second. One sound per action.

## Editing

- **When to edit in place.** One short value already on screen, easy to undo, that saves by itself.
- **When to use an input field.** Creating something new, filling several values, needing a label or help text, or when a mistake is costly.
- **Keep the same box while editing.** Hover shows a fill. Click selects the text, and a tap on touch places the cursor. Enter or clicking away saves, Escape cancels. An empty name goes back to the default.

## Scrolling

- **Do not show native scrollbars.** A thin thumb appears only while scrolling or pointing at the area.
- **Fade the edge when there is more content.** A 32px fade on the edge with content past it, made by masking the content.
