/** Blur a picture with see-through parts: three box filters in a row, which is nearly a bell curve. `r` is the radius of the blurred spot in pixels. */
export function blur(img: ImageData, r: number): ImageData {
  if (r < 0.35) return img;
  const { width: w, height: h } = img;
  let a = new Float32Array(w * h * 4);
  let b = new Float32Array(w * h * 4);
  for (let i = 0; i < a.length; i += 4) {
    const al = img.data[i + 3] / 255;
    a[i] = img.data[i] * al;
    a[i + 1] = img.data[i + 1] * al;
    a[i + 2] = img.data[i + 2] * al;
    a[i + 3] = al;
  }
  // Three boxes of half width k (it may be a fraction) spread as much as an even disc of radius r
  const k = Math.max(0.1, (Math.sqrt(1 + r * r) - 1) / 2);
  for (let pass = 0; pass < 3; pass++) {
    box(a, b, w, h, 4, w * 4, k);
    box(b, a, h, w, w * 4, 4, k);
  }
  const out = new ImageData(w, h);
  for (let i = 0; i < a.length; i += 4) {
    const al = a[i + 3];
    if (al <= 0.002) continue;
    out.data[i] = a[i] / al;
    out.data[i + 1] = a[i + 1] / al;
    out.data[i + 2] = a[i + 2] / al;
    out.data[i + 3] = al * 255;
  }
  return out;
}

/** A running mean along lines of n points; `step` from point to point, `line` from line to line. Edges are repeated. */
function box(src: Float32Array, dst: Float32Array, n: number, lines: number, step: number, line: number, k: number): void {
  const whole = Math.floor(k);
  const part = k - whole;
  const norm = 1 / (2 * k + 1);
  for (let l = 0; l < lines; l++)
    for (let c = 0; c < 4; c++) {
      const o = l * line + c;
      const at = (i: number) => src[o + Math.min(n - 1, Math.max(0, i)) * step];
      let sum = 0;
      for (let i = -whole; i <= whole; i++) sum += at(i);
      for (let i = 0; i < n; i++) {
        dst[o + i * step] = (sum + part * (at(i - whole - 1) + at(i + whole + 1))) * norm;
        sum += at(i + whole + 1) - at(i - whole);
      }
    }
}
