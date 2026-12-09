<!-- For agents working on Tranquil's repos. Never shipped. -->

# Automations

These rules are for changing Tranquil's automation runner and SDK (tranquil-automations). The rules
a user's LLM follows are product content, published to `~/.tranquil/llm/`:

- [`users/writing-automations.md`](../../users/writing-automations.md): writing an automation;
- [`users/workbooks.md`](../../users/workbooks.md): working in a workbook, which every workbook's
  `rules:` front-matter key names.

## An automation needs no build setup (ADR-0027)

A Deno script declares everything it needs in the script itself:

- its dependencies, as imports by specifier (`jsr:`, `npm:`, `https:`) or by the short names
  Tranquil's config provides (`tranquil/automation`, `@std/*`, `capnweb`);
- what it may do, in its permission header (grants `tabs`, `forms`, `submit`, `page-js`, `browser`;
  `sites=`, `read=`, `write=`, `net=`, a timeout), which the runner turns into explicit Deno flags
  and the person approves;
- the data files it reads or writes, named in that header, relative to the script's folder;
- the user's own `.ts` modules it imports (`import { parts } from "./lib/parts.ts"`), each
  named in `read=` like any file it reads: the runner loads the script through a dynamic import, so
  Deno checks reads of every local module after the bootstrap.

"No accompanying files" means no build setup: no `deno.json`, `package.json`, install step,
`AGENTS.md` or `CLAUDE.md`, and a folder of scripts is not a project. It does not mean one file
only. An automation can be one file, or import modules the user wrote, like any TypeScript; how
reusable code is organized is up to the user. Tranquil supplies everything else from `~/.tranquil`:

- `~/.tranquil/automations/deno.json`, the only config (seeded by tranquil-automations
  `lib/deno-config-seed.js`). The runner, and `deno check`/`deno lint` as the guide tells agents to
  run them, always pass `--config` with it and never pick up a nearby `deno.json`.
- `~/.tranquil/llm/writing-automations.md`, the rules for LLMs, copied from this repo's `users/` on
  every start.

**Every automation's first line** points at those rules:

```ts
// Tranquil automation. Rules for writing and changing it: ~/.tranquil/llm/writing-automations.md
```

**Why:** automations can live in any folder, next to unrelated projects. A `deno.json` near a
script belongs to that project, not to Tranquil, and picking it up forced the project to repeat SDK
internals. Copies of rules beside scripts go stale. Agents load instructions only from their own
places, so they are told explicitly where to look instead of relying on how any one agent loads
files.

## How to apply

- Anything a script needs goes in the script; anything every script needs comes from
  `~/.tranquil`.
- A library scripts commonly need goes in the seeded import map (pinned and bumped with releases:
  the `STD` table in `deno-config-seed.js`). The SDK imports its own dependencies by full specifier
  (`npm:capnweb@0.9.0`) so the map never has to know SDK internals.
- A person runs every script: **SDK: Check Custom Parts** (form scripts: checks each write
  verb's target and the parts it needs, without acting), then **SDK: Run Automation**, and
  the Runs panel shows output, action log, `context.result` and errors. Don't
  propose CLIs, sockets or scaffolding to take the person out of the loop (the `tq` CLI was built and
  removed for this reason; see [minimal-surface.md](minimal-surface.md)).
- No LLM runs at run time. LLMs author scripts from the published rules.
- A change to the SDK's public surface (exports, error codes, options) updates
  `users/writing-automations.md` in the same change; `deno task test` in tranquil-llm fails until it
  does.
- A change to the workbook format (a block kind, a front-matter key, what makes a step id or a
  template input valid) updates `users/workbooks.md` in the same change. Its test holds the block
  table to the format's kinds and reads the guide's examples with the format itself.

## The SDK works from web standards (ADR-0026)

SDK code (tranquil-automations `deno/`) names no framework, UI library or site, in code or
comments. It finds and drives fields by HTML, ARIA and the W3C accessible name, plus generic
conventions common across many sites (class words such as `question`, `active`, `required`,
`error`; a group of short buttons under one question). A form built some other way is described by
the user's own **custom parts map** (`tab.useCustomParts()`): data, never code, optional, and only
for a form that isn't built to standards when the default verbs should still drive it.

**Why:** the form SDK grew from one application form, and its first runtime read one dropdown
library's class names. The SDK can't follow every widget on the web; whoever scripts a page can
describe that page.

- `test/deno/neutral_test.ts` fails if `deno/` names a framework, library or site. Describe the
  structure instead ("a hidden checkbox behind a button group").
- Page-specific knowledge belongs in a map, never in the runtime. A new map field is added only
  when a real page needs it.
- **SDK: Map Custom Parts** (a built-in script, `deno/map-custom-parts.ts`, `tabs sites=*`)
  drafts a map from the live page; it only keeps a selector it verified. **SDK: Check
  Custom Parts** checks a script's targets and parts. Neither is part of the script API.
- Third-party widgets are tested in tranquil-test-suite, never in the SDK's own tests.

## Runner and SDK facts

- **No interactive input.** The child runs with `stdin: "ignore"`, and a webview has no
  `window.prompt()`. Inputs come from a file named in the header, or the clipboard.
- **The run's environment is one list.** The runner sets the `TRANQUIL_*` names (`ENV_NAMES` in
  `lib/permissions.js`), and the SDK reads them only through `runEnv` (`RUN_ENV_NAMES` in
  `deno/run-env.ts`). A missing name throws; it never falls back to a value, since every fallback
  widened what a script could do. Read a name when it's needed, never at module load, so the SDK
  still loads outside a run. A new name goes in both lists and in the test task's `--allow-env` in
  `deno.json`; `test/deno/run_env_test.ts` fails until the three agree.
