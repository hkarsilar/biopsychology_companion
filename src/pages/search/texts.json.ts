import type { APIRoute } from 'astro';
import { collect } from '../../search/collect';

/** The text of the lessons, cases and brain parts: loaded after the names. */
export const GET: APIRoute = async () => new Response(JSON.stringify((await collect()).texts), { headers: { 'Content-Type': 'application/json' } });
