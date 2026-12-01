/**
 * The shareable taste card: a 1080×1350 PNG (a portrait post) in the current theme's colours, with the style the
 * user laughs at most, their top styles and topics, the joke that got them, and their numbers.
 * Drawn ahead of time (Taste.svelte), as iOS only opens the share sheet straight from a tap.
 */
import { t } from './i18n';

export interface CardInput {
  styles: { label: string; affinity: number }[];
  topics: string[];
  favourite?: { setup: string; punchline?: string; lol: boolean };
  rated: number;
  funnyShare: number;
  lol: number;
}

const W = 1080, H = 1350, PAD = 84;
const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, system-ui, sans-serif';
const ROUNDED = 'ui-rounded, "SF Pro Rounded", ' + FONT;

/** the theme's colours, as the page has them now */
function palette() {
  const cs = getComputedStyle(document.documentElement);
  const v = (name: string) => cs.getPropertyValue(name).trim();
  return { bg: v('--bg'), card: v('--card'), text: v('--text'), muted: v('--muted'), accent: v('--accent'), good: v('--good'), line: v('--line'), surface2: v('--surface-2') };
}

/** lines of at most `width` px; the last one ends in … when the text doesn't fit in `max` lines */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, max: number) {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? line + ' ' + word : word;
      if (ctx.measureText(next).width <= width || !line) line = next;
      else { lines.push(line); line = word; }
    }
    if (line) lines.push(line);
  }
  if (lines.length <= max) return lines;
  const cut = lines.slice(0, max);
  let last = cut[max - 1];
  while (last && ctx.measureText(last + '…').width > width) last = last.replace(/\s*\S+$/, '');
  cut[max - 1] = last + '…';
  return cut;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export async function drawCard(input: CardInput): Promise<Blob> {
  const c = palette();
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const d = t();

  // background with a glow of the accent at the top, as the app has
  ctx.fillStyle = c.bg; ctx.fillRect(0, 0, W, H);
  if (/^#[0-9a-f]{6}$/i.test(c.accent)) {
    const glow = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, W * 0.9);
    glow.addColorStop(0, c.accent + '40'); glow.addColorStop(1, c.accent + '00');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  }

  let y = PAD + 10;
  ctx.textBaseline = 'top';
  ctx.fillStyle = c.accent; ctx.font = `800 34px ${FONT}`;
  ctx.fillText(d.cardTitle.toUpperCase(), PAD, y);
  y += 70;

  // the headline: the style laughed at most
  const top = input.styles[0];
  ctx.fillStyle = c.muted; ctx.font = `600 40px ${FONT}`;
  ctx.fillText(d.cardLaughsAt, PAD, y);
  y += 56;
  ctx.fillStyle = c.text; ctx.font = `800 96px ${ROUNDED}`;
  for (const line of wrap(ctx, top ? top.label : '–', W - 2 * PAD, 2)) { ctx.fillText(line, PAD, y); y += 108; }
  y += 24;

  // top styles as bars
  ctx.fillStyle = c.muted; ctx.font = `700 30px ${FONT}`;
  ctx.fillText(d.cardTopStyles.toUpperCase(), PAD, y);
  y += 54;
  for (const s of input.styles.slice(0, 3)) {
    ctx.fillStyle = c.text; ctx.font = `600 38px ${FONT}`;
    ctx.fillText(s.label, PAD, y);
    const pct = Math.round(s.affinity * 100) + '%';
    ctx.textAlign = 'right'; ctx.fillStyle = c.muted; ctx.fillText(pct, W - PAD, y); ctx.textAlign = 'left';
    y += 50;
    ctx.fillStyle = c.surface2; roundRect(ctx, PAD, y, W - 2 * PAD, 16, 8); ctx.fill();
    ctx.fillStyle = c.accent; roundRect(ctx, PAD, y, Math.max(16, (W - 2 * PAD) * s.affinity), 16, 8); ctx.fill();
    y += 38;
  }

  // favourite topics as chips
  if (input.topics.length) {
    y += 8;
    ctx.fillStyle = c.muted; ctx.font = `700 30px ${FONT}`;
    ctx.fillText(d.cardTopics.toUpperCase(), PAD, y);
    y += 50;
    let x = PAD;
    ctx.font = `600 34px ${FONT}`;
    for (const topic of input.topics.slice(0, 3)) {
      const w = ctx.measureText(topic).width + 48;
      if (x + w > W - PAD) break;
      ctx.fillStyle = c.surface2; roundRect(ctx, x, y, w, 60, 30); ctx.fill();
      ctx.fillStyle = c.text; ctx.fillText(topic, x + 24, y + 12);
      x += w + 16;
    }
    y += 88;
  }

  // the joke that got them, on a card like the app's
  const statsY = H - PAD - 140;
  if (input.favourite) {
    const room = statsY - 36 - y;
    const f = input.favourite, width = W - 2 * PAD - 80;
    // the whole joke if it fits, in a smaller size if need be: a one-liner's punchline is its last words. Only a joke
    // too long even at the smallest size is shortened: the setup with …, the punchline always in full (two lines)
    let size = 36, setup: string[] = [], punch: string[] = [];
    for (size of [36, 32, 28, 25]) {
      const fits = Math.floor((room - 110) / (size * 1.34));
      ctx.font = `800 ${size}px ${ROUNDED}`;
      punch = f.punchline ? wrap(ctx, f.punchline, width, 2) : [];
      ctx.font = `600 ${size}px ${ROUNDED}`;
      setup = wrap(ctx, f.setup, width, Math.max(0, fits - punch.length));
      if (setup.length + punch.length <= fits && !setup.at(-1)?.endsWith('…')) break;
    }
    const lh = Math.round(size * 1.34);
    if (setup.length) {
      const h = 100 + (setup.length + punch.length) * lh + (punch.length ? 14 : 0);
      ctx.fillStyle = c.card; roundRect(ctx, PAD, y, W - 2 * PAD, h, 36); ctx.fill();
      ctx.fillStyle = c.muted; ctx.font = `700 28px ${FONT}`;
      ctx.fillText((f.lol ? '😂 ' : '😄 ') + d.cardFavourite.toUpperCase(), PAD + 40, y + 36);
      let ly = y + 84;
      ctx.fillStyle = c.text; ctx.font = `600 ${size}px ${ROUNDED}`;
      for (const line of setup) { ctx.fillText(line, PAD + 40, ly); ly += lh; }
      ly += 14;
      ctx.fillStyle = c.accent; ctx.font = `800 ${size}px ${ROUNDED}`;
      for (const line of punch) { ctx.fillText(line, PAD + 40, ly); ly += lh; }
    }
  }

  // the numbers
  const stats = [[String(input.rated), d.rated], [Math.round(input.funnyShare * 100) + '%', d.funny], [String(input.lol), d.lol]];
  const colW = (W - 2 * PAD) / 3;
  stats.forEach(([n, l], i) => {
    const x = PAD + i * colW;
    ctx.fillStyle = c.text; ctx.font = `800 64px ${FONT}`; ctx.fillText(n, x, statsY);
    ctx.fillStyle = c.muted; ctx.font = `600 28px ${FONT}`; ctx.fillText(l, x, statsY + 76);
  });
  ctx.fillStyle = c.muted; ctx.font = `600 26px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText(d.cardFooter, W / 2, H - PAD + 20);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'));
}
