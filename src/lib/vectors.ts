/** A joke's content vector (tools/build-jokes/embed.ts): DIMS principal axes of a sentence embedding, each in
    standard deviations, stored as signed bytes of value × SCALE (±4 SD) in base64. */
export const DIMS = 16;
export const SCALE = 32;

export function decodeVector(b64: string): number[] {
  const bin = atob(b64);
  return Array.from({ length: bin.length }, (_, k) => ((bin.charCodeAt(k) << 24) >> 24) / SCALE);
}
