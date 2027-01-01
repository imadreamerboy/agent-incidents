export const prerender = true;
import { loadCollection } from '#lib/server/content.ts';
import { canonicalUrl } from '#lib/site.ts';
export const GET = async () => {
  const collection = await loadCollection({ demo: process.env.INCIDENTS_DEMO === '1' });
  const paths = ['/', '/about/', '/roadmap/', '/submit/', '/changes/', ...collection.incidents.map(i => '/incidents/' + i.id + '/')];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((path) => `<url><loc>${canonicalUrl(path)}</loc></url>`).join('')}</urlset>`, { headers: { 'Content-Type': 'application/xml; charset=utf-8', ...(collection.demo ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}) } });
};
