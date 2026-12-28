import { changes, rss } from '$lib/server/changes';

export const prerender = true;
export const GET = async () => new Response(rss(await changes()), {
  headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' }
});
