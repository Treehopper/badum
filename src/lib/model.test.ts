import { describe, expect, it } from 'vitest';
import { affinity, cdf, features, learn, predict, train, type Model } from './model';
import { AGAIN_RATE, dueAgain, pickNext, TOUR_MAX } from './picker';
import { profile } from './profile';
import { bindLang } from './i18n';
import type { Joke, Rating } from './types';

const STYLES = ['pun', 'dad', 'dark', 'dry', 'story', 'nerdy'];
function makeJokes(n = 300): Joke[] {
  return Array.from({ length: n }, (_, i) => ({
    id: 'j' + i,
    setup: 'Setup number ' + i + (i % 3 ? '' : ' that goes on for a while to be medium length, more words here'),
    punchline: i % 2 ? 'Punchline ' + i : undefined,
    styles: [STYLES[i % STYLES.length], ...(i % 5 === 0 ? ['dry'] : [])],
    topics: [['animals', 'work', 'food'][i % 3]],
    quality: (i % 10) / 10,
    edge: (i % 7 === 0 ? 2 : i % 4 === 0 ? 1 : 0) as Joke['edge'],
    source: 'test',
  }));
}

/** a seeded generator, so the tests are deterministic */
function rng(seed = 1) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

describe('probit model', () => {
  it('cdf is a CDF', () => {
    expect(cdf(0)).toBeCloseTo(0.5, 6);
    expect(cdf(1.96)).toBeCloseTo(0.975, 3);
    expect(cdf(-1.96)).toBeCloseTo(0.025, 3);
  });

  it('features cover styles, topics, edge, length, format and quality', () => {
    const [j] = makeJokes(1);
    expect(features(j).map((f) => f.f)).toEqual(['bias', 's:pun', 's:dry', 't:animals', 'e:2', 'len:short', 'fmt:single', 'q:0']);
    expect(features(j).every((f) => f.x === 1)).toBe(true);
  });

  it('learns from the content vector: jokes alike in content move together, unlike ones the other way', () => {
    // two kinds of content along the first axis, the same style for all: only the vector tells them apart
    const jokes = makeJokes(200).map((j, i) => ({ ...j, styles: ['pun'], topics: [], vec: [i % 2 ? 1.5 : -1.5, ...Array(15).fill(0)] }));
    const model: Model = new Map();
    for (const j of jokes.slice(0, 60)) learn(model, j, j.vec[0] > 0 ? 1 : 0);
    const liked = jokes.slice(100).filter((j) => j.vec[0] > 0), other = jokes.slice(100).filter((j) => j.vec[0] < 0);
    const avg = (js: Joke[]) => js.reduce((a, j) => a + predict(model, j), 0) / js.length;
    expect(avg(liked)).toBeGreaterThan(0.75);
    expect(avg(other)).toBeLessThan(0.25);
  });

  it('learns a style the user keeps laughing at, and one they never do', () => {
    const jokes = makeJokes();
    const model: Model = new Map();
    for (const j of jokes.slice(0, 120)) learn(model, j, j.styles[0] === 'dark' ? 1 : j.styles[0] === 'dad' ? 0 : (Number(j.id.slice(1)) % 2) as 0 | 1);
    expect(affinity(model, 's:dark')).toBeGreaterThan(0.75);
    expect(affinity(model, 's:dad')).toBeLessThan(0.25);
    const dark = jokes.find((j) => j.styles[0] === 'dark' && Number(j.id.slice(1)) >= 120)!;
    const dad = jokes.find((j) => j.styles[0] === 'dad' && Number(j.id.slice(1)) >= 120)!;
    expect(predict(model, dark)).toBeGreaterThan(predict(model, dad));
  });

  it('LOL counts more than funny, skip counts nothing', () => {
    const [j] = makeJokes(1);
    const a: Model = new Map(), b: Model = new Map(), c: Model = new Map();
    learn(a, j, 1); learn(b, j, 2); learn(c, j, -1);
    expect(b.get('s:pun')!.m).toBeGreaterThan(a.get('s:pun')!.m);
    expect(c.size).toBe(0);
  });

  it('replaying the same ratings gives the same model (undo = replay)', () => {
    const jokes = makeJokes();
    const byId = new Map(jokes.map((j) => [j.id, j]));
    const ratings: Rating[] = jokes.slice(0, 40).map((j, i) => ({ id: j.id, verdict: (i % 3) as 0 | 1 | 2, at: new Date(Date.now() - (1000 - i) * 1000).toISOString() }));
    expect([...train(ratings, byId)]).toEqual([...train(ratings, byId)]);
  });
});

