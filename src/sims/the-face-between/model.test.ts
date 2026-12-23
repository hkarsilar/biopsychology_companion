import { describe, expect, it } from 'vitest';
import { AT_REST } from '../shared/face';
import { rng } from '../shared/canvas';
import { between, boxes, clearest, deck, EMOTIONS, FACES, MAP, place } from './model';

describe('the face in between', () => {
  it('finds the right box for each of the six faces', () => {
    for (const e of EMOTIONS) {
      expect(clearest(FACES[e])).toBe(e);
      expect(boxes(FACES[e])[e]).toBeGreaterThan(0.7);
      const [x, y] = place(FACES[e]);
      expect(Math.hypot(x - MAP[e][0], y - MAP[e][1])).toBeLessThan(0.25);
    }
    expect(clearest(AT_REST)).toBe('none');
  });
  it('jumps in the boxes, and moves smoothly on the map', () => {
    for (const [a, b] of [['happiness', 'surprise'], ['anger', 'fear'], ['sadness', 'happiness']] as const) {
      const at = (t: number) => between(FACES[a], FACES[b], t);
      const share = [0.1, 0.9].map((t) => boxes(at(t))[a]);
      expect(share[0]).toBeGreaterThan(0.6);
      expect(share[1]).toBeLessThan(0.05);
      for (let t = 0; t < 1; t += 0.05) {
        const [p, q] = [place(at(t)), place(at(t + 0.05))];
        expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeLessThan(0.3);
      }
    }
  });
  it('mixes the cards of the test', () => {
    const d = deck(rng(3));
    expect(d.length).toBe(14);
    expect([...d].sort((x, y) => x - y)).not.toEqual(d);
  });
});
