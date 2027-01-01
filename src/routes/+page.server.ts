import { loadCollection } from '#lib/server/content.ts';
import { publicRecord } from '#lib/server/public-record.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
  const { demo } = await parent();
  const { incidents, providers } = await loadCollection({ demo });
  return { incidents: incidents.map(publicRecord), providers };
};
