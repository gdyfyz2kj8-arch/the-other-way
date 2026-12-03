import { makeRng } from './rng';

export type Pt = { x: number; y: number };

/** Subdivide each edge, then nudge every vertex. Same seed, same wobble. */
export function wobble(pts: Pt[], seed: number, amp = 2, sub = 3): Pt[] {
  const r = makeRng(seed);
  const out: Pt[] = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    for (let s = 0; s < sub; s++) {
      const u = s / sub;
      out.push({
        x: p.x + (q.x - p.x) * u + (r.next() * 2 - 1) * amp,
        y: p.y + (q.y - p.y) * u + (r.next() * 2 - 1) * amp,
      });
    }
  });
  return out;
}
