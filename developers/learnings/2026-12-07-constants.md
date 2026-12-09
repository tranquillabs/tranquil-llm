---
title: "Fewer constants to keep in step"
description: "The workbook format's constants asked three questions: is it a closed set of names, does another file say the same, can it be worked out from another. Before and after code, and the improvement in a line."
---
<!-- For agents working on Tranquil's repos. Never shipped. -->

# Fewer constants to keep in step

> format.ts seems to have a lot of constants. could some of these be types? configs? not unique
> to this file?

Manual review of workbooks step 5, tranquil-automations `ui/workbook/format.ts`. Three questions
sorted them. None was a setting: nobody would change one.

## A misspelled or missing name now fails the type check

```ts
// before
const TEMPLATE_KEYS: readonly string[] = ["template", "name", "folder", "inputs"];
const TAKEN: readonly string[] = [...TEMPLATE_KEYS, "from", "from-hash", "rules", "date", "time"];
export const isTemplate = (doc: Doc): boolean => doc.frontMatter.template === true;
```

```ts
// after: types/format.ts
export type TemplateKey = "template" | "name" | "folder" | "inputs";
export type OriginKey = "from" | "from-hash";
export type KnownKey = TemplateKey | OriginKey | "rules";
export type BuiltInToken = "date" | "time";

// after: format.ts
const TEMPLATE_KEYS: Record<TemplateKey, true> = { template: true, name: true, folder: true, inputs: true };
const TAKEN: Record<KnownKey | BuiltInToken, true> = { ...TEMPLATE_KEYS, from: true, "from-hash": true, rules: true, date: true, time: true };
const known = (frontMatter: FrontMatter, key: KnownKey): FrontMatterValue | undefined => frontMatter[key];
export const isTemplate = (doc: Doc): boolean => known(doc.frontMatter, "template") === true;
```

**Improvement:** the names were strings, and front matter takes any key, so a name left out of a
list went unnoticed and `frontMatter.tempalte` compiled. They are a closed set, so they are types.

## The workbook ending is stated once, not in each file that uses it

```ts
// before: ui/workbook/format.ts
export const WORKBOOK_SUFFIX = ".workbook.md";
export const workbookName = (file: string) => file.endsWith(WORKBOOK_SUFFIX) ? file.slice(0, -WORKBOOK_SUFFIX.length) : file;

// before: deno/context.ts
workbook: (path) => ({ kind: "workbook", path, folder: path.replace(/\.workbook\.md$/, "") }),
```

```ts
// after: deno/workbook-file.ts, which both import
export const WORKBOOK_SUFFIX = ".workbook.md";
export const workbookName = (file: string) => file.endsWith(WORKBOOK_SUFFIX) ? file.slice(0, -WORKBOOK_SUFFIX.length) : file;

// after: deno/context.ts
workbook: (path) => ({ kind: "workbook", path, folder: workbookName(path) }),
```

**Improvement:** the SDK and the view import the same statement of "`x.workbook.md` owns `x/`",
so they can't come to disagree. The plain JavaScript that can't import it keeps copies, each held
to it by a test.

## Two numbers to keep right, not three that must agree

```ts
// before
const OUTPUT_CAP = 16000;
const OUTPUT_HEAD = 4000;
const OUTPUT_TAIL = 12000;
```

```ts
// after
const OUTPUT_HEAD = 4000;
const OUTPUT_TAIL = 12000;
const OUTPUT_CAP = OUTPUT_HEAD + OUTPUT_TAIL;
```

**Improvement:** the cap is worked out from its two parts, so it can't drift from them.

## Where it stops paying

- A pattern only this file uses (`FENCE`, `TASK`, `TOKEN`) stays a constant in it.
- Two rules that look alike aren't one: `STEP_ID` and `INPUT_ID` differ on the first character,
  on purpose.
- A limit isn't a setting until someone needs to change it. It still needs its reason written
  beside it: deriving one number from two didn't say why either was chosen.
