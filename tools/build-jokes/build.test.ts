import { describe, expect, it } from 'vitest';
import { qa } from './qa';
import { aligned, pairs, tokens } from './similar';

describe('qa', () => {
  it('puts the answer on the back without the markers', () => {
    expect(qa('Q: why did the blonde return the scarf?A: It was too tight.', undefined)).toEqual({ setup: 'Why did the blonde return the scarf?', punchline: 'It was too tight.' });
    expect(qa('Q : How much space will be freed up?', 'A: 1 GB')).toEqual({ setup: 'How much space will be freed up?', punchline: '1 GB' });
  });
  it('reads an "A:" without a "Q:" as a letter, unless it opens the back', () => {
    expect(qa('The lawyer held up Exhibit A: a rubber chicken.', undefined)).toEqual({ setup: 'The lawyer held up Exhibit A: a rubber chicken.', punchline: undefined });
    expect(qa('My blood type is A: positive!', undefined)?.punchline).toBeUndefined();
    expect(qa('How many managers does it take?', 'A: We formed a task force.')).toEqual({ setup: 'How many managers does it take?', punchline: 'We formed a task force.' });
  });
  it('drops lists of several questions and leaves other jokes alone', () => {
    expect(qa('Q: What has four legs? A: A dog. Q: And two? A: A bird.', undefined)).toBeUndefined();
    expect(qa('Why did the chicken cross the road?', 'To get to the other side.')).toEqual({ setup: 'Why did the chicken cross the road?', punchline: 'To get to the other side.' });
  });
});

describe('similar', () => {
  it('counts a name swapped throughout as lined up', () => {
    const a = tokens('Hans asks Grete for a pen. Hans gets a pencil.'), b = tokens('Fritz asks Grete for a pen. Fritz gets a pencil.');
    expect(aligned(a, b)).toBe(1);
    expect(aligned(a, tokens('Hans asks Grete for a pen. Fritz gets a pencil.'))).toBeLessThan(1);
  });
  it('pairs retold jokes, including a shared punchline after another setup, but not unrelated ones', () => {
    const found = pairs([
      { s: 'Warum gehen Ameisen nicht in die Kirche?', p: 'Weil sie Insekten sind.' },
      { s: 'Warum gehen Fliegen nicht in die Kirche?', p: 'Weil sie Insekten sind.' },
      { s: 'Was sagt der Tornado zur Palme?', p: 'Halt die Nüsse fest, jetzt wird geblasen!' },
      { s: 'Was sagt der Wirbelsturm zur Palme?', p: 'Halt die Nüsse fest, jetzt wird geblasen!' },
      { s: 'Warum können Dinosaurier nicht klatschen?', p: 'Weil sie ausgestorben sind.' },
    ]).map(({ a, b }) => [a, b]);
    expect(found).toContainEqual([0, 1]);
    expect(found).toContainEqual([2, 3]);
    expect(found.some(([a, b]) => a === 4 || b === 4)).toBe(false);
  });
});
