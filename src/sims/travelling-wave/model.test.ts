import { describe, expect, it } from 'vitest';
import { alive, answer, envelope, envelopeOf, freqAt, HEARING, LENGTH_MM, loudestPlace, mmOf, niceHz, placeOf, say, waveAt, type Tone } from './model';

describe('the map along the membrane', () => {
  it('puts the lowest frequencies at the apex and the highest at the base', () => {
    expect(freqAt(0)).toBeGreaterThan(15);
    expect(freqAt(0)).toBeLessThan(25);
    expect(freqAt(1)).toBeGreaterThan(19000);
    expect(freqAt(1)).toBeLessThan(21000);
  });

  it('is the inverse of itself', () => {
    for (const hz of [100, 440, 1000, 4000, 12000]) expect(freqAt(placeOf(hz))).toBeCloseTo(hz, 2);
  });

  it('moves towards the base as the frequency rises', () => {
    const places = [100, 500, 2000, 8000].map(placeOf);
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });

  it('gives each octave about five millimetres, and a little less at the apex', () => {
    const steps = [1000, 2000, 4000, 8000, 16000].map(mmOf);
    const gaps = steps.slice(1).map((mm, i) => mm - steps[i]!);
    for (const g of gaps) expect(g).toBeCloseTo(4.8, 0);
    // The bottom of the range is squeezed: Greenwood's map is not quite logarithmic down there
    expect(mmOf(250) - mmOf(125)).toBeLessThan(gaps[0]!);
  });

  it('keeps every audible frequency on the membrane', () => {
    expect(mmOf(HEARING.lo)).toBeGreaterThanOrEqual(0);
    expect(mmOf(HEARING.hi)).toBeLessThanOrEqual(LENGTH_MM);
  });
});

describe('the travelling wave', () => {
  it('is largest at the place that belongs to the tone', () => {
    const hz = 1000;
    const xc = placeOf(hz);
    expect(envelope(hz, xc)).toBeCloseTo(1, 6);
    expect(envelope(hz, xc + 0.05)).toBeLessThan(1);
    expect(envelope(hz, xc - 0.05)).toBeLessThan(1);
  });

  it('slopes in gently from the base and stops dead past the peak', () => {
    const hz = 1000;
    const xc = placeOf(hz);
    expect(envelope(hz, xc + 0.15)).toBeGreaterThan(envelope(hz, xc - 0.15) * 5);
    expect(envelope(hz, xc - 0.2)).toBeLessThan(0.01);
  });

  it('never lets a high tone reach the apex', () => {
    expect(envelope(8000, 0.05)).toBeLessThan(1e-6);
    // while a low tone passes every place a high one uses on its way in
    expect(envelope(200, placeOf(200) + 0.1)).toBeGreaterThan(0.1);
  });

  it('swings up and down in place as the wave goes by', () => {
    const hz = 1000;
    const x = placeOf(hz);
    const samples = [0, 0.25, 0.5, 0.75].map((t) => waveAt(hz, x, t));
    expect(Math.max(...samples)).toBeGreaterThan(0.5);
    expect(Math.min(...samples)).toBeLessThan(-0.5);
  });

  it('lags further and further behind towards the apex', () => {
    const turns = 0;
    const hz = 500;
    const near = waveAt(hz, 0.9, turns);
    const far = waveAt(hz, placeOf(hz), turns);
    expect(near).not.toBeCloseTo(far, 2);
  });
});

describe('two tones at once', () => {
  const tones: Tone[] = [
    { hz: 400, level: 1 },
    { hz: 4000, level: 1 },
  ];

  it('gives two separate peaks', () => {
    const at400 = envelopeOf(tones, placeOf(400));
    const at4000 = envelopeOf(tones, placeOf(4000));
    const between = envelopeOf(tones, (placeOf(400) + placeOf(4000)) / 2);
    expect(at400).toBeGreaterThan(between);
    expect(at4000).toBeGreaterThan(between);
  });

  it('finds the louder of the two', () => {
    const quiet: Tone[] = [
      { hz: 400, level: 1 },
      { hz: 4000, level: 0.2 },
    ];
    expect(loudestPlace(quiet, null).hz).toBeGreaterThan(300);
    expect(loudestPlace(quiet, null).hz).toBeLessThan(500);
  });
});

describe('a patch of dead hair cells', () => {
  const damage = { hz: 4000, width: 0.06 };

  it('takes almost all the cells at its middle and none far away', () => {
    expect(alive(placeOf(4000), damage)).toBeLessThan(0.1);
    expect(alive(placeOf(250), damage)).toBeCloseTo(1, 3);
    expect(alive(0.5, null)).toBe(1);
  });

  it('silences the tone that belongs there and leaves the others', () => {
    const hit = answer([{ hz: 4000, level: 1 }], placeOf(4000), damage);
    const spared = answer([{ hz: 400, level: 1 }], placeOf(400), damage);
    expect(hit).toBeLessThan(0.1);
    expect(spared).toBeGreaterThan(0.9);
  });

  it('says which tone the damage has taken', () => {
    const text = say([{ hz: 4000, level: 1 }], damage);
    expect(text).toContain('4.0 kHz');
    expect(text).toContain('dead patch');
    expect(say([{ hz: 200, level: 1 }], damage)).toContain('elsewhere');
    expect(say([{ hz: 200, level: 0 }], damage)).toContain('still');
  });
});

describe('the words under the picture', () => {
  it('writes frequencies the way a person says them', () => {
    expect(niceHz(440)).toBe('440 Hz');
    expect(niceHz(1500)).toBe('1.5 kHz');
    expect(niceHz(12000)).toBe('12 kHz');
  });
});
