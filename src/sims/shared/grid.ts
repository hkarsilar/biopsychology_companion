/**
 * A square grid of buttons that you can paint by dragging, with arrow keys to move over it.
 * The buttons carry data-i = 0, 1, 2 … row by row; exactly one of them has tabindex 0.
 * `act(i, start)`: start is true for the first point of a stroke, so it can choose what to paint.
 */
export function wireGrid(root: ShadowRoot, sel: string, n: number, act: (i: number, start: boolean) => void): void {
  const grid = root.querySelector<HTMLElement>(sel)!;
  const cells = [...grid.querySelectorAll<HTMLButtonElement>('button')];
  let painting = false;
  let last = -1;
  grid.addEventListener('pointerdown', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!b) return;
    painting = true;
    last = Number(b.dataset.i);
    act(last, true);
  });
  grid.addEventListener('pointermove', (e) => {
    if (!painting) return;
    const b = root.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLButtonElement>(`${sel} button`);
    const i = b ? Number(b.dataset.i) : -1;
    if (i < 0 || i === last) return;
    last = i;
    act(i, false);
  });
  const stop = () => (painting = false);
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);
  grid.addEventListener('click', (e) => {
    // Pointer clicks were handled on pointerdown; this is for the keyboard.
    if ((e as MouseEvent).detail !== 0) return;
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (b) act(Number(b.dataset.i), true);
  });
  grid.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[(e as KeyboardEvent).key];
    if (!step) return;
    e.preventDefault();
    const i = cells.indexOf(root.activeElement as HTMLButtonElement);
    const j = i + step;
    if (j < 0 || j >= cells.length || (Math.abs(step) === 1 && Math.floor(i / n) !== Math.floor(j / n))) return;
    cells[i].tabIndex = -1;
    cells[j].tabIndex = 0;
    cells[j].focus();
  });
}
