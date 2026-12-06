---
title: "Docs that copy code: delete the copy, or test it against the source"
description: "The permission header's keys were copied into a README table, the user guide and ten example READMEs, and each had drifted: before and after, and the improvement in a line."
---
<!-- For agents working on Tranquil's repos. Never shipped. -->

# Docs that copy code: delete the copy, or test it against the source

Workbooks step 3b, which made `sites=` required. Updating the docs found three copies of the
runner's header keys (`lib/permissions.js`), each stale in its own way, and none checked.

## A README's table: deleted, its example tested

```md
<!-- before: tranquil-automations README.md, missing the four keys the browser split added -->
| `none` | Nothing: no files, network or browser |
| `browser` | Drive tabs: open pages and run code in them, in your signed-in sessions |
| `clipboard` | Read and write the system clipboard |
```

```md
<!-- after -->
Every key, and what it allows, is in the user guide's
[permission header table](https://github.com/tranquillabs/tranquil-llm/blob/main/users/writing-automations.md#the-permission-header).
```

```ts
// test/lib/permissions_test.ts
Deno.test("every header the README shows is one the runner accepts", () => {
  const readme = Deno.readTextFileSync(new URL(import.meta.resolve("tranquil-automations/README.md")));
  const blocks = [...readme.matchAll(/^```ts\n([\s\S]*?)^```/gm)].map((m) => m[1]).filter((b) => b.includes("@permissions"));
  assert(blocks.length > 0, "found the README's example header");
  for (const block of blocks) parseHeader(block);
});
```

**Improvement:** a link can't drift; the one example left is run through the runner's own parser.

## The guide's table: held to the runner's keys

```md
<!-- before: no clipboard, env=, run=, import= or none -->
| `sites=` | the only sites it may act on: … |
| `read=`, `write=`, `net=` | files and hosts, e.g. `read=resume.pdf write=out.json` |
```

```ts
// after: tranquil-llm test/users/writing_automations_test.ts
const table = guide.slice(guide.indexOf("| Key |")).split("\n\n")[0];
const keys = [...table.matchAll(/^\| (.+?) \|/gm)]
  .flatMap((m) => [...m[1].matchAll(/`([a-z-]+)=?`/g)].map((k) => k[1]));
assertEquals(keys.toSorted(), [...runner.exports.KNOWN_KEYS, "none"].toSorted());
```

**Improvement:** a key added to the runner fails tranquil-llm's tests until the guide explains it.
The same file already did this for the SDK's error codes.

## Example READMEs: each quote is its script's line

```md
<!-- before: page-banner/README.md, one of ten edited by hand when the headers gained sites= -->
Declares `// @permissions page-js`, because it changes the page, so the first run asks for
```

```ts
// after: tranquil-test-suite lint/examples_contract_test.ts
    const quotes = [...readme.matchAll(/^(?:.*`)?(\/\/ @permissions [^`\n]+)/gm)].map((m) => m[1].trim());
    const actual = scriptsIn(dir).flatMap((file) => headerLines(Deno.readTextFileSync(file)));
    for (const quote of quotes) {
      quoted++;
      assert(actual.includes(quote), `${basename(dir)}/README.md quotes "${quote}"; the script has "${actual.join('", "')}"`);
    }
```

**Improvement:** a stale quote fails `lint:security`, and so does an example script the runner
would refuse. The examples are user-facing, so the test lives in tranquil-test-suite, not in them.

## Where it stops paying

- Delete before you test: a link to the one source beats a tested copy.
- Test what a reader copies (a header, a key, a code), not prose; keep prose free of facts that
  change.
- Put the test where both sides can be read: the source's repo, tranquil-llm for the guide, or
  tranquil-test-suite across repos.
- Same idea for code: [lists of names](2026-11-09-lists-of-names.md).
