# Knowledge overlays

One JSON file per skill in this directory, named after the topic id
(`rag.json`, `evdeep.json`, …). They are merged over the extracted content at read
time by `src/lib/content/index.ts`, so an overlay only ever _adds_ to the book.

Everything here is authored by a human (or by an agent and then reviewed), which
is why it is kept out of `src/content` — that directory is regenerated from the
source HTML and would overwrite hand-written prose.

## Schema

```jsonc
{
  "primer": "One paragraph (60–90 words): the mental model for the whole skill.",
  "pitch60": "One paragraph (80–110 words): what you would say out loud in 60 seconds.",
  "prereqs": ["vector", "es"], // topic ids that should come first
  "explainer": "evdeep.outbox", // optional id from src/lib/three/explainers.data.ts
  "probes": [{ "q": "…", "why": "what the interviewer is testing" }],
  "refs": [{ "id": "kafka-design", "title": "…", "url": "https://…", "as_of": "2011" }],
  "glossary": [{ "term": "Outbox", "def": "…", "why": "why it is asked", "kind": "authored" }],
  "numbers": [{ "claim": "…", "ref": "kafka-design", "kind": "authored" }],
  "pitfalls": [{ "symptom": "…", "cause": "…", "detect": "…", "fix": "…", "kind": "authored" }],
  "drills": [{ "kind": "lab|measure|predict|draw|say", "body": "…", "source": "<topic id>" }],
  "keyPoints": ["…"],
  "sayBoxes": ["…"],
  "examples": ["…"],
  "cvEvidence": [{ "project": "Pluggy", "claim": "…", "star": "Situation / Task / Action / Result" }],
}
```

## Rules the build enforces

`make knowledge` fails the build when:

- a `numbers` entry has no `ref`
- that `ref` is not declared in the same file's `refs`
- a `glossary` definition only restates its term
- a `glossary` definition quotes a number without a `ref`
- a `pitfalls` entry has no `symptom`
- a placeholder (`TODO`, `TBD`, `???`) is left in the file
- an unknown key appears

## Voice

- British spelling, plain words, no marketing.
- Sentence case in headings, no exclamation marks.
- Never invent a number. If a figure matters, cite it in `numbers` with a real
  reference in `refs`.
- Write as the candidate would speak it, not as a textbook would print it.
- `pitfall.fix` must be an action a person can take, not "be careful".
- `cvEvidence` should only reference projects that appear in the topic's
  "On your CV:" line.
