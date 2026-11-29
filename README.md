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

## The knowledge layer

Each skill is one page in learning order, with a sticky rail that lists every
section, its size and whether it is done. `#/skill/rag/questions` scrolls to that
section rather than swapping the view, so deep links and the walk order survive.

| section         | content                                                                                | source               |
| --------------- | -------------------------------------------------------------------------------------- | -------------------- |
| **Overview**    | intro, primer, figures, 60-second answer, likely probes                                | extracted + authored |
| **Explainer**   | a step-through 3D walk of the key mechanism, or a concept map generated from the prose | authored + derived   |
| **Glossary**    | definitions taken from `<b>Term:</b> definition` bullets, plus authored ones           | extracted + authored |
| **Cheat sheet** | every comparison table of the skill with its headings                                  | extracted            |
| **Pitfalls**    | symptom → cause → detect → fix                                                         | authored + harvested |
| **Drills**      | things to _do_, tickable, persisted                                                    | authored + harvested |
| **Questions**   | the book's questions, grouped and filterable                                           | extracted            |
| **Quiz**        | the book's quiz cards, keyboard driven                                                 | extracted            |
| **References**  | canonical sources; every quoted number must point here                                 | authored             |
| **Mastery**     | retrieval + vocabulary + drills + quiz, per skill                                      | computed             |

Overlays **extend** the book's lists rather than replacing them, so an authored
drill is added to the harvested ones and no material is silently dropped.

Read `knowledge/README.md` before authoring: it has the schema, the voice rules,
and the list of things the linter rejects.

## Trust model

- Extracted HTML is sanitised against an allowlist (`scripts/lib/sanitize.mjs`);
  an unknown tag fails the build rather than being silently dropped.
- The only `{@html}` calls render values that came from `$content/*`, never user
  input and never a remote string.
- Authored claims with numbers require a `ref`, enforced by `make knowledge`.
- Anything still uncited is shown to the reader as `unverified`, on purpose.

## 3D

Eight interactive explainers and four scene types, all under one budget:

| scene          | where       | note                                         |
| -------------- | ----------- | -------------------------------------------- |
| platform graph | overview    | ten stages by zone, click to open            |
| readiness orb  | progress    | fills with questions known                   |
| concept map    | any skill   | generated from that skill's own prose        |
| ambient field  | overview    | one draw call, decorative                    |
| diagram lift   | each figure | opt-in per figure; the SVG stays the default |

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
