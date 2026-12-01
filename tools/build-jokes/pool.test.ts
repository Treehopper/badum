import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { JokePool } from '../../src/lib/types';

for (const lang of ['en', 'de'] as const) describe(`public/jokes.${lang}.json`, () => {
  const pool = JSON.parse(readFileSync(new URL(`../../public/jokes.${lang}.json`, import.meta.url), 'utf8')) as JokePool;
  const ids = new Set(pool.jokes.map((j) => j.i));

  it('has unique ids and well-formed jokes', () => {
    expect(ids.size).toBe(pool.jokes.length);
    for (const j of pool.jokes) {
      expect(j.s.trim(), j.i).not.toBe('');
      if (j.p !== undefined) expect(j.p.trim(), j.i).not.toBe('');
      expect(j.y.length, j.i).toBeGreaterThan(0);
      expect(j.y.every((k) => pool.styles[k]) && j.t.every((k) => pool.topics[k]), j.i).toBe(true);
      expect([0, 1, 2], j.i).toContain(j.e);
      expect(pool.sources[j.o], j.i).toBeDefined();
      expect(j.q).toBeGreaterThanOrEqual(0); expect(j.q).toBeLessThanOrEqual(1);
    }
  });
  // the core pack is built into the app and may be sold: only collections whose terms allow that (CONTENT.md)
  it('holds only collections free for any use, each with its author', () => {
    expect(pool.kind).toBe('core');
    for (const s of pool.sources) {
      expect(['MIT', 'public domain'], s.id).toContain(s.license);
      expect(s.author, s.id).toBeTruthy();
    }
  });
  it('maps every dropped duplicate to a joke that is in the pool, and never a joke in the pool itself', () => {
    for (const [gone, stayed] of Object.entries(pool.aliases ?? {})) {
      expect(ids.has(gone), gone).toBe(false);
      expect(ids.has(stayed), stayed).toBe(true);
    }
  });
  // "Golfer A: … Golfer B: …" is dialogue, not a marker: only a "Q:" or an "A:" opening the back is one
  if (lang === 'en') it('has no "Q:"/"A:" markers left on a card', () => {
    const marked = pool.jokes.filter((j) => /(^|[\s.?!"])Q ?:/.test(j.s + ' ' + (j.p ?? '')) || /^\s*A ?:/.test(j.p ?? '')).map((j) => j.i);
    expect(marked).toEqual([]);
  });
});
