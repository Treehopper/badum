/**
 * The taste model: Bayesian probit regression over a joke's features (styles, topics, edginess, length, format,
 * prior quality, and its content vector: what it is about and how it works, lib/vectors.ts), learned online with
 * assumed-density filtering (the AdPredictor update, with real-valued features). Every weight keeps a
 * mean and a variance, so the model knows what it does not know yet — the picker uses that to explore.
 * Pure TypeScript, no DOM: replaying the same ratings always gives the same model (undo = replay).
 */
import type { Joke, Rating, Verdict } from './types';

/** noise of a single verdict: how far one swipe can be from the model */
const BETA = 1;
const PRIOR_VAR = 1;
/** a weight's variance never drops below this, so tastes can still move after hundreds of swipes */
const MIN_VAR = 0.02;

export interface Weight { m: number; v: number }

/** a feature and its value: 1 for a style, topic or bucket the joke has, a coordinate for the content vector */
export interface Feature { f: string; x: number }

/** how much the content vector counts: its 16 coordinates are each about ±1, so together they weigh about as much
    as one style before any swipe (tuned by simulation: a stronger pull learns content faster but follows noise) */
export const VEC_WEIGHT = 0.25;

export type Model = Map<string, Weight>;

export function lengthBucket(j: Joke) {
  const n = j.setup.length + (j.punchline?.length ?? 0);
  return n < 90 ? 'short' : n < 200 ? 'medium' : 'long';
}

export function qualityBucket(q: number) {
  return Math.max(0, Math.min(4, Math.floor(q * 5)));
}

const one = (f: string): Feature => ({ f, x: 1 });

export function features(j: Joke): Feature[] {
  return [
    one('bias'),
    ...j.styles.map((s) => one('s:' + s)),
    ...j.topics.map((t) => one('t:' + t)),
    one('e:' + j.edge),
    one('len:' + lengthBucket(j)),
    one('fmt:' + (j.punchline ? 'twopart' : 'single')),
    one('q:' + qualityBucket(j.quality)),
    ...(j.vec ?? []).map((x, k) => ({ f: 'v:' + k, x: x * VEC_WEIGHT })),
  ];
}

/** before any swipe, better-rated jokes are a bit more likely to land */
function prior(f: string): Weight {
  if (f.startsWith('q:')) return { m: (Number(f.slice(2)) - 2) * 0.25, v: 0.3 };
  return { m: 0, v: PRIOR_VAR };
}

export function weight(model: Model, f: string): Weight {
  return model.get(f) ?? prior(f);
}

const SQRT2PI = Math.sqrt(2 * Math.PI);
const pdf = (x: number) => Math.exp(-x * x / 2) / SQRT2PI;
/** standard normal CDF (Abramowitz–Stegun 7.1.26 via erf) */
export function cdf(x: number) {
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  return x >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

/** one observation: y = +1 funny, -1 not funny */
export function observe(model: Model, fs: Feature[], y: 1 | -1) {
  const ws = fs.map(({ f }) => weight(model, f));
  const mean = ws.reduce((a, w, i) => a + fs[i].x * w.m, 0);
  const s2 = BETA * BETA + ws.reduce((a, w, i) => a + fs[i].x * fs[i].x * w.v, 0);
  const s = Math.sqrt(s2);
  const t = (y * mean) / s;
  // v(t) = φ(t)/Φ(t), computed stably for very negative t
  const c = cdf(t);
  const vt = c > 1e-12 ? pdf(t) / c : -t;
  const wt = vt * (vt + t);
  fs.forEach(({ f, x }, i) => {
    const w = ws[i];
    model.set(f, { m: w.m + y * x * (w.v / s) * vt, v: Math.max(MIN_VAR, w.v * (1 - ((x * x * w.v) / s2) * wt)) });
  });
}

const verdictSteps: Record<Verdict, (1 | -1)[]> = { 2: [1, 1], 1: [1], 0: [-1], [-1]: [] };

export function train(ratings: Rating[], byId: Map<string, Joke>): Model {
  const model: Model = new Map();
  for (const r of ratings) learn(model, byId.get(r.id), r.verdict);
  return model;
}

export function learn(model: Model, joke: Joke | undefined, verdict: Verdict) {
  if (!joke) return;
  const fs = features(joke);
  for (const y of verdictSteps[verdict]) observe(model, fs, y);
}

/** probability the joke lands, with the weights' uncertainty folded in */
export function predict(model: Model, joke: Joke): number {
  let mean = 0, v = BETA * BETA;
  for (const { f, x } of features(joke)) { const w = weight(model, f); mean += x * w.m; v += x * x * w.v; }
  return cdf(mean / Math.sqrt(v));
}

/** one draw of the joke's score from the posterior (Thompson sampling), given a shared draw of the weights */
export function sampledScore(draw: (f: string) => number, joke: Joke): number {
  let s = 0;
  for (const { f, x } of features(joke)) s += x * draw(f);
  return s;
}

/** `spread` scales the posterior's spread: below 1 the draws stay closer to what the model already believes */
export function weightSampler(model: Model, rnd: () => number, spread = 1) {
  const cache = new Map<string, number>();
  return (f: string) => {
    let x = cache.get(f);
    if (x === undefined) {
      const w = weight(model, f);
      x = w.m + spread * Math.sqrt(w.v) * gaussian(rnd);
      cache.set(f, x);
    }
    return x;
  };
}

export function gaussian(rnd: () => number) {
  const u = Math.max(1e-12, rnd()), v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** chance that a typical joke with this one feature lands */
export function affinity(model: Model, f: string): number {
  const b = weight(model, 'bias'), w = weight(model, f);
  return cdf((b.m + w.m) / Math.sqrt(BETA * BETA + b.v + w.v));
}
