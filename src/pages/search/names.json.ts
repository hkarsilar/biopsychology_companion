import type { APIRoute } from 'astro';
import { collect } from '../../search/collect';

/** Names, headings and one-line descriptions of everything on the site: loaded when you open the search box. */
export const GET: APIRoute = async () => new Response(JSON.stringify((await collect()).items), { headers: { 'Content-Type': 'application/json' } });
