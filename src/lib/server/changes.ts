import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { calendarDateSchema, type Incident } from '../content/schema';
import { canonicalUrl, site } from '../site';
import { loadCollection } from './content';
import metadata from '../../../content/site.json';

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const schema = z.array(z.strictObject({
  id: slug, incidentId: slug, kind: z.enum(['added', 'updated', 'corrected']),
  changedOn: calendarDateSchema, summary: z.string().trim().min(1),
  sourceIds: z.array(slug).min(1).refine(ids => new Set(ids).size === ids.length, 'Duplicate reference')
})).min(1);

export function projectChanges(raw: unknown, incidents: Incident[], latest: string) {
  const seen = new Set<string>();
  return schema.parse(raw).map(({ sourceIds, ...item }) => {
    const incident = incidents.find(i => i.id === item.incidentId);
    if (!incident) throw new Error('Unknown incident in ' + item.id);
    if (seen.has(item.id)) throw new Error('Duplicate change ' + item.id);
    if (item.changedOn > latest) throw new Error('Change after site date: ' + item.id);
    seen.add(item.id);
    const sources = sourceIds.map(id => {
      const source = incident.sources.find(s => s.id === id);
      if (!source) throw new Error('Unknown source ' + id + ' in ' + item.id);
      return { id, label: source.label, url: source.url };
    });
    return { ...item, title: incident.title, url: canonicalUrl('/incidents/' + incident.id + '/'), sources };
  }).sort((a, b) => b.changedOn.localeCompare(a.changedOn) || a.id.localeCompare(b.id, 'en'));
}

export async function changes() {
  const demo = process.env.INCIDENTS_DEMO === '1';
  const file = (demo ? 'tests/fixtures' : 'content') + '/changes.json';
  const { incidents } = await loadCollection({ demo });
  const raw = JSON.parse(await readFile(file, 'utf8'));
  try {
    return projectChanges(raw, incidents, calendarDateSchema.parse(metadata.updatedDate));
  } catch (error) {
    throw new Error(file + ': ' + String(error));
  }
}

function escapeXml(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function rss(items: ReturnType<typeof projectChanges>) {
  const link = canonicalUrl('/changes/');
  const entries = items.map(item => `<item>
<title>${escapeXml(item.kind + ' · ' + item.title)}</title>
<guid isPermaLink="true">${link}#${item.id}</guid>
<link>${item.url}</link>
<description>${escapeXml(item.changedOn + ' · ' + item.summary)}</description>
</item>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${escapeXml(site.name)} updates</title><link>${link}</link>
<description>New cases, updates and corrections to the timeline.</description>
${entries.join('\n')}
</channel></rss>`;
}
