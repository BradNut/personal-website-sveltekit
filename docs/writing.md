# Writing a Post or a Note

Posts and Notes are Markdown files in this repo, published by an ordinary commit and deploy ([ADR-0004](./adr/0004-writing-as-markdown-in-the-repo.md)). [GLOSSARY.md](../GLOSSARY.md#writing) says what makes a piece one or the other.

## Add a piece

1. Create `src/content/writing/<slug>/index.md`. The folder name becomes the URL, `/writing/<slug>`: lowercase words joined by hyphens, and not `tags`. Choose it well, because changing it later breaks links.
2. Add the fields and write:

   ```markdown
   ---
   kind: note
   title: What I learned
   date: 2026-12-24
   ---

   The text. Start sections at `##`; the title is already the page's main heading.
   ```

3. Preview it with `pnpm dev`. It updates as you save.

| Field | Post | Note | Value |
|---|---|---|---|
| `kind` | required | required | `post` or `note` |
| `title` | required | required | Quote it if it contains `: ` |
| `date` | required | required | The publish day, `YYYY-MM-DD` |
| `description` | required | optional | One or two sentences for lists, the feed and link previews. A Note without one uses the text before its first heading. |
| `updated` | optional | optional | The day it last changed meaningfully. Leave it alone for a typo fix. |
| `tags` | optional | optional | A list of Writing Tags, such as `[svelte, css]` |
| `draft` | optional | optional | `true` hides it everywhere except `pnpm dev` |

The social image shows up to 100 characters of the title and 200 of the description; the rest is cut (`src/lib/constants/social-image.ts`).

A missing, misspelled or invalid field fails the build with the file's name and the problem.

To turn a Note into a Post, change `kind` and add a `description`. The URL stays the same.

## Drafts

`draft: true` pieces show a Draft badge in development and don't exist in production. They can be merged, but this repo is public, so anyone can read them on GitHub. A `date` can't be in the future unless the piece is a draft.

## Formatting

- Use `_italic_` and `**bold**`. mdsvex reads a single `*` as bold, unlike most Markdown tools.
- Don't put a link inside a heading: each heading already links to itself.
- Name a code block's language (` ```ts `); an unknown language fails the build. `title="file.ts"` adds a file name, `{2,4-6}` marks lines, and a `// [!add]` or `// [!del]` comment marks a change.
- `{` and `<` outside code are Svelte syntax. Write `\{` or put them in backticks.

## Math

Write formulas in LaTeX. The build turns them into MathML, so they need no script, and screen readers can read them.

Inside a sentence, put the formula in dollar signs and backticks:

```markdown
The area is $`\pi r^2`$, whatever the units.
```

On its own line, use a `math` code block. `aligned` lines up several lines at each `&`, and `\\` ends a line:

````markdown
```math
\begin{aligned}
x &= \frac{-b \pm \sqrt{b^2 - 4ac}}{2a} \\
y &= \alpha x + \beta
\end{aligned}
```
````

- Plain `$...$` and `$$...$$` don't work: they show up as typed, or fail the build if they contain `{`.
- Put long formulas in a block, which scrolls on a small screen. Inline math can't wrap or scroll.
- A mistake in the LaTeX fails the build.
- Give a Note a `description` if it has inline math before its first heading. Without one, lists, the feed and link previews show the formula's LaTeX.
- Windows and Apple devices use their own math font, so formulas look slightly different there. Devices without a math font download Fira Math (96 KB), only for pieces with math.
- `src/lib/components/prose.svelte` has only the Temml style rules that common formulas need. Check a rarer command, such as `\vec`, `\cancel`, `\boxed` or `\mathscr`, in several browsers before publishing.

## Images

Put images in the piece's folder and describe them in the alt text: `![A graph of page speed over time](./graph.png)`. The build makes the sizes and formats. A missing file fails the build.

## Live demos

Only when Markdown can't do the job, and only in Posts. Put the component in the piece's folder:

```markdown
<script>
	import Demo from './demo.svelte';
</script>

<Demo />
```

`#lib/components/seasonal/push-demo.svelte` is a ready-made one: a box of leaves that shows how the Seasonal Effects push their particles. It starts paused.

## Add a Writing Tag

Add it to `WRITING_TAGS` in `src/lib/constants/writing.ts`: the key is the URL part, the value is what readers see.

## How it works

- `src/lib/server/writing/collection.ts` holds every rule: valid fields, hidden drafts, order and lookup.
- `src/lib/server/writing/vite-plugin.ts` reads the files, applies those rules at build time and hands the result to the app.
- `src/lib/components/prose.svelte` styles the text, the math and the code colors.
- `src/routes/writing/[slug]/+page.svelte` lays out the page. Its reading progress bar, on Posts only, is a CSS scroll-driven animation; browsers without those show no bar.
- e2e and Lighthouse builds use the pieces in `tests/fixtures/writing` instead (`WRITING_FIXTURES`), so tests don't change with the real writing.
