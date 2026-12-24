import { embedUrl } from './embed';

/**
 * <nc-video data-id="…" data-title="…">: a video that is not there yet.
 *
 * The card, the title and the Play button are built when the site is built, so the page
 * costs nothing and shifts nothing. The first press swaps the poster for an iframe, and
 * that press is the only moment anything is asked of YouTube.
 */
export class VideoElement extends HTMLElement {
  connectedCallback(): void {
    const button = this.querySelector<HTMLButtonElement>('button.poster');
    if (!button) return;
    button.addEventListener('click', () => this.play());
  }

  /** Public so that a lesson, or a test, can start a video without a click */
  play(): void {
    const frame = this.querySelector<HTMLElement>('.frame');
    const id = this.dataset.id;
    if (!frame || !id || frame.querySelector('iframe')) return;
    const player = document.createElement('iframe');
    player.src = embedUrl(id);
    player.title = this.dataset.title ?? 'Video';
    player.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen';
    player.allowFullscreen = true;
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    player.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:inherit;';
    frame.replaceChildren(player);
    player.focus();
  }
}

if (!customElements.get('nc-video')) customElements.define('nc-video', VideoElement);
