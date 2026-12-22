/**
 * Flocking after Reynolds (1987): each bird sees only birds close by and follows three habits.
 * No bird leads and no bird knows the shape of the flock. The world wraps around.
 */

export interface FlockParams {
  /** How far a bird sees, in world units (the world is 100 wide) */
  sight: number;
  separate: number;
  align: number;
  cohere: number;
}

export const defaultFlock: FlockParams = { sight: 9, separate: 1, align: 1, cohere: 1 };

export interface Hawk {
  x: number;
  y: number;
}

export class Flock {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  /** Number of neighbours each bird saw in the last step */
  readonly seen: Uint8Array;
  hawk: Hawk | null = null;
  private grid = new Map<number, number[]>();

  constructor(
    readonly n: number,
    readonly w: number,
    readonly h: number,
    public params: FlockParams,
    private rand: () => number,
  ) {
    this.x = new Float32Array(n);
    this.y = new Float32Array(n);
    this.vx = new Float32Array(n);
    this.vy = new Float32Array(n);
    this.seen = new Uint8Array(n);
    this.scatter();
  }

  scatter(): void {
    for (let i = 0; i < this.n; i++) {
      this.x[i] = this.rand() * this.w;
      this.y[i] = this.rand() * this.h;
      const a = this.rand() * Math.PI * 2;
      this.vx[i] = Math.cos(a) * 12;
      this.vy[i] = Math.sin(a) * 12;
    }
  }

  private delta(d: number, size: number): number {
    return d > size / 2 ? d - size : d < -size / 2 ? d + size : d;
  }

  private index(cell: number) {
    this.grid.clear();
    const cols = Math.max(1, Math.floor(this.w / cell));
    const rows = Math.max(1, Math.floor(this.h / cell));
    for (let i = 0; i < this.n; i++) {
      const k = Math.min(rows - 1, Math.floor((this.y[i] / this.h) * rows)) * cols + Math.min(cols - 1, Math.floor((this.x[i] / this.w) * cols));
      const list = this.grid.get(k);
      if (list) list.push(i);
      else this.grid.set(k, [i]);
    }
    return { cols, rows };
  }

  /** Birds within sight of bird i. */
  neighbours(i: number): number[] {
    const out: number[] = [];
    const r2 = this.params.sight ** 2;
    for (let j = 0; j < this.n; j++) {
      if (j === i) continue;
      const dx = this.delta(this.x[j] - this.x[i], this.w);
      const dy = this.delta(this.y[j] - this.y[i], this.h);
      if (dx * dx + dy * dy < r2) out.push(j);
    }
    return out;
  }

  step(dt: number): void {
    const { n, x, y, vx, vy, w, h, params, hawk } = this;
    const { sight } = params;
    const { cols, rows } = this.index(Math.max(sight, 4));
    const ax = new Float32Array(n);
    const ay = new Float32Array(n);
    const personal = Math.min(3.2, sight * 0.6);
    for (let i = 0; i < n; i++) {
      let count = 0;
      let sx = 0;
      let sy = 0;
      let mx = 0;
      let my = 0;
      let px = 0;
      let py = 0;
      const cx = Math.min(cols - 1, Math.floor((x[i] / w) * cols));
      const cy = Math.min(rows - 1, Math.floor((y[i] / h) * rows));
      const visited = new Set<number>();
      for (let oy = -1; oy <= 1; oy++)
        for (let ox = -1; ox <= 1; ox++) {
          const k = ((cy + oy + rows) % rows) * cols + ((cx + ox + cols) % cols);
          if (visited.has(k)) continue;
          visited.add(k);
          for (const j of this.grid.get(k) ?? []) {
            if (j === i) continue;
            const dx = this.delta(x[j] - x[i], w);
            const dy = this.delta(y[j] - y[i], h);
            const d2 = dx * dx + dy * dy;
            if (d2 >= sight * sight) continue;
            count++;
            mx += vx[j];
            my += vy[j];
            px += dx;
            py += dy;
            const d = Math.sqrt(d2) + 0.01;
            if (d < personal) {
              const push = (personal - d) / personal;
              sx -= (dx / d) * push;
              sy -= (dy / d) * push;
            }
          }
        }
      this.seen[i] = Math.min(255, count);
      if (count) {
        ax[i] += params.separate * sx * 42 + params.align * (mx / count - vx[i]) * 2.4 + params.cohere * (px / count) * 2.2;
        ay[i] += params.separate * sy * 42 + params.align * (my / count - vy[i]) * 2.4 + params.cohere * (py / count) * 2.2;
      }
      // Nobody flies perfectly straight
      ax[i] += (this.rand() - 0.5) * 26;
      ay[i] += (this.rand() - 0.5) * 26;
      if (hawk) {
        const dx = this.delta(x[i] - hawk.x, w);
        const dy = this.delta(y[i] - hawk.y, h);
        const d = Math.hypot(dx, dy) + 0.1;
        if (d < 17) {
          ax[i] += (dx / d) * (17 - d) * 22;
          ay[i] += (dy / d) * (17 - d) * 22;
        }
      }
    }
    for (let i = 0; i < n; i++) {
      vx[i] += ax[i] * dt;
      vy[i] += ay[i] * dt;
      const v = Math.hypot(vx[i], vy[i]) + 1e-6;
      const want = Math.min(26, Math.max(10, v));
      const k = (v + (want - v) * 0.6) / v;
      vx[i] *= k;
      vy[i] *= k;
      x[i] = (x[i] + vx[i] * dt + w) % w;
      y[i] = (y[i] + vy[i] * dt + h) % h;
    }
  }

  /** 1 when all birds fly the same way, near 0 when they fly in all directions. */
  order(): number {
    let sx = 0;
    let sy = 0;
    for (let i = 0; i < this.n; i++) {
      const v = Math.hypot(this.vx[i], this.vy[i]) + 1e-6;
      sx += this.vx[i] / v;
      sy += this.vy[i] / v;
    }
    return Math.hypot(sx, sy) / this.n;
  }

  /** Groups of birds linked by sight; the size of each, largest first, and the group of each bird. */
  groups(reach = Math.max(3.5, this.params.sight * 0.55)): { sizes: number[]; of: Int16Array } {
    const of = new Int16Array(this.n).fill(-1);
    const sizes: number[] = [];
    const r2 = reach * reach;
    for (let s = 0; s < this.n; s++) {
      if (of[s] >= 0) continue;
      const id = sizes.length;
      let size = 0;
      const stack = [s];
      of[s] = id;
      while (stack.length) {
        const i = stack.pop()!;
        size++;
        for (let j = 0; j < this.n; j++) {
          if (of[j] >= 0) continue;
          const dx = this.delta(this.x[j] - this.x[i], this.w);
          const dy = this.delta(this.y[j] - this.y[i], this.h);
          if (dx * dx + dy * dy < r2) {
            of[j] = id;
            stack.push(j);
          }
        }
      }
      sizes.push(size);
    }
    return { sizes, of };
  }
}
