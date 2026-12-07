<!-- For agents working on Tranquil's repos. Never shipped. -->

# The test suite

tranquil-test-suite (a sibling repo, Deno only) holds tests that launch the app, span repos, or
carry third-party test data. Run everything from that repo.

| Task | What it runs |
| --- | --- |
| `deno task test` | every GUI smoke suite (`smoke/main_test.ts`) against an isolated app instance |
| `deno task test <suite>…` | only the suites named, in one launch (about 7 seconds for one). A suite's name is its file's in `smoke/suites/`, without `.ts`: `deno task test workbook-tabs sdk-guards` |
| `deno task test:sdk` | the automation SDK suites (`smoke/sdk_test.ts`); it takes suite names too |
| `deno task test:conformance` | WPT accessible-name conformance for the SDK's targeting |
| `deno task lint:security` | the security lint over every owned repo (see [lint-security.md](lint-security.md)) |
| `deno task serve:fixtures` | serves `fixtures/` on localhost for manual checks |

Which of these a change calls for, and when a smoke suite is worth writing at all:
[rules/tests.md](../rules/tests.md#smoke-suites). Most changes call for one suite or none.

## The isolated instance

`smoke/lib/launch.ts` `launch()` starts a separate Electron instance: a throwaway `ATOM_HOME`
(seeded from `smoke/atom-home/config.cson`, theme pinned to `tranquil-business-dark`), its own
`--user-data-dir`, `TRANQUIL_VERIFY=1` so tranquil-test-suite opens as the project, and CDP on
port 9223 (`TRANQUIL_TEST_CDP_PORT` overrides), so it never touches a running dev instance on 9222
or the real `~/.tranquil`.

Drive it with `smoke/lib/cdp.ts`: `connectAtom()`, then `evalInAtom()` and `waitFor()` on the
`Cdp` class. This is also the tool for reproducing a reported bug without touching the live app
(see [rules/working-together.md](../rules/working-together.md)); never puppeteer.

- **`press()` and `type()` send real key presses,** which go through the app's keymap as a
  person's do.
- **Focus events need `focusPage(true)`.** In a window that isn't in front, `element.focus()`
  moves `document.activeElement` but fires no `focus` or `focusin`, so a check that depends on
  them passes or fails by what else is on screen. Turn it on first and off after.

- **CDP evaluations return primitives.** Returning a model object (`returnByValue`) fails with
  "Object reference chain is too long".
- **The editor only draws rows in view.** A check on a gutter decoration or line must scroll its
  row into view first; a dock opened by another suite can shrink the editor.
- **Suites run in one instance in order.** A failure that appears only in the full run is usually
  state left by an earlier suite; run the failing suite alone (`deno task test <suite>`) to tell.
- **A suite that writes files** makes its own temp folder and removes it when done
  (`smoke/suites/url-bookmark-save.ts`); nothing is written into the repo.
- Assert on your own fixtures as subsets: the app opens some panes on its own.

## Adding a suite

First check that it should be a smoke suite, and that no suite already sets up what it needs
([rules/tests.md](../rules/tests.md#smoke-suites)). Then write `smoke/suites/<name>.ts` exporting
`async (cdp) => void`, and add it to `SUITES` in `smoke/suite-list.ts`, the one list both runners
read: its `id` is the file's name, and `sdk: true` puts it in `test:sdk`. Fixtures go in
`fixtures/`, kept small.

Open testing ideas and known gaps are in tranquil-test-suite `TODO.md`.
