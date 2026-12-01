/** The taste profile shown on the Taste screen: what the model has learned, per style and topic, in words. */
import { affinity, weight, type Model } from './model';
import type { Joke, Rating } from './types';
import { t } from './i18n';

export interface Trait {
  key: string;
  kind: 's' | 't';
  /** chance a typical joke with this trait lands, 0–1 */
  affinity: number;
  /** 0–1: how sure the model is (from the weight's variance) */
  confidence: number;
  seen: number;
  funny: number;
}

export interface Profile {
  rated: number;
  funny: number;
  lol: number;
  styles: Trait[];
  topics: Trait[];
  summary: string;
}

/** a style's or topic's name in the interface language */
export function label(key: string, kind: 's' | 't' = 's') {
  const d = t();
  return (kind === 's' ? d.styleLabels[key] : d.topicLabels[key]) ?? key[0].toUpperCase() + key.slice(1);
}

export function profile(model: Model, ratings: Rating[], jokes: Joke[], styles: string[], topics: string[]): Profile {
  const byId = new Map(jokes.map((j) => [j.id, j]));
  const counts = new Map<string, { seen: number; funny: number }>();
  let rated = 0, funny = 0, lol = 0;
  for (const r of ratings) {
    const j = byId.get(r.id);
    if (!j || r.verdict === -1) continue;
    rated++;
    if (r.verdict > 0) funny++;
    if (r.verdict === 2) lol++;
    for (const k of [...j.styles.map((s) => 's:' + s), ...j.topics.map((t) => 't:' + t)]) {
      const c = counts.get(k) ?? { seen: 0, funny: 0 };
      c.seen++;
      if (r.verdict > 0) c.funny++;
      counts.set(k, c);
    }
  }
  const trait = (kind: 's' | 't') => (key: string): Trait => {
    const f = kind + ':' + key;
    const c = counts.get(f) ?? { seen: 0, funny: 0 };
    return { key, kind, affinity: affinity(model, f), confidence: Math.max(0, Math.min(1, 1 - weight(model, f).v)), ...c };
  };
  const byAffinity = (a: Trait, b: Trait) => b.affinity - a.affinity;
  const s = styles.map(trait('s')).sort(byAffinity);
  const t = topics.map(trait('t')).sort(byAffinity);
  return { rated, funny, lol, styles: s, topics: t, summary: summarise(s, t, rated) };
}

export function summarise(styles: Trait[], topics: Trait[], rated: number): string {
  const d = t();
  if (rated < 10) return d.summaryFew;
  const sure = (x: Trait) => x.seen >= 3;
  const loves = styles.filter((x) => sure(x) && x.affinity >= 0.6).slice(0, 3).map((x) => label(x.key));
  const hates = styles.filter((x) => sure(x) && x.affinity <= 0.35).reverse().slice(0, 2).map((x) => label(x.key));
  const likesTopics = topics.filter((x) => sure(x) && x.affinity >= 0.6).slice(0, 3).map((x) => label(x.key, 't'));
  return d.summary(loves, likesTopics, hates);
}