describe('picker', () => {
  it('tours the styles first, then never repeats a joke and respects the content level', () => {
    const jokes = makeJokes();
    const byId = new Map(jokes.map((j) => [j.id, j]));
    const ratings: Rating[] = [];
    const model: Model = new Map();
    const rnd = rng(3);
    const firstStyles: string[] = [];
    for (let i = 0; i < 80; i++) {
      const j = pickNext({ jokes, ratings, model, settings: { maxEdge: 0, mode: 'explore' }, rnd })!;
      expect(j.edge).toBe(0);
      expect(ratings.some((r) => r.id === j.id)).toBe(false);
      if (i < STYLES.length) firstStyles.push(j.styles[0]);
      const verdict = j.styles.includes('nerdy') ? 2 : j.styles.includes('pun') ? 0 : 1;
      ratings.push({ id: j.id, verdict, at: new Date(Date.now() - (1000 - i) * 1000).toISOString() });
      learn(model, byId.get(j.id), verdict);
    }
    // the tour shows every style before any comes twice
    expect(new Set(firstStyles).size).toBe(STYLES.length);
    expect(TOUR_MAX).toBeGreaterThan(STYLES.length);
  });

  it('never shows a style or topic the user left out', () => {
    const jokes = makeJokes();
    const settings = { maxEdge: 2 as const, mode: 'explore' as const, hidden: { styles: ['pun'], topics: ['work'] } };
    const ratings: Rating[] = [];
    const rnd = rng(3);
    for (let i = 0; i < 60; i++) {
      const j = pickNext({ jokes, ratings, model: new Map(), settings, rnd })!;
      expect(j.styles).not.toContain('pun');
      expect(j.topics).not.toContain('work');
      ratings.push({ id: j.id, verdict: 1, at: String(i) });
    }
  });

  it('learn my taste deliberately tries the styles and topics rated least; best mode does not', () => {
    // the user has rated plenty of everything except the "nerdy" style and the "food" topic
    const jokes = makeJokes(600);
    const byId = new Map(jokes.map((j) => [j.id, j]));
    const ratings: Rating[] = jokes.filter((j) => !j.styles.includes('nerdy') && !j.topics.includes('food')).slice(0, 200)
      .map((j, i) => ({ id: j.id, verdict: (j.styles[0] === 'pun' ? 1 : 0) as 0 | 1, at: new Date(Date.now() - (1000 - i) * 1000).toISOString() }));
    const model = train(ratings, byId);
    const tried = (mode: 'explore' | 'best') => {
      const rnd = rng(8);
      let n = 0;
      for (let i = 0; i < 200; i++) {
        const j = pickNext({ jokes, ratings, model, settings: { maxEdge: 2, mode }, rnd })!;
        if (j.styles.includes('nerdy') || j.topics.includes('food')) n++;
      }
      return n / 200;
    };
    expect(tried('explore')).toBeGreaterThan(tried('best') + 0.15);
  });

  it('brings a laugh back after two weeks and a joke not got once after three days', () => {
    const day = 86_400_000, now = Date.parse('2026-06-30T12:00:00Z');
    const ago = (d: number) => new Date(now - d * day).toISOString();
    expect(dueAgain({ id: 'a', verdict: 2, at: ago(15) }, now)).toBe(true);
    expect(dueAgain({ id: 'a', verdict: 2, at: ago(5) }, now)).toBe(false);
    expect(dueAgain({ id: 'b', verdict: -1, at: ago(4) }, now)).toBe(true);
    expect(dueAgain({ id: 'b', verdict: -1, at: ago(4), again: true }, now)).toBe(false);
    expect(dueAgain({ id: 'c', verdict: 1, at: ago(90) }, now)).toBe(false);
    expect(dueAgain({ id: 'd', verdict: 2, at: 'not a date' }, now)).toBe(false);
    // in the deck: about one swipe in AGAIN_RATE⁻¹ while it is due
    const jokes = makeJokes(300).map((j) => ({ ...j, edge: 0 as const }));
    const ratings: Rating[] = jokes.slice(0, 40).map((j, i) => ({ id: j.id, verdict: i === 7 ? 2 : 1, at: ago(30 - i * 0.1) }));
    const rnd = rng(21);
    let back = 0;
    for (let i = 0; i < 600; i++) if (pickNext({ jokes, ratings, model: new Map(), settings: { maxEdge: 2, mode: 'explore' }, rnd, now })?.id === 'j7') back++;
    expect(back / 600).toBeGreaterThan(AGAIN_RATE / 2);
    expect(back / 600).toBeLessThan(AGAIN_RATE * 2);
  });

  it('best mode leans on what the user likes', () => {
    const jokes = makeJokes();
    const byId = new Map(jokes.map((j) => [j.id, j]));
    const ratings: Rating[] = jokes.filter((j) => j.edge === 0).slice(0, 60)
      .map((j, i) => ({ id: j.id, verdict: (j.styles[0] === 'nerdy' ? 2 : 0) as 0 | 2, at: new Date(Date.now() - (1000 - i) * 1000).toISOString() }));
    const model = train(ratings, byId);
    const rnd = rng(5);
    let nerdy = 0;
    const rs = [...ratings];
    for (let i = 0; i < 10; i++) {
      const j = pickNext({ jokes, ratings: rs, model, settings: { maxEdge: 0, mode: 'best' }, rnd })!;
      if (j.styles[0] === 'nerdy') nerdy++;
      rs.push({ id: j.id, verdict: 1, at: 'z' + i });
    }
    expect(nerdy).toBeGreaterThanOrEqual(7);
  });

  it('explore mode soon brings more of what the user laughs at, even with a mild taste', () => {
    const jokes = makeJokes(600);
    const rnd = rng(11);
    let liked = 0, shown = 0;
    for (let run = 0; run < 10; run++) {
      const ratings: Rating[] = [];
      const model: Model = new Map();
      for (let i = 0; i < 50; i++) {
        const j = pickNext({ jokes, ratings, model, settings: { maxEdge: 0, mode: 'explore' }, rnd })!;
        const likes = j.styles[0] === 'dark';
        if (i >= 25) { shown++; if (likes) liked++; }
        const verdict = (rnd() < (likes ? 0.65 : 0.3) ? 1 : 0) as 0 | 1;
        ratings.push({ id: j.id, verdict, at: new Date(Date.now() - (1000 - i) * 1000).toISOString() });
        learn(model, j, verdict);
      }
    }
    // a sixth of the jokes are dark: after the tour they should be at least twice that share of the deck, although a
    // quarter of the swipes deliberately go to the kinds rated least (all of them not dark, for this user)
    expect(liked / shown).toBeGreaterThan(2 / 6);
  });

  it('runs out gracefully, then offers skipped jokes again', () => {
    const jokes = makeJokes(4).map((j) => ({ ...j, edge: 0 as const }));
    const ratings: Rating[] = [{ id: 'j0', verdict: 1, at: 'a' }, { id: 'j1', verdict: -1, at: 'b' }, { id: 'j2', verdict: 0, at: 'c' }, { id: 'j3', verdict: 0, at: 'd' }];
    const j = pickNext({ jokes, ratings, model: new Map(), settings: { maxEdge: 2, mode: 'explore' } });
    expect(j?.id).toBe('j1');
    expect(pickNext({ jokes, ratings: ratings.map((r) => ({ ...r, verdict: 0 })), model: new Map(), settings: { maxEdge: 2, mode: 'explore' } })).toBeUndefined();
    // a joke not got a second time is final
    expect(pickNext({ jokes, ratings: ratings.map((r) => (r.id === 'j1' ? { ...r, again: true } : r)), model: new Map(), settings: { maxEdge: 2, mode: 'explore' } })).toBeUndefined();
  });
});

