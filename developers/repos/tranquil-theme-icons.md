<!-- For agents working on Tranquil's repos. Never shipped. -->

# tranquil-theme-icons

File-type icons and colors for the tree-view. Colors are semantic (what a file does, not its
language): blue code, yellow config, teal data, pink graphics, orange `.url`, purple workbooks,
gray infrastructure. Each UI theme gets its own `.icon-colors()` block, so a new theme needs one.
Read [rules/ui-themes.md](../rules/ui-themes.md).

A workbook (`*.workbook.md`) has the class `icon-workbook`, a checklist, which this package draws
in the tree view and in a tab's title. The name's ending is written here as well as in
tranquil-automations (`WORKBOOK_SUFFIX` in `lib/workbook-pane.js`), since the two share no code;
tranquil-test-suite `smoke/suites/workbook-tabs.ts` holds the two together.
