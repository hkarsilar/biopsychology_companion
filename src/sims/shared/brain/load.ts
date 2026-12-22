/** Fetches the packed files that scripts/brain/build.ts writes. */

export interface Packed<H> {
  head: H;
  /** Everything after the header */
  body: Uint8Array;
}

const cache = new Map<string, Promise<Packed<unknown>>>();

export function load<H>(url: string): Promise<Packed<H>> {
  let p = cache.get(url);
  if (!p) {
    p = get<H>(url);
    cache.set(url, p);
    p.catch(() => cache.delete(url));
  }
  return p as Promise<Packed<H>>;
}

async function get<H>(url: string): Promise<Packed<H>> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  let raw = new Uint8Array(await res.arrayBuffer());
  // Some servers unpack gzip files on the way, so look at the first bytes.
  if (raw[0] === 0x1f && raw[1] === 0x8b) {
    const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
    raw = new Uint8Array(await new Response(stream).arrayBuffer());
  }
  return unpack<H>(raw);
}

export function unpack<H>(raw: Uint8Array): Packed<H> {
  const n = new DataView(raw.buffer, raw.byteOffset, 4).getUint32(0, true);
  return { head: JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))) as H, body: raw.subarray(4 + n) };
}

const pictures = new Map<string, Promise<HTMLImageElement>>();
export function loadImage(url: string): Promise<HTMLImageElement> {
  let p = pictures.get(url);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Could not load ${url}`));
      img.src = url;
    });
    pictures.set(url, p);
  }
  return p;
}
