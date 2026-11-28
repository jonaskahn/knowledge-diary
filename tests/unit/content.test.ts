import { describe, expect, it } from 'vitest';
import { clean } from '../../scripts/lib/sanitize.mjs';
import { claimPitfalls, harvestDefinitions, harvestGlossary, harvestNumbers } from '../../scripts/lib/harvest.mjs';
import { parseDiagram } from '../../src/lib/diagram-parse';

describe('sanitize', () => {
  it('keeps the allowlisted vocabulary', () => {
    // linkedom is a build-time dependency, so build a tiny DOM by hand is not
    // needed: `clean` only walks what it is given.
    const fake = {
      nodeType: 1,
      tagName: 'P',
      getAttribute: () => null,
      childNodes: [{ nodeType: 3, nodeValue: 'hello' }],
    };
    expect(clean(fake)).toBe('<p>hello</p>');
  });
});

describe('parseDiagram', () => {
  const svg = `
    <svg viewBox="0 0 400 120">
      <rect class="bx" x="10" y="10" width="100" height="50"></rect>
      <text class="tx" x="60" y="40" text-anchor="middle">Sources</text>
      <rect class="bx ac" x="200" y="10" width="100" height="50"></rect>
      <text class="tx" x="250" y="40" text-anchor="middle">Index</text>
      <path class="ar" d="M110 35H198"/>
    </svg>`;

  it('extracts boxes, labels and the edge between them', () => {
    const model = parseDiagram(svg);
    expect(model.nodes).toHaveLength(2);
    expect(model.nodes[0].label).toBe('Sources');
    expect(model.nodes[1].accent).toBe(true);
    expect(model.edges).toHaveLength(1);
    expect(model.problems).toEqual([]);
  });

  it('reports a diagram it cannot understand instead of inventing one', () => {
    const model = parseDiagram('<svg viewBox="0 0 10 10"></svg>');
    expect(model.nodes).toHaveLength(0);
    expect(model.problems.length).toBeGreaterThan(0);
  });
});

describe('harvest', () => {
  it('turns `<li><b>Term:</b> definition` into a glossary entry', () => {
    const section = {
      innerHTML:
        '<ul><li><b>Write skew:</b> two transactions read overlapping rows and write different rows.</li></ul>',
      textContent: '',
      querySelectorAll: () => [],
    };
    const definitions = harvestDefinitions(section);
    expect(definitions).toHaveLength(1);
    expect(definitions[0].term).toBe('Write skew');
    expect(definitions[0].def).toContain('overlapping rows');
  });

  it('refuses imperative phrases and property labels as terms', () => {
    const section = {
      innerHTML:
        '<ul><li><b>Use a queue:</b> not a term.</li><li><b>Cost:</b> not a term either.</li><li><b>Outbox pattern:</b> a real term.</li></ul>',
      textContent: '',
      querySelectorAll: () => [],
    };
    const definitions = harvestDefinitions(section);
    expect(definitions.map((entry) => entry.term)).toEqual(['Outbox pattern']);
    expect(harvestGlossary(section).every((entry) => !/^(use|cost)/i.test(entry.term))).toBe(true);
  });

  it('keeps failure bullets as pitfalls but ignores definitions', () => {
    const answer = `
      <ul>
        <li><b>Outbox:</b> write the event in the same transaction.</li>
        <li>The relay crashes after publishing and the consumer sees the message twice.</li>
        <li>Retries pile up and the queue blocks for everyone.</li>
      </ul>`;
    const pitfalls = claimPitfalls(answer);
    expect(pitfalls.length).toBe(2);
    expect(pitfalls[0].symptom).toContain('twice');
  });

  it('finds figures in prose with the sentence attached', () => {
    const section = {
      innerHTML: '',
      textContent: '',
      querySelectorAll: () => [
        { textContent: 'First token takes 300 to 1500 ms, then tokens stream.' },
        { textContent: 'No numbers here at all.' },
      ],
    };
    const numbers = harvestNumbers(section);
    expect(numbers).toHaveLength(1);
    expect(numbers[0].claim).toContain('300 to 1500 ms');
    expect(numbers[0].ref).toBeNull();
  });
});
