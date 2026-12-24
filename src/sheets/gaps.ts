/**
 * The three versions of a cheat sheet: everything, with gaps, and only the titles.
 * With gaps, every key word (`.k`) becomes a button that shows its word. With titles only, every box has a button
 * that shows what belongs into it. The address keeps the choice (?version=gaps), so a teacher can link to a version.
 */
export type Version = 'full' | 'gaps' | 'titles';
const isVersion = (v: string | null): v is Version => v === 'full' || v === 'gaps' || v === 'titles';

export function setUpSheet(root: ParentNode = document): void {
  const sheet = root.querySelector<HTMLElement>('.sheet');
  const tools = root.querySelector<HTMLElement>('.sheet-tools');
  if (!sheet || !tools) return;
  const keys = [...sheet.querySelectorAll<HTMLElement | SVGElement>('.k')];
  const say = tools.querySelector<HTMLElement>('.say-gaps')!;
  const word = tools.querySelector<HTMLElement>('.say-word')!;
  const all = tools.querySelector<HTMLButtonElement>('.all')!;
  const radios = [...tools.querySelectorAll<HTMLInputElement>('input[name="version"]')];
  let version: Version = 'full';

  const boxes = [...sheet.querySelectorAll<HTMLElement>('.sheet-box:not(.always)')].map((box) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'show-box no-print';
    const name = box.querySelector('h2')!.textContent!.trim();
    const set = (open: boolean) => {
      box.classList.toggle('open', open);
      button.textContent = open ? 'Hide' : 'Show';
      button.setAttribute('aria-label', `${open ? 'Hide' : 'Show'}: ${name}`);
      button.setAttribute('aria-expanded', String(open));
    };
    button.addEventListener('click', () => {
      set(!box.classList.contains('open'));
      tell();
    });
    return { box, button, set };
  });

  const count = () => (version === 'gaps' ? keys.filter((k) => k.classList.contains('shown')).length : boxes.filter((b) => b.box.classList.contains('open')).length);
  const total = () => (version === 'gaps' ? keys.length : boxes.length);
  const tell = () => {
    const [n, of] = [count(), total()];
    if (version === 'full') say.textContent = '';
    else if (version === 'gaps') say.textContent = n === 0 ? `${of} gaps. Say the word first, then press on its gap.` : n === of ? `All ${of} words are there again.` : `You looked at ${n} of ${of} words.`;
    else say.textContent = n === 0 ? `${of} empty boxes. Write or draw on paper what belongs into them, then compare.` : n === of ? `All ${of} boxes are full again.` : `You opened ${n} of ${of} boxes.`;
    all.hidden = version === 'full';
    all.textContent = n === of ? 'Hide them again' : version === 'gaps' ? 'Show all words' : 'Show all boxes';
  };
  const close = (k: Element, i: number) => {
    k.classList.remove('shown');
    k.setAttribute('role', 'button');
    k.setAttribute('tabindex', '0');
    k.setAttribute('aria-label', `Gap ${i + 1}: show the word`);
  };
  const open = (k: Element) => {
    k.classList.add('shown');
    k.removeAttribute('role');
    k.removeAttribute('aria-label');
    // The focus stays where it is, so that Tab goes on to the next gap
    if (document.activeElement === k) k.setAttribute('tabindex', '-1');
    else k.removeAttribute('tabindex');
  };
  const set = (to: Version) => {
    version = to;
    sheet.classList.toggle('gaps', to === 'gaps');
    sheet.classList.toggle('titles', to === 'titles');
    keys.forEach((k, i) => (to === 'gaps' ? close(k, i) : open(k)));
    if (to !== 'gaps') for (const k of keys) k.classList.remove('shown');
    for (const b of boxes) {
      b.set(false);
      if (to === 'titles') b.box.querySelector('header')!.append(b.button);
      else b.button.remove();
    }
    for (const r of radios) r.checked = r.value === to;
    const u = new URL(location.href);
    if (to === 'full') u.searchParams.delete('version');
    else u.searchParams.set('version', to);
    history.replaceState(history.state, '', u);
    word.textContent = '';
    tell();
  };
  const show = (e: Event) => {
    const k = (e.target as Element).closest?.('.k');
    if (version !== 'gaps' || !k || k.classList.contains('shown')) return;
    e.preventDefault();
    open(k);
    word.textContent = k.textContent!.trim();
    tell();
  };
  sheet.addEventListener('click', show);
  sheet.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') show(e);
  });
  for (const r of radios) r.addEventListener('change', () => set(r.value as Version));
  all.addEventListener('click', () => {
    const hide = count() === total();
    if (version === 'gaps') keys.forEach(hide ? close : open);
    else for (const b of boxes) b.set(!hide);
    word.textContent = '';
    tell();
  });
  tools.querySelector('.print')!.addEventListener('click', () => print());
  const asked = new URLSearchParams(location.search).get('version');
  set(isVersion(asked) ? asked : 'full');
  tools.dataset.ready = '';
}

/** The overview: all nine sheets on nine pages, in the version that was asked for */
export function setUpPile(root: ParentNode = document): void {
  const tools = root.querySelector<HTMLElement>('.pile-tools');
  if (!tools) return;
  const sheets = [...root.querySelectorAll<HTMLElement>('.sheet')];
  const wear = (v: Version) => {
    for (const s of sheets) {
      s.classList.toggle('gaps', v === 'gaps');
      s.classList.toggle('titles', v === 'titles');
    }
  };
  for (const b of tools.querySelectorAll<HTMLButtonElement>('button[data-version]'))
    b.addEventListener('click', () => {
      wear(b.dataset.version as Version);
      print();
    });
  addEventListener('afterprint', () => wear('full'));
  tools.dataset.ready = '';
}
