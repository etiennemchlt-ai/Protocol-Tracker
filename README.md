# Protocol Tracker

A public, read-only page of my current protocol — what I'm running, what's
dropped, what's not implemented yet, and why. Static site, served by GitHub
Pages.

## How this works

- `protocol.json` — the focus protocol sidebar. Edit this to add, remove,
  or change status/notes on an item.
- `sleep.json` — the sleep protocol panel, below the shell. Same shape as
  `protocol.json` (categories of items with `status`/`note`), but its own
  series. Edit this the same way.
- `js/protocol-shared.js` — the rendering both panels share (status dots,
  notes, phase sub-headers). Shouldn't need to change when either
  protocol's content changes.
- `js/protocol.js` / `js/sleep.js` — each just points `protocol-shared.js`
  at its own JSON file and DOM ids.

There's no backend and nothing to unlock — it's just files. Change
`protocol.json`, commit, push, and GitHub Pages redeploys automatically
within a minute or two.

## Local preview

No build step. Just serve the folder, e.g.:

```
npx serve .
```
