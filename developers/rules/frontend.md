<!-- For agents working on Tranquil's repos. Never shipped. -->

# Front end

All new front-end work in Tranquil's apps uses **Svelte**, and only packages from the Svelte
packages list[^packages]. Existing UIs keep their current code until they are rewritten, which is
likely for several of them.

This covers Tranquil's apps, including new UI inside the Pulsar packages, such as the workbook
view. It doesn't cover:

- **www-tranquil,** the website. It isn't one of the apps, and follows its own rules.
- **Test fixtures that stand in for other companies' sites** (tranquil-test-suite `fixtures/`).
  They are plain HTML and JS, because they imitate how those sites behave and aren't Tranquil's
  UI.

## The stack

| For | Use |
| --- | --- |
| Components and the design system | Skeleton[^skeleton], its Svelte components. It is built on Tailwind CSS, which it requires |
| An ORM, if one is needed | Drizzle, through the Svelte CLI's `drizzle` add-on[^drizzle] |
| Markdown Tranquil writes itself, at build time | mdsvex, through the Svelte CLI's `mdsvex` add-on[^mdsvex] |
| Markdown read at run time (from pages, an LLM, a person) | The shared layer's Markdown component: svelte-exmarkdown and rehype-sanitize. Never mdsvex, which compiles Markdown into Svelte code |
| Parsing Markdown, to draw it or to read structure from it | `parseMarkdown` in the shared layer (`ui/common/markdown/parse.ts`): micromark with GFM and front matter, the one place a parser is set up. Whatever reads the text and whatever draws it use the same tree (ADR-0033). Never a pattern over lines |
| YAML, such as front matter | The `yaml` package, whose document API edits a file and keeps its comments. Never a hand-written reader |

More Svelte-specific packages will be added here over time.

**Where shared UI code lives.** For now, tranquil-automations `ui/common/`: the build, the
shadow-root mount, the theme mapping, the Skeleton setup and the Markdown component. It's kept
apart from any one feature, because it will likely move to a new tranquil-ui repo for every
package to use (ADR-0032).

**How a Svelte pane is put together** (ADR-0032):

- **A loader** in the feature's `lib/`: Pulsar loads a package's entry with `require`, so this
  stays plain CommonJS. It loads the built bundle when the first pane opens, and hands the service
  what it needs from Pulsar and the rest of the package.
- **The shared pane adapter,** `SveltePane`, which answers Pulsar and mounts the component in a
  shadow root.
- **Components** in `ui/<feature>/`, which own what the pane shows and its state.
- **A service and the feature's other logic** in `ui/<feature>/`, as TypeScript, which do the
  work that needs Node or Pulsar and draw nothing. Pulsar and the package's other code are passed
  in, so they are typed and tested with stand-ins. Components never touch files themselves.

**Styles that draw nothing in a shadow root.** Tailwind and Skeleton are written for a whole
document, and what a shadow root doesn't give them fails without an error: the class is there
and nothing is drawn. `ui/common/` supplies three such things, each with a unit test:

- the starting values of Tailwind's variables, which `@property` can't set in a shadow root
  (`host-css.ts`): borders, rings and shadows need them;
- the variables Skeleton leaves to a theme (`styles/tranquil-ui-theme.less`);
- `box-sizing: border-box`, which Preflight would have set (`base.css`).

The first time a component uses a kind of Skeleton or Tailwind class nothing else uses yet (a
form field, a ring, a shadow), put a line in the manual checklist that says what it should look
like. A smoke suite can't see it and a unit test doesn't draw it.

Feature code imports the shared layer only through `ui/common/index.js` (Svelte code) or
`ui/common/core.ts` (plain TypeScript), and `ui/common` imports nothing outside itself. Types go in
a `types/` folder beside the code they describe. After a change in `ui/`, run `deno task build`
there and commit `dist/`.

## How to apply

- **Svelte, nothing else.** No React, Vue or other framework. Skeleton also ships React
  components; use only its Svelte ones.
- **No interface built by hand in `lib/`.** `document.createElement` for something a person
  sees is the sign. That includes Pulsar's own widgets that take their content as DOM elements:
  a list to pick from is not `atom-select-list` with hand-built rows, it is a Svelte component
  shown in a modal panel (tranquil-automations `ui/workbook/TemplatePicker.svelte`, placed by
  `lib/workbook-new.js`). The loader in `lib/` only places what the bundle draws: the pane or
  panel, where focus goes, and what a choice does. The one element it may make is one that needs
  the app's own stylesheets and is slotted in, such as a workbook's message box.
- **A package not in the table above must be on the Svelte packages list** and still needs the
  person's approval, named and asked for before it is added. Nothing is installed or downloaded
  without asking first ([security-first.md](security-first.md#no-dependency-without-asking)).
- **Run the Svelte CLI and other npm tools under Deno** in Deno-only repos, never with `npx`
  ([tools/deno.md](../tools/deno.md#running-npm-tools-under-deno)).

[^packages]: Packages, Svelte, <https://svelte.dev/packages>
[^skeleton]: Skeleton, Skeleton Labs, <https://www.skeleton.dev/>
[^drizzle]: drizzle, Svelte CLI docs, <https://svelte.dev/docs/cli/drizzle>
[^mdsvex]: mdsvex, Svelte CLI docs, <https://svelte.dev/docs/cli/mdsvex>
