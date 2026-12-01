/**
 * Step 3 of the joke pool: what each joke is about and how it works, as 16 numbers. A multilingual sentence
 * model (paraphrase-multilingual-MiniLM-L12-v2, run locally with Transformers.js) embeds every joke of both packs
 * (assemble.ts writes them together to .cache/[de/]pool-all.json); PCA keeps the 16 directions in which this pool's jokes differ most, each scaled to
 * unit variance and stored as one signed byte (data/vectors.<lang>.json, committed). assemble.ts attaches them
 * to the pool, and the taste model learns a weight per direction next to styles and topics: jokes alike in
 * content and mechanism move together, which styles alone can't express.
 *
 *   npx tsx tools/build-jokes/embed.ts --lang=en   # then assemble.ts again
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { env, pipeline } from '@huggingface/transformers';
import type { JokePool } from '../../src/lib/types.ts';
import { DIMS, SCALE } from '../../src/lib/vectors.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const lang = process.argv.find((a) => a.startsWith('--lang='))?.slice(7) ?? 'en';
const MODEL = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2';

env.cacheDir = root + '.cache/models/';
const pool = JSON.parse(readFileSync(root + `.cache/${lang === 'en' ? '' : lang + '/'}pool-all.json`, 'utf8')) as JokePool;
const embed = await pipeline('feature-extraction', MODEL, { dtype: 'q8' });

const texts = pool.jokes.map((j) => j.s + (j.p ? '\n' + j.p : ''));
const rows: Float64Array[] = [];
for (let i = 0; i < texts.length; i += 64) {
  const out = await embed(texts.slice(i, i + 64), { pooling: 'mean', normalize: true });
  const [n, d] = out.dims as [number, number];
  for (let k = 0; k < n; k++) rows.push(Float64Array.from((out.data as Float32Array).subarray(k * d, (k + 1) * d)));
  process.stdout.write(`\r${Math.min(i + 64, texts.length)} / ${texts.length}`);
}
console.log();

// PCA: the covariance of the centred embeddings, its top eigenvectors by power iteration with deflation
const d = rows[0].length, n = rows.length;
const mean = new Float64Array(d);
for (const r of rows) for (let k = 0; k < d; k++) mean[k] += r[k] / n;
const centred = rows.map((r) => r.map((x, k) => x - mean[k]));
const cov = Array.from({ length: d }, () => new Float64Array(d));
for (const r of centred) for (let a = 0; a < d; a++) { const ra = r[a]; if (ra) for (let b = a; b < d; b++) cov[a][b] += ra * r[b]; }
for (let a = 0; a < d; a++) for (let b = a; b < d; b++) cov[b][a] = cov[a][b] /= n - 1;

const dot = (x: Float64Array, y: Float64Array) => x.reduce((s, v, k) => s + v * y[k], 0);
const axes: Float64Array[] = [], variances: number[] = [];
for (let c = 0; c < DIMS; c++) {
  let v = Float64Array.from({ length: d }, (_, k) => Math.sin(k * 7.13 + c * 1.7 + 1));
  let lambda = 0;
  for (let it = 0; it < 300; it++) {
    const w = new Float64Array(d);
    for (let a = 0; a < d; a++) w[a] = dot(cov[a], v);
    for (const u of axes) { const p = dot(w, u); for (let k = 0; k < d; k++) w[k] -= p * u[k]; }
    const norm = Math.sqrt(dot(w, w));
    v = w.map((x) => x / norm);
    if (Math.abs(norm - lambda) < 1e-10 * norm) { lambda = norm; break; }
    lambda = norm;
  }
  axes.push(v);
  variances.push(lambda);
}

// each joke's position on each axis in standard deviations, as a signed byte
const vectors: Record<string, string> = {};
pool.jokes.forEach((j, i) => {
  const bytes = Int8Array.from(axes, (u, c) => Math.max(-127, Math.min(127, Math.round((dot(centred[i], u) / Math.sqrt(variances[c])) * SCALE))));
  vectors[j.i] = Buffer.from(bytes.buffer).toString('base64');
});
mkdirSync(root + 'data', { recursive: true });
// the basis names this PCA: a pack's vectors only mean something next to vectors of the same basis
const basis = `${lang}-${new Date().toISOString().slice(0, 10)}`;
writeFileSync(root + `data/vectors.${lang}.json`, JSON.stringify({ model: MODEL, basis, dims: DIMS, scale: SCALE, vectors }));
const total = variances.reduce((a, b) => a + b, 0), all = cov.reduce((a, row, k) => a + row[k], 0);
console.log(`${n} jokes, ${DIMS} axes keep ${Math.round((100 * total) / all)}% of the embeddings' variance`);
// the full embeddings, for experiments (not committed)
writeFileSync(root + `.cache/${lang === 'en' ? '' : lang + '/'}embeddings.json`, JSON.stringify(Object.fromEntries(pool.jokes.map((j, i) => [j.i, Array.from(rows[i], (x) => Math.round(x * 1e4) / 1e4)]))));
