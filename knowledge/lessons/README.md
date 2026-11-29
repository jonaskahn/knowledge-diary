# Authored lessons

Every skill gets lessons automatically from the book: a **big picture** lesson,
then the core questions in pairs. That is good enough to study. A file here
replaces the automatic lessons of one skill with hand-written, richer ones.
`rag.json` is the reference example.

After adding or renaming a lesson, run `make indexes` (or `pnpm lessons`) so the
home path knows the new titles. CI fails if you forget.

## Shape

```jsonc
{
  "lessons": [
    {
      "title": "Chunking: how you cut decides what you find",
      "questions": ["rag2", "sr-rag1"], // book questions this lesson covers (for old links)
      "learn": [
        // 1–2 cards. One idea per card.
        { "title": "Retrieval sets the ceiling", "key": "One sentence worth remembering.", "html": "<p>…</p>" },
      ],
      "example": { "title": "The cookbook problem", "html": "<p>…</p>" }, // optional
      "check": { "question": "…", "options": ["…"], "answers": [1], "why": "…", "multi": false },
      "interview": { "question": "…", "sample": "<p>…</p>", "points": ["Structure first"] },
      "exercise": { "body": "…", "hint": "…", "sample": "<p>…</p>" },
    },
  ],
  "checkpoint": [
    // optional, added to the stage checkpoint before the book's own items
    { "kind": "Debug", "prompt": "…", "sample": "<p>…</p>", "why": "…" },
  ],
}
```

`kind` is one of `Design`, `Debug`, `Trade-off`, `Explain`, `Interview`.

## How to write a good lesson

- **Five steps, always the same order:** learn → example → check → interview → exercise. The reader learns the pattern once.
- **One idea per learn card.** If a card needs a second heading, split it.
- **Real-life example only for the hard idea.** A cookbook, a library, a doctor's checklist. Skip it when the idea is already concrete.
- **Plain English (about B1).** When a stronger word helps, add it in brackets: `(C1: <i>diluted</i>)`.
- **Sample answers are spoken answers.** First person, 45–60 seconds, the way you would say it in the room.
- **Numbers come from the book or carry a source.** No new numbers without a reference.

`tests/unit/plan.test.ts` checks every file here: titles, quiz answers in range, and question ids that exist.
