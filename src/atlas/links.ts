/** Reads the list of connections from the page, and tells when somebody points at one of them. */
export interface LinkItem {
  id: string;
  dir: 'in' | 'out';
}
export function onLightDom(host: HTMLElement, hot: (item: LinkItem | null) => void): LinkItem[] {
  return [...host.querySelectorAll<HTMLElement>('[data-id][data-dir]')].map((el) => {
    const item: LinkItem = { id: el.dataset.id!, dir: el.dataset.dir as LinkItem['dir'] };
    el.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') hot(item);
    });
    el.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') hot(null);
    });
    el.addEventListener('focusin', () => hot(item));
    el.addEventListener('focusout', () => hot(null));
    return item;
  });
}
