/** Roughly how wide a line of text is, in units of its size. Good enough for the boxes that hide key words. */
export function textWidth(line: string, bold = false): number {
  let w = 0;
  for (const c of line) {
    if (/[iljtfrI.,:;'’|! ]/.test(c)) w += 0.31;
    else if (/[mwMW—]/.test(c)) w += 0.84;
    else if (/[A-Z]/.test(c)) w += 0.63;
    else w += 0.535;
  }
  return w * (bold ? 1.05 : 1);
}
