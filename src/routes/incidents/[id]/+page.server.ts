import { error } from '@sveltejs/kit';
import { loadCollection } from '#lib/server/content.ts';
import { publicRecord } from '#lib/server/public-record.ts';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = async () => {
  const { incidents } = await loadCollection({ demo: process.env.INCIDENTS_DEMO === '1' });
  return incidents.map(({ id }) => ({ id }));
};

export const load: PageServerLoad = async ({ params, parent }) => {
  const { demo } = await parent();
  const { incidents, providers } = await loadCollection({ demo });
  const record = incidents.find(i => i.id === params.id);
  if (!record) error(404, 'Unknown incident');
  const roles = new Set([...record.providerIds, ...record.evaluatorIds]);
  const { id, title, summary, context, providerIds, evaluatorIds, incidentDate, reportedDate, brief, sources } = publicRecord(record);
  return {
    incident: { id, title, summary, context, providerIds, evaluatorIds, incidentDate, reportedDate, brief, sources },
    providers: providers.filter(p => roles.has(p.id))
  };
};