describe('profile', () => {
  it('puts the loved style first and says so', () => {
    const jokes = makeJokes();
    const byId = new Map(jokes.map((j) => [j.id, j]));
    const ratings: Rating[] = jokes.slice(0, 90).map((j, i) => ({ id: j.id, verdict: (j.styles[0] === 'dark' ? 2 : j.styles[0] === 'dad' ? 0 : Math.floor(i / 6) % 2) as 0 | 1 | 2, at: new Date(Date.now() - (1000 - i) * 1000).toISOString() }));
    const p = profile(train(ratings, byId), ratings, jokes, STYLES, ['animals', 'work', 'food']);
    expect(p.styles[0].key).toBe('dark');
    expect(p.styles[p.styles.length - 1].key).toBe('dad');
    expect(p.summary).toMatch(/dark humour/);
    expect(p.summary).toMatch(/Not really your thing: dad jokes/);
  });

  it('speaks German when the jokes are German', () => {
    const jokes = makeJokes();
    const byId = new Map(jokes.map((j) => [j.id, j]));
    const ratings: Rating[] = jokes.slice(0, 90).map((j, i) => ({ id: j.id, verdict: (j.styles[0] === 'dark' ? 2 : j.styles[0] === 'dad' ? 0 : Math.floor(i / 6) % 2) as 0 | 1 | 2, at: new Date(Date.now() - (1000 - i) * 1000).toISOString() }));
    bindLang(() => 'de');
    try {
      const p = profile(train(ratings, byId), ratings, jokes, STYLES, ['animals', 'work', 'food']);
      expect(p.summary).toMatch(/^Zum Lachen bringen dich vor allem Schwarzer Humor/);
      expect(p.summary).toMatch(/Weniger dein Ding: .*Flachwitze/);
    } finally { bindLang(() => 'en'); }
  });
});
