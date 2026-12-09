// Keeps the workbook guide honest against the format it describes and the wait it hands out.
// Tranquil publishes users/workbooks.md to ~/.tranquil/llm/, and every workbook's front matter
// points LLMs there.
//
// The format lives in the sibling tranquil-automations repo and imports npm packages pinned in
// that repo's deno.json. So the format is read by a short checker run with that repo's config,
// and the package versions stay in one place.
import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { fromFileUrl } from "@std/path";

const GUIDE = fromFileUrl(import.meta.resolve("tranquil-llm/users/workbooks.md"));
const AUTOMATIONS = fromFileUrl(import.meta.resolve("tranquil-automations/"));
const FORMAT = `${AUTOMATIONS}ui/workbook/format/index.ts`;

if (!(await Deno.stat(FORMAT).catch(() => null))) {
  throw new Error(`These tests check the guide against the format at ${FORMAT}. Clone tranquil-automations next to tranquil-llm.`);
}
const guide = await Deno.readTextFile(GUIDE);

// Prints the block kinds, and for each file named: what the workbook view would warn about, and
// what is wrong with it as a template (null when it isn't one).
const CHECKER = `
import { BLOCK_KINDS, parseDoc, templateOf } from "tranquil-automations/ui/workbook/format/index.ts";
const docs = Deno.args.map((file) => {
  const doc = parseDoc(Deno.readTextFileSync(file));
  return { warnings: doc.warnings, problems: templateOf(doc)?.problems ?? null };
});
console.log(JSON.stringify({ kinds: BLOCK_KINDS, docs }));
`;

interface Checked {
  kinds: string[];
  docs: { warnings: string[]; problems: string[] | null }[];
}

/** The format's own reading of `texts`, from tranquil-automations. */
async function check(texts: string[]): Promise<Checked> {
  const dir = await Deno.makeTempDir({ prefix: "workbooks-guide-" });
  try {
    const files = texts.map((_, i) => `${dir}/example-${i + 1}.workbook.md`);
    await Promise.all(texts.map((text, i) => Deno.writeTextFile(files[i], text)));
    await Deno.writeTextFile(`${dir}/check.ts`, CHECKER);
    const out = await new Deno.Command(Deno.execPath(), {
      args: [
        "run",
        "--quiet",
        "--no-prompt",
        "--cached-only",
        "--frozen",
        "--config",
        `${AUTOMATIONS}deno.json`,
        `--allow-read=${dir}`,
        // The yaml library looks these two up; nothing else from the environment.
        "--allow-env=LOG_STREAM,LOG_TOKENS",
        `${dir}/check.ts`,
        ...files,
      ],
      stdout: "piped",
      stderr: "piped",
    }).output();
    assert(out.success, new TextDecoder().decode(out.stderr));
    return JSON.parse(new TextDecoder().decode(out.stdout));
  } finally {
    await Deno.remove(dir, { recursive: true });
  }
}

// The guide's example files: each ````md block.
const examples = [...guide.matchAll(/^````md\n([\s\S]*?)^````$/gm)].map((m) => m[1]);

Deno.test("the guide's block table lists exactly the format's block kinds", async () => {
  const table = guide.slice(guide.indexOf("| Block |")).split("\n\n")[0];
  const named = [...table.matchAll(/^\| `([a-z]+)[ `]/gm)].map((m) => m[1]);
  const { kinds } = await check([]);
  assertEquals(named.toSorted(), kinds.toSorted());
});

Deno.test("the guide's example template and workbook read with nothing wrong", async () => {
  assertEquals(examples.length, 2, "one template and one workbook, each in a ````md block");
  const { docs } = await check(examples);
  assertEquals(docs.map((doc) => doc.warnings), [[], []], "the workbook view would warn");
  assertEquals(docs.map((doc) => doc.problems), [[], null], "a template, then a workbook");
});

Deno.test("the guide's wait waits, then ends with what changed", async () => {
  const wait = guide.match(/^```sh\n(sh -c .*)\n```$/m)?.[1] ?? "";
  assert(wait.endsWith(" <workbook>"), "the guide's wait, ending with <workbook>");
  const dir = await Deno.makeTempDir({ prefix: "workbooks-wait-" });
  const file = `${dir}/task.workbook.md`;
  await Deno.writeTextFile(file, "# Task\n\n- [ ] Check it\n");
  const child = new Deno.Command("sh", {
    args: ["-c", wait.replace("<workbook>", `'${file}'`)],
    stdout: "piped",
    stderr: "piped",
  }).spawn();
  const ended = child.output();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const after = (ms: number) => new Promise<"waiting">((done) => (timer = setTimeout(() => done("waiting"), ms)));
  try {
    assertEquals(await Promise.race([ended.then(() => "ended"), after(1500)]), "waiting", "it ended before any change");
    clearTimeout(timer);
    await Deno.writeTextFile(file, "# Task\n\n- [x] Check it\n");
    const out = await Promise.race([ended, after(5000)]);
    assert(out !== "waiting", "it didn't end within 5 s of the change");
    assertStringIncludes(new TextDecoder().decode(out.stdout), "> - [x] Check it");
  } finally {
    clearTimeout(timer);
    try {
      child.kill();
    } catch {
      // it has ended
    }
    await ended;
    await Deno.remove(dir, { recursive: true });
  }
});
