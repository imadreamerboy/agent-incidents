import { loadCollection } from '$lib/server/content';
import { publicRecord } from '$lib/server/public-record';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
  const { demo } = await parent();
  const { incidents, providers } = await loadCollection({ demo });
  return { incidents: incidents.map(publicRecord), providers };
};
