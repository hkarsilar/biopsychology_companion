/** Dark cells of a grid as one SVG path, one step per run of cells. Keeps pictures made of cells small. */
export function cellsPath(w: number, h: number, on: (x: number, y: number) => boolean): string {
  let d = '';
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!on(x, y)) continue;
      let n = 1;
      while (x + n < w && on(x + n, y)) n++;
      d += `M${x},${y}h${n}v1h-${n}z`;
      x += n;
    }
  return d;
}

/** The same random numbers in every build */
export function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
