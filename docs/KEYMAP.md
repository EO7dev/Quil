# Workspace keymap (single source: `src/app/keymap.ts`)

A test (`tests/ui/phase12-palette.test.tsx`) fails the build when this table
and the keymap module drift, or when two entries share a key. Shortcuts are
ignored while typing in editable fields. Every binding runs a real command or
navigation — an entry with no command does not exist.

| Keys | Binding | Context |
|---|---|---|
| `⌘K` | Command palette (open/close) | global |
| `V` | Select tool (clears ephemeral state) | global |
| `H` | Hand tool | global |
| `/` | Insert text element | global |
| `Z` | Undo (one step) | global |
| `Shift+Z` | Redo (one step) | global |
| `Space (hold)` | Temporary pan while held | canvas |
| `Esc` | Cancel ephemeral state → deselect → close overlay | global |
| `Delete` | Delete selected element (confirm when it has children or approved rules) | canvas |
