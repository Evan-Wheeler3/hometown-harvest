/** Assemble closed rings from way chains (for multipolygon relations). */

/**
 * Join node-id chains end to end into rings. Chains that cannot be closed are
 * returned in `open`.
 */
export function assembleRings(chains: number[][]): { closed: number[][]; open: number[][] } {
  const pending = chains.filter((c) => c.length >= 2).map((c) => c.slice());
  const closed: number[][] = [];
  const open: number[][] = [];
  while (pending.length) {
    let ring = pending.pop()!;
    let grew = true;
    while (ring[0] !== ring[ring.length - 1] && grew) {
      grew = false;
      const end = ring[ring.length - 1];
      const start = ring[0];
      for (let i = 0; i < pending.length; i++) {
        const c = pending[i];
        if (c[0] === end) ring = ring.concat(c.slice(1));
        else if (c[c.length - 1] === end) ring = ring.concat(c.slice(0, -1).reverse());
        else if (c[c.length - 1] === start) ring = c.concat(ring.slice(1));
        else if (c[0] === start) ring = c.slice().reverse().concat(ring.slice(1));
        else continue;
        pending.splice(i, 1);
        grew = true;
        break;
      }
    }
    if (ring.length >= 4 && ring[0] === ring[ring.length - 1]) closed.push(ring);
    else open.push(ring);
  }
  return { closed, open };
}

type P = [number, number];

/**
 * Close coordinate chains whose missing members lie outside the fetched area:
 * repeatedly join each chain's end to the nearest free endpoint (another
 * chain's start or end, or its own start). Joins happen in the same place the
 * missing ways would be, so rivers crossing the map edge stay rivers.
 */
export function closeOpenChains(chains: P[][]): P[][] {
  const pending = chains.filter((c) => c.length >= 2).map((c) => c.slice());
  const rings: P[][] = [];
  const d = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  while (pending.length) {
    let ring = pending.pop()!;
    for (;;) {
      const end = ring[ring.length - 1];
      let best = d(end, ring[0]);
      let bestIdx = -1;
      let reverse = false;
      for (let i = 0; i < pending.length; i++) {
        const c = pending[i];
        const ds = d(end, c[0]);
        const de = d(end, c[c.length - 1]);
        if (ds < best) {
          best = ds;
          bestIdx = i;
          reverse = false;
        }
        if (de < best) {
          best = de;
          bestIdx = i;
          reverse = true;
        }
      }
      if (bestIdx < 0) break;
      const next = pending.splice(bestIdx, 1)[0];
      ring = ring.concat(reverse ? next.reverse() : next);
    }
    if (ring.length >= 3) rings.push([...ring, ring[0]]);
  }
  return rings;
}
