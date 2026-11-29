# Knowledge hub

A study system for the platform interview: **24 skills, 10 stages, 371 questions,
133 quiz cards, 27 comparison tables, 26 diagrams** — plus a knowledge layer
(glossaries, primers, pitfalls, drills, references) that lives next to the
questions instead of behind them.

Live: `https://jonaskahn.github.io/knowledge-hub/` (set up with `make gh-init`).

## What this is

The source of truth is one self-contained HTML document:
`content-source/interview-walkthrough.html`. It is treated as a book, not as code:

- the prose, questions, tables and figures are **extracted** into JSON by
  `scripts/extract-content.mjs` and never hand-edited;
- anything a human writes goes into `knowledge/<topic>.json` and is merged on top
  at read time;
- `make data` is deterministic, so CI can prove the committed content still
  matches the book (`git diff --exit-code`).

That split is the whole architecture: **extracted** material cannot drift,
**authored** material is reviewed and citable.

## Quick start

```bash
make doctor      # toolchain check
make setup       # install deps + git hooks + chromium
make dev         # http://localhost:5173
make ci          # exactly what GitHub Actions runs
make ci-docker   # the same gate, with both test suites inside Docker
```

## Content pipeline

```
content-source/interview-walkthrough.html
        │  extract-content.mjs   (linkedom + tag allowlist; fails on unknown markup)
        ▼
src/content/topics/*.json    questions, tables, figures, quiz, inferred glossary
src/content/meta.json        stages, zones, counts, source hash
src/content/{questions,walk}.json   flat indexes for the shell
public/search.json           1,700+ documents across everything
knowledge/*.json             authored: primer, pitch, probes, pitfalls, drills, refs
```

| command                 | what it does                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| `make data`             | re-extract + rebuild indexes + search, then verify invariants                                 |
| `make check-data`       | asserts 24 topics / 10 stages / 371 questions (268/55/48) / 133 quiz / 27 tables / 26 figures |
| `make knowledge`        | validates authored files and **fails on an uncited number**                                   |
| `make knowledge-report` | which topics are authored, which still need work                                              |
| `make diagrams`         | reports which of the 26 figures can be lifted to 3D                                           |

## How you study

The app is a **learning path**, Duolingo-style, built for re-reading like a diary.

- **Path (home)** — all 10 stages. Finished stages fold up; the current one shows its skills as a centred,
  connected trail of lessons. A **Continue** card always takes you to the next step.
- **Lesson** — every lesson has the same five steps: **Learn → Example → Check → Interview → Exercise**.
  Reading column in the middle, step rail on the left, and on the right the picture (or a 3D explainer
  where motion really helps) plus your notes for that lesson.
- **Checkpoint** — after each stage: extra exercises from every skill in the stage, each with a sample answer.
  Write first, then compare, then rate yourself.
- **Skill page** — the skill's trail plus a **Toolbox**: Glossary, Cheat sheet, Pitfalls (and drills),
  All questions, References. Nothing from the book is hidden.
- **Notes and questions** — on any section (Note / Ask). Notes sit in the margin next to the text; open
  questions wait on the home page until you answer them. All notes: `#/notes`, with backup / restore.
- **Revise** — finished lessons come back: after 2 days if you rated "Missed a lot", 7 if "Mostly",
  21 if "Nailed it", 14 if not rated.
- **Search** — `⌘K` or `/` anywhere, over the book and your notes.

Everything you do is stored in `localStorage` under one key (`kh-study-v1`).

### Where lessons come from

| source           | what                                                                               | file                                    |
| ---------------- | ---------------------------------------------------------------------------------- | --------------------------------------- |
| the book         | big-picture lesson + core questions in pairs, quiz cards, drills, pitfalls         | `src/content/topics/*.json` (extracted) |
| overlays         | primer, 60-second pitch, probes, refs, 3D explainer id                             | `knowledge/<topic>.json`                |
| authored lessons | hand-written lessons with examples and sample answers (replace the automatic ones) | `knowledge/lessons/<topic>.json`        |

The planner is `src/lib/learn/plan.ts` (pure, unit tested). Read `knowledge/lessons/README.md` before writing lessons.

### Routes

```
#/                         path
#/skill/<id>[/<tool>]      skill + toolbox (glossary, cheat, pitfalls, questions, refs)
#/lesson/<id>/<n>[/<step>] lesson, optional step (learn, example, check, interview, exercise)
#/checkpoint/<stage>       stage checkpoint
#/notes  #/revise  #/search/<q>
```

Old links (`#/q/<id>`, `#/compare/<id>`, `#/skill/<id>/<tab>`) still resolve.

## Trust model

- Extracted HTML is sanitised against an allowlist (`scripts/lib/sanitize.mjs`);
  an unknown tag fails the build rather than being silently dropped.
- The only `{@html}` calls render values that came from `$content/*`, never user
  input and never a remote string.
- Authored claims with numbers require a `ref`, enforced by `make knowledge`.
- Anything still uncited is shown to the reader as `unverified`, on purpose.

## 3D

3D is used only where motion shows a mechanism a still picture cannot: the
**step-through explainers** (event loop, HNSW hops, hash ring, outbox, saga,
LSM tree, Spring proxy, hybrid retrieval). They appear on the first lesson of
skills whose overlay names an `explainer`. Everything else is a plain SVG — the
decorative scenes (platform graph, readiness orb, concept map, ambient field,
diagram lift) were removed.

`src/lib/three/runtime.ts` is the only place a `WebGLRenderer` is created: one
loop, one `IntersectionObserver`, DPR ≤ 1.5, paused when hidden, static frame
under `prefers-reduced-motion`, and real disposal. `three` is a lazy chunk and
never on the critical path.

Budgets (`make budget`): critical path ≤ 150 KB gz, `three` ≤ 175 KB gz, any
single topic chunk ≤ 30 KB gz, search index ≤ 320 KB gz.

## Offline and installable

A service worker (`public/sw.js`) precaches the shell on install, serves hashed
assets cache-first, and falls back to the cached shell for navigations. Result:
the whole site opens with no network once visited, and the 3D scenes degrade to
their text equivalents when a lazy chunk is not cached. `manifest.webmanifest`
makes it installable.

## Tests

Both suites run in Docker against a pinned Playwright image, so no local browser
install is needed and CI, Docker and a laptop all use the same Chromium:

```bash
make test-docker   # vitest, in the container
make e2e-docker    # playwright desktop + mobile, in the container
make ci-docker     # lint, typecheck, build, budgets and both suites
```

## Deploy

- `ci.yml` — content in sync, invariants, knowledge lint, typecheck, unit tests,
  lint, build, budgets, Playwright (desktop + mobile).
- `deploy.yml` — runs only after a green CI on `main`, builds with
  `BASE=/knowledge-hub/`, publishes with `actions/deploy-pages`.

```bash
make gh-init     # gh repo create + push + enable Pages (workflow build)
make release MSG="what changed"
```

## Layout

```
content-source/     the book (frozen) + its sha256
knowledge/          authored overlays, one per topic
scripts/            extractor, harvesters, linters, budgets
src/content/        generated JSON — do not edit
src/lib/content/    typed access, topic loading, overlay merge
src/lib/three/      scenes + runtime (lazy)
src/lib/ui/         shell components
src/lib/views/      one component per route
tests/unit          extractor, harvester, diagram parser, router
tests/e2e           content completeness, study material, keyboard, a11y
```

## Licence

Personal study material. The book text belongs to its author; the app around it
was built here.
