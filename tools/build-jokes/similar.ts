/**
 * Near-duplicate jokes: the same joke told again with other names or a few other words. `pairs` finds the
 * candidates cheaply; whether two of them are really the same joke is judged by Claude (data/dupes*.jsonl),
 * as wording alone can't tell a retold joke from two jokes on the same template ("Chuck Norris can …").
 */

export interface Text { s: string; p?: string }

/** lower case with umlauts as their ASCII spelling, which some sources use ("Buero" for "Büro") */
export const ascii = (s: string) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');

/** words, with umlauts as their ASCII spelling */
export const tokens = (s: string) => ascii(s).match(/[a-z0-9']+/g) ?? [];

/** the share of two word sequences that lines up, counting a word swapped for the same other word throughout
    (a name: "Hans … Hans" for "Fritz … Fritz") as lined up. A one-off swap doesn't count: that is just another word. */
export function aligned(a: string[], b: string[]) {
  if (!a.length || !b.length) return 0;
  const n = a.length, m = b.length;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let i = 0, j = 0, same = 0, gi = 0, gj = 0;
  // what each word of a became in b, and how often: a gap of equal length on both sides (up to three words) is a swap
  const became = new Map<string, Map<string, number>>();
  const note = (x: string, y: string) => { const to = became.get(x) ?? became.set(x, new Map()).get(x)!; to.set(y, (to.get(y) ?? 0) + 1); };
  const closeGap = () => { if (i - gi === j - gj && i - gi <= 3) for (let k = 0; k < i - gi; k++) note(a[gi + k], b[gj + k]); };
  while (i < n && j < m) {
    if (a[i] === b[j]) { closeGap(); note(a[i], b[j]); same++; i++; j++; gi = i; gj = j; }
    else if (L[i + 1][j] >= L[i][j + 1]) i++;
    else j++;
  }
  i = n; j = m; closeGap();
  let swapped = 0;
  for (const [x, to] of became) if (to.size === 1 && !to.has(x)) { const k = to.values().next().value!; if (k >= 2) swapped += k; }
  return (same + swapped) / Math.max(n, m);
}

/** two jokes' indices, how much of their words line up, and of their punchlines (0 without two) */
export interface Pair { a: number; b: number; whole: number; punch: number }

/** pairs worth a closer look: most of the words line up, or the punchlines do (the same punchline after a
    retold setup) */
export function pairs(jokes: Text[]): Pair[] {
  const all = jokes.map((j) => tokens(j.s + ' ' + (j.p ?? '')));
  const punch = jokes.map((j) => tokens(j.p ?? ''));
  const bags = all.map((t) => new Set(t.filter((w) => w.length > 2)));
  const index = new Map<string, number[]>();
  bags.forEach((b, i) => { for (const w of b) (index.get(w) ?? index.set(w, []).get(w)!).push(i); });
  const common = Math.max(50, jokes.length / 20);
  const out: Pair[] = [];
  for (let i = 0; i < jokes.length; i++) {
    const shared = new Map<number, number>();
    for (const w of bags[i]) {
      const hits = index.get(w)!;
      if (hits.length > common) continue;
      for (const k of hits) if (k > i) shared.set(k, (shared.get(k) ?? 0) + 1);
    }
    for (const [k, n] of shared) {
      if (n < 2 || n < 0.3 * Math.min(bags[i].size, bags[k].size)) continue;
      const whole = aligned(all[i], all[k]);
      const p = punch[i].length >= 2 && punch[k].length >= 2 ? aligned(punch[i], punch[k]) : 0;
      if (whole >= 0.5 || p >= 0.8) out.push({ a: i, b: k, whole: Math.round(whole * 100) / 100, punch: Math.round(p * 100) / 100 });
    }
  }
  return out;
}
