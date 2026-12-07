<!-- For agents working on Tranquil's repos. Never shipped. -->

# Tests

## Where tests live

- **In a package's top-level `test/` folder, never beside source.** It mirrors the source paths
  (`test/deno/forms/resolve_test.ts` tests `deno/forms/`), and the package's own `deno task test`
  runs it. Source folders hold only source, so a test is never told apart by its name alone.
- **Upstream forks** (`language-csv`, `pdf-view`) keep their upstream `spec/` folders.
- **tranquil-test-suite** holds tests that launch the app, span repos, or carry third-party test
  data (for example the WPT accname conformance data).
- **tranquil-llm** holds the test that ties the automation guide to the SDK.
- **A test reaches source, fixtures and other repos by name** (`deno.json` imports), never by
  counting `../` from its own folder; see [paths.md](paths.md).

## Owned packages never ship their tests

`script/electron-builder.js` excludes `test/`, `spec/`, `testdata/` and `*_test.*` from the app
build for `tranquil-*`, `language-csv` and `pdf-view`. A new owned package whose name is not
`tranquil-*` must be added to those exclusions.

Both rules are enforced by `lint:security` (`tests-in-test-folder`, `no-shipped-tests`), which
evaluates every owned package's test files against the real build patterns. See
[tools/lint-security.md](../tools/lint-security.md).

## Smoke suites

A smoke suite (tranquil-test-suite `smoke/suites/`) launches the app and drives it, so it is the
slowest test there is: about 7 seconds for one suite, 40 for the SDK suites, minutes for all of
them, each with output to read. Use the cheapest check that can fail for the reason at hand.

**Write one only for what exists only in the running app:**

- several packages or Pulsar itself take part: panes, focus, keys, menus, the tree view, a real
  `<webview>`, a script run by the real runner;
- a rule written in two repos that share no code, held together by one check (a workbook's name
  ending, in tranquil-automations and tranquil-theme-icons).

**Don't write one for:**

- logic a unit test reaches with stand-ins, such as the workbook's format, disk and service,
  consent, or the SDK's guards. That test goes in the package's own `test/`;
- how something looks: a glyph, a color, spacing, wording. Looks go on the manual checklist. A
  suite may check that a style applies at all (the icon comes from the icon font), never which
  value it has, or every change of taste becomes a test edit and a run;
- each property of a behavior. One check per thing a person would notice.

Add to a suite that already sets up what the check needs before starting a new one.

**Run the least that covers the change,** once, when the change is finished:

| What changed | Run |
| --- | --- |
| docs, rules, comments, a checklist | nothing |
| only how something looks (a stylesheet, a glyph, a color, wording) | nothing; it is on the manual checklist |
| logic with unit tests | the package's `deno task test` |
| behavior one suite covers | that suite alone: `deno task test <suite>` |
| the smoke harness itself (`smoke/lib/`, the runners, the suite list) | one suite through it, and `deno check` on the runners |
| the runner, the SDK or the page bridge broadly | `deno task test:sdk` |
| before a release, after an upstream merge, or when the person asks | `deno task test`, every suite |

`lint:security` takes seconds: run it once before a hand-over in which code changed.

- **Once per hand-over, not per edit.** A run that passed isn't repeated after a later change
  that can't reach what it checks.
- **Never to confirm a value just typed.** When a suite asserts a value that changed, change the
  assertion in the same edit and move on.
- **Say in the hand-over what was run and what wasn't.**
- **A failing suite is run alone first** ([tools/test-suite.md](../tools/test-suite.md)), and the
  pace rule holds: two failed fixes, then stop and report
  ([working-together.md](working-together.md#pace)).

**Why:** the seven SDK suites were run in full to confirm a change of one icon glyph, which a
look at the icon settles. The run cost 40 seconds of the person's time and a screen of output to
read, for six suites the change couldn't reach and a seventh that only repeated the value.

## Running and debugging

- How to run the suites and drive an isolated app instance: [tools/test-suite.md](../tools/test-suite.md).
- Changes are tested by hand first; see [working-together.md](working-together.md).
