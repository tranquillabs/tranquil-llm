<!-- For agents working on Tranquil's repos. Never shipped. -->

# Working with Pulsar's APIs

## Check how Pulsar does it first

Before writing custom code for package loading, IPC, settings, ppm or any other Pulsar internal,
check how Pulsar handles it (<https://docs.pulsar-edit.dev/>) and prefer the upstream approach.

- **Read source from tranquil-client** (`src/workspace.js`, `src/pane.js`, …): it is the fork and
  holds the code that actually runs. The separate Pulsar checkout at `../pulsar` is a reference for
  approach only, and the input `lint:security` uses to tell Tranquil's files from upstream ones.
- **Config lives in `~/.tranquil`**, never `~/.pulsar` (`~/.tranquil/dev/packages/`,
  `~/.tranquil/config.cson`, and so on).

**Why:** upstream patterns are tested and keep the fork maintainable. Invented ones (like an old
ppm stub returning `[]`) caused bugs that following Pulsar would have avoided.

## Contracts that fail silently

- **`addOpener` declines with `false`.** A bare `return` (`undefined`) means "unclaimed", and
  `workspace.open()` falls through to opening the URI as a file path: a bogus `TextEditor` titled
  after its last segment (`tranquil-browser://blank` became an editor named "blank"). Return `false`
  on every early-decline path. If a URI scheme opens as a plain text file with a nonsense title,
  suspect this. Regression test: tranquil-test-suite `smoke/suites/browser-toggle-empty-pane.ts`.
- **The workspace remembers item locations.** `subscribeToMovedItems` (`src/workspace.js`) saves
  `uri → location` whenever an item lands outside its default location, and `open()` replays it when
  no `location` is passed. The store is app-global and rewritten on every run. Two opens of the
  same URI (one to a dock, one meant for the center) teach each other a location. Pass an explicit
  `location` on every open when any call places an item in a dock, and better, give each
  destination its own URI (a `?pane=` query is enough). Inspect with
  `await atom.workspace.itemLocationStore.load(uri)`.
- **`workspace.open` falls back to the center** when the requested location is not in the item's
  `getAllowedLocations()`.
- **Tabs dragged into a dock** are moved by `packages/tabs/lib/layout.js` on `dragend`, not `drop`,
  so stopping `drop` does nothing. Keep an item out of docks with
  `getAllowedLocations() { return ['center']; }` on its model.
- **Context-menu order** comes from DOM-walk depth and registration order, then groups are reordered
  only by `beforeGroupContaining`/`afterGroupContaining`. Selector specificity decides which
  duplicate wins, not order. To sit above another package's group, give the leading item
  `beforeGroupContaining: ["their:command"]` and keep a trailing separator.
- **Taking another package's context-menu item off one kind of element** needs no change to that
  package. Add an item with the same label and `visible: false` on a selector more specific than
  theirs: items for an element merge by label, and the more specific selector's item is kept,
  whichever was added first (`src/menu-helpers.js` `merge`). Worked example: **Markdown Preview**
  on a workbook's file in the tree view, in tranquil-automations `lib/workbook-mode-control.js`.
- **`getActivePackage('command-palette')` always returns null.** To change the palette (the MRU
  sort in tranquil-config), track commands with `atom.commands.onDidDispatch`, install the sort
  lazily on the first `command-palette:toggle`, find the list via `atom.workspace.getModalPanels()`
  (`item.element.classList.contains('command-palette')`), and call
  `slv.update({order, items: slv.props.items})` (passing `items` triggers `computeItems()`).
- **Single-click preview in the tree-view** depends on `core.allowPendingPaneItems`: when false,
  single-click opens nothing. If preview breaks, check that setting (a stale user-config override
  caused it once) before any code.
- **Any package's settings are readable** with `atom.config.get('<package>.<key>')`, a public API.
- **A package's `require.resolve` ignores its options.** The `require` Pulsar hands package code
  (`src/native-compile-cache.js`) has a `resolve(request)` with no second argument, so
  `{ paths: [...] }` is dropped and the lookup starts from the package's own folder. Plain Node
  resolves it, so a test outside the app won't show it. To load a module from another folder, use
  Node's `createRequire(<file in that folder>)`, as tranquil-automations' `lib/browser-pages.js`
  does to reach the app's `node_modules`.
- **`buildTextEditor()` makes an editor that can't scroll in a pane.** `autoHeight` defaults to
  true, so the editor grows to the height of its text and the pane cuts it off. The workspace
  passes `autoHeight: false` for a file it opens (`openTextFile`, `src/workspace.js`); an editor
  built by hand for a pane needs `atom.workspace.buildTextEditor({ autoHeight: false })`. Leave
  it true only for an editor that sits inside a page and should grow, as a workbook's message box
  does.
- **The browser's own fields (`input`, `select`, `textarea`) in a shadow root take no keys
  unless the shadow host has `native-key-bindings`.** The keymap listens on the document, where
  a key typed in a shadow root has the host as its target, so the class on the field itself does
  nothing. And with the class on the host, Tab becomes `core:focus-next`, which looks for the
  next `[tabindex]` in the document and leaves the shadow root. `mountInShadow`
  (tranquil-automations `ui/common/mount.js`) handles both for every Svelte pane: the host has
  the class only while a field has focus, and a Tab pressed in a field stops at the shadow root.
  A field outside a shadow root takes the class itself, as before.

Related: [owned-packages.md](owned-packages.md), [keyboard.md](keyboard.md).
