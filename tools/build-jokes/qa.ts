/** an English "Q: … A: …" joke with the answer on the back and without the markers. More than one question or
    answer is a list of jokes, not one: undefined drops it. (German "Antwort:" and "A:" are narration and speakers.) */
export function qa(setup: string, punchline: string | undefined): { setup: string; punchline?: string } | undefined {
  const text = setup + (punchline ? '\n' + punchline : '');
  // the sources sometimes run them together: "scarf?A: It was"
  const q = text.match(/(?<=^|[\s.?!"])Q\s?:/g)?.length ?? 0, a = text.match(/(?<=^|[\s.?!"])A\s?:/g)?.length ?? 0;
  if (!q && !a) return { setup, punchline };
  if (q > 1 || a > 1) return undefined;
  const cap = (s: string) => s.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
  // without a "Q:" an "A:" in the text is just a letter ("Exhibit A: a rubber chicken"); only one opening the back is a marker
  if (!q) return { setup, punchline: punchline && /^\s*A\s?:/.test(punchline) ? cap(punchline.replace(/^\s*A\s?:\s*/, '')) : punchline };
  const m = /^\s*(?:Q\s?:\s*)?([\s\S]+?[\s.?!"])A\s?:\s*([\s\S]+)$/.exec(text);
  if (m) return { setup: cap(m[1].trim()), punchline: cap(m[2].trim()) };
  return { setup: cap(setup.replace(/^\s*Q\s?:\s*/, '')), punchline: punchline && cap(punchline.replace(/^\s*A\s?:\s*/, '')) };
}
