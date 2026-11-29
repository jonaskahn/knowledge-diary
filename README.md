<div align="center">
  <img src="public/logo.svg" width="96" alt="Knowledge Diary" />
  <h1>Knowledge Diary</h1>
  <p>Notes I keep coming back to.<br />A study diary that turns one long book into a path of short lessons, checks and your own notes.</p>
  <p>
    <a href="https://jonaskahn.github.io/knowledge-diary/"><img src="https://img.shields.io/badge/live-jonaskahn.github.io%2Fknowledge--diary-111111?style=flat-square" alt="Live site" /></a>
    <img src="https://img.shields.io/badge/lessons-24%20skills%20%C2%B7%2010%20stages-ff4f2e?style=flat-square" alt="24 skills, 10 stages" />
    <img src="https://img.shields.io/badge/content-371%20questions%20%C2%B7%20133%20cards-ff4f2e?style=flat-square" alt="371 questions, 133 cards" />
    <img src="https://img.shields.io/badge/offline-yes-1e8a50?style=flat-square" alt="Works offline" />
  </p>
</div>

<br />

**Read it:** <https://jonaskahn.github.io/knowledge-diary/> — installable, works offline, no account.

## Why

Reading a book front to back does not stick. So the book is extracted once, and
the app puts it on a learning path: a lesson, an example, a check, an interview
question, an exercise. What you write stays next to the text it belongs to.

## Run it

```bash
make setup    # deps + hooks
make dev      # http://localhost:5173
make ci       # exactly what GitHub Actions runs
```

## How it is built

- **One source.** `content-source/interview-walkthrough.html` is the book. A script
  extracts it into JSON, so the prose can never drift from the source.
- **Authored on top.** Everything a human writes lives in `knowledge/*.json` and is
  merged at read time. Numbers need a citation or they are shown as _unverified_.
- **Your data is yours.** Lessons, notes and answers stay in `localStorage`, with
  backup and restore as a single JSON file.

```
content-source/   the book, frozen
knowledge/        authored lessons, primers, pitfalls, references
scripts/          extractor, linters, budgets, link check
src/              Svelte app: path, lessons, checkpoints, notes, search
public/           logo, service worker, search index
```

`make help` lists every target.

## Licence

Personal study material. The book text belongs to its author; the app around it
was built here.