- **What started a run is built and read in one place,** `lib/triggers.js` (`commandTrigger`,
  `urlTrigger`, `workbookTrigger`, `parseTrigger`, `isAttended`), typed by `types/triggers.ts`
  from the SDK's `Trigger` in `deno/types/context.ts`. Never write a `kind:value` string or slice one by
  hand; `test/lib/triggers_test.ts` holds the SDK's parser to the runner's.
- **`tabs.active()` is decided when the run starts** (`lib/run-tab.js`, kept by run id in
  `RunManager.startTab`): the focused browser tab, else the one web page showing in a pane. No
  guess from history; none or several fails, naming `tabs.find`, `tabs.open` and
  `tabs.triggered`.
- **A workbook step's tab is the one to the workbook's right** (`lib/workbook-tabs.js`), passed
  to `runManager.run({ tab })` with its pane. `tabs.active()` and `tabs.triggered()` return it,
  and `tabs.find`, `tabs.all` and `tabs.open` stay in that pane. The run card offers Run only
  while that tab is on a page the script's `sites=` allows, and opens the page a run block names
  with `page=`, or one page per site.
- **A run asks and tells the person through its `RunPrompts`** (`types/run-prompts.ts`): the
  permissions prompt, `ui.confirm`, `ui.notify`, and a run that was refused or failed. Toasts
  are the default (`lib/run-prompts.js`); a workbook step passes its card's with
  `runManager.run({ prompts })` (`ui/workbook/service.ts`). Nothing else calls
  `atom.notifications` for a run. Whether to ask, and what a missing answer means, stays with
  the caller (`lib/consent.js`, `UiCap.confirm`); a question is plain text, and whatever shows
  it makes it safe for where it shows.
- **`sites=` is required with any browser key.** The runner refuses a header without it
  (`parseHeader` in `lib/permissions.js`), and the SDK's guard allows no page with an empty list
  (`siteAllowed` in `deno/guard.ts`), so either holds without the other. `sites=*` is any web
  page and stands alone. The rule itself (`sitesAllow`, `ANY_SITE`) is in `deno/sites.ts`, which
  the workbook view imports too; the runner's `ANY_SITE` in `lib/permissions.js` is held to it by
  `test/lib/permissions_test.ts`.
- **Every CDP call times out at 30 s** (`deno/cdp.ts`). Don't `evaluate` a promise that waits on
  a person; poll with `waitFor`.
- **`tab.evaluate(fn)` runs through CDP `Runtime.callFunctionOn`**, so it bypasses the page's CSP.
  Evaluating a stringified function inside the page would be blocked.
- `jsr:` imports are allowed by default. `files.read`/`files.write` resolve against
  `context.scriptDir` and hit disk (unsaved editor buffers are invisible).
- **Webviews are Chromium 139.** `Input.insertText` is silently dropped unless the host calls
  `webview.focus()` first. `Page.reload`, or moving a webview in the host DOM (a pane split),
  replaces the CDP target and closes the socket; `Page.navigate` doesn't. Inactive tabs are
  zero-size, not `display:none`, and still accept trusted clicks and text.
- deno-dom has no `:has`. Without the `dom` lib Deno uses `deno.window`. `deno run` never fetches
  type-only URL imports.
- **Two clocks.** The `.ts` script is a fresh subprocess each run, but the host capability it calls
  (`runner-capabilities.js`) is renderer code frozen at window load. A new SDK option sent to a
  window opened before the change is silently dropped. See
  [tools/dev-app.md](../tools/dev-app.md#reload-after-a-package-edit).

## Workflow engine (ADR-0023, proposed)

Phase 1 (the Deno runner, ADR-0022) is shipped. Phase 2 is the in-app workflow engine spike; its
gate is the 10-item checklist in the `automations-v2-notes` design notes, and its sharp edges
(SQLite in the main process, protocol-level cancel, a token socket, per-run snapshots, webhook auth,
journal secrets, scheduled runs blocking on changed permissions) are written into ADR-0023. Read
those before starting; the fallback is Restate.

## Old injection scripts

Plain `.js` automations that run in the renderer with the `atom` global (for example
tranquil-app-template `automations/open-app.js`) are the older model. New work uses Deno scripts.
