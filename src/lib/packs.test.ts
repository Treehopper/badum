import { describe, expect, it } from 'vitest';
import { merge, parsePack } from './packs';
import { unpack, type JokePool } from './types';

const core: JokePool = {
  id: 'core-en', kind: 'core', version: '1', lang: 'en', vb: 'en-1', styles: ['pun', 'dad'], topics: ['animals', 'work'],
  sources: [{ id: 'book', name: 'A Book', author: 'An Author', year: 1914, url: 'u', license: 'public domain' }],
  jokes: [{ i: 'a', s: 'A?', p: 'A!', y: [0], t: [1], q: 0.5, e: 0, o: 0, v: 'AAAA' }],
};
const pack = (over: Partial<JokePool> = {}): JokePool => ({
  id: 'extra-en', name: 'Extra', version: '1', lang: 'en', vb: 'en-1', styles: ['dad', 'unknown'], topics: ['work'],
  sources: [{ id: 'site', name: 'A Site', url: 'v', license: 'personal use only' }],
  jokes: [
    { i: 'b', s: 'B', y: [0], t: [0], q: 0.7, e: 1, o: 0, v: 'BBBB', a: 'Someone' },
    { i: 'a', s: 'the core joke again', y: [0], t: [], q: 0.9, e: 0, o: 0 },
    { i: 'c', s: 'only an unknown style', y: [1], t: [], q: 0.9, e: 0, o: 0 },
  ],
  aliases: { old: 'b' },
  ...over,
});

describe('merge', () => {
  it('adds a pack\'s jokes with styles, topics and sources matched to the core pack', () => {
    const m = merge(core, [pack()]);
    expect(m.jokes.map((j) => j.i)).toEqual(['a', 'b']);
    const b = unpack(m).find((j) => j.id === 'b')!;
    expect(b.styles).toEqual(['dad']);
    expect(b.topics).toEqual(['work']);
    expect(b.source).toBe('site');
    expect(b.credit).toEqual({ by: 'Someone', from: 'A Site', year: undefined });
    expect(m.aliases).toEqual({ old: 'b' });
  });
  it('keeps the core joke when a pack has the same id', () => {
    expect(merge(core, [pack()]).jokes.find((j) => j.i === 'a')!.s).toBe('A?');
  });
  it('keeps a pack\'s vectors only when they share the core pack\'s basis', () => {
    expect(merge(core, [pack()]).jokes.find((j) => j.i === 'b')!.v).toBe('BBBB');
    expect(merge(core, [pack({ vb: 'en-2' })]).jokes.find((j) => j.i === 'b')!.v).toBeUndefined();
  });
  it('never credits a collection\'s maintainer as a joke\'s author: they did not write its jokes', () => {
    const maintained = pack({ sources: [{ id: 'site', name: 'A Site', author: 'Maintainer', url: 'v', license: 'x' }],
      jokes: [{ i: 'd', s: 'D', y: [0], t: [], q: 0.5, e: 0, o: 0 }] });
    expect(unpack(merge(core, [maintained])).find((j) => j.id === 'd')!.credit).toEqual({ by: undefined, from: 'A Site', year: undefined });
  });
  it('credits a book\'s author when the joke names nobody of its own', () => {
    expect(unpack(core)[0].credit).toEqual({ by: 'An Author', from: 'A Book', year: 1914 });
  });
});

describe('parsePack', () => {
  it('takes a pack and refuses anything else, the core pack included', () => {
    expect(parsePack(JSON.stringify(pack({ id: 'My Pack!' }))).id).toBe('my-pack-');
    expect(() => parsePack('{}')).toThrow('not-a-pack');
    expect(() => parsePack('nope')).toThrow('not-a-pack');
    expect(() => parsePack(JSON.stringify(core))).toThrow('not-a-pack');
    expect(() => parsePack(JSON.stringify({ ...pack(), jokes: [{ i: 1 }] }))).toThrow('not-a-pack');
  });
});
