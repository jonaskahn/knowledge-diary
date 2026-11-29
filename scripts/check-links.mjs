/**
 * Link check for authored references. Monthly, non-blocking: link rot must never
 * block a deploy, but it should be visible.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const KNOWLEDGE = join(ROOT, 'knowledge');
const TIMEOUT = 12_000;

if (!existsSync(KNOWLEDGE)) {
  console.log('links: no references yet');
  process.exit(0);
}

const urls = new Map();
for (const file of readdirSync(KNOWLEDGE)
  .filter((f) => f.endsWith('.json'))
  .sort()) {
  const data = JSON.parse(readFileSync(join(KNOWLEDGE, file), 'utf8'));
  for (const ref of data.refs ?? []) {
    if (!urls.has(ref.url)) urls.set(ref.url, []);
    urls.get(ref.url).push(`${file}#${ref.id}`);
  }
}

const results = await Promise.all(
  [...urls.entries()].map(async ([url, owners]) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT);
    try {
      const response = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: { 'user-agent': 'knowledge-diary link check' },
      });
      return { url, status: response.status, owners };
    } catch (error) {
      return { url, status: 0, owners, error: error.message };
    } finally {
      clearTimeout(timer);
    }
  }),
);

const broken = results.filter((result) => result.status === 0 || result.status >= 400);
for (const result of results) {
  if (broken.includes(result)) continue;
  console.log(`ok   ${result.status} ${result.url}`);
}
for (const result of broken) {
  console.log(
    `FAIL ${result.status} ${result.url} (${result.owners.join(', ')})${result.error ? ` — ${result.error}` : ''}`,
  );
}
console.log(`\nlinks: ${results.length - broken.length}/${results.length} reachable`);
// deliberately exit 0: a dead link is a report, not a deploy blocker
