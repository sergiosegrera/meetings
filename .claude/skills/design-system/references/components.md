# Components

All are in `assets/components/ui/`.

| File | Components |
| --- | --- |
| `book.tsx` | `Book` (`default` or `simple`, any house color, `textured`) |
| `button.tsx` | `Button` (variants primary, secondary, ghost, destructive, link, brand; sizes xs, sm, md, lg, icon; `loading`, `disabled`), `buttonClass`, `Kbd` |
| `form.tsx` | `Field`, `Input`, `Textarea`, `Checkbox`, `CheckCircle`, `RadioGroup`, `Switch`, `Select`, `AsyncSelect` (searches through `load`), `SegmentedControl`, `SearchField`, `CodeInput`, `InlineEdit` |
| `consent.tsx` | `CookieConsent` card and `useConsent`, which remembers the answer |
| `date.tsx` | `Calendar` (single or `range`), `DateInput` |
| `feedback.tsx` | `Note`, `Toaster` and `toast`, `Spinner`, `ProgressBar`, `Skeleton`, `Empty`, `Illustration` |
| `nav.tsx` | `TabBar`, `Pager`, `Breadcrumbs`, `TopNav`, `FileTree`, `SidebarItem`, `SidebarSection` (a titled, optionally collapsible group), `BottomNav` |
| `overlay.tsx` | `Hint` (tooltip), `ActionMenu`, `ConfirmDialog`, `SideDrawer`, `BottomSheet`, `CommandPalette`, `AsyncCommandPalette` (searches through `load`), `ColorPicker` |
| `scroll-area.tsx` | `ScrollArea` with edge fades |
| `data.tsx` | `Avatar`, `Chip`, `StatusTag`, `Collapsible`, `StatCard`, `Timeline`, `DetailList`, `ActionItem` |
| `filter-chip.tsx` | `FilterChip`, a filter in use with a remove button |
| `dnd.tsx` | `SortableList`, `Board` on dnd kit; `SortableItem` and `DropList` to build others |
| `data-table.tsx` | `DataTable` on TanStack Table (sorting, selection, `search`, `filters` menu with chips; define columns with `columnHelper`) |
| `chart.tsx` | `Chart` (any Flint chart spec, in the house theme), `ChartCard`, `BarChart`, `LineChart`, `WaterfallChart`, `BumpChart` |
| `sparkline.tsx` | `Sparkline`, a small inline trend line |
| `chat.tsx` | `MessageBubble`, `TypingIndicator`, `Composer` |
| `agent.tsx` | `ToolCall`, `PermissionCard`, `QuestionCard`, `Dropzone` |
| `code-block.tsx` | `CodeBlock` on TanStack Highlight (`lang`, `diff`, `lineNumbers`) |
| `markdown.tsx` | `Markdown` in the house type, on TanStack Markdown |
| `app-form.tsx` | `useAppForm`, `withForm`: TanStack Form with the house inputs bound |
| `token-input.tsx` | `TokenInput`, text with mentions and files as tokens |
| `trigger-menu.tsx` | `TriggerMenu`, a textarea with suggestions after `@` or `/`; `Suggestions` |
| `accordion.tsx` | `Accordion` |
| `files.tsx` | `FileCard`, `CardStack` |
| `meetings.tsx` | `TranscriptLine`, `LevelBars` |

Some of these carry sample shapes (`BottomNav` has five fixed tabs). Change the props to fit the project rather than copying the sample data.
