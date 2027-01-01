import { calendarDateSchema } from '#lib/content/schema.ts';
import metadata from '../../content/site.json';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async () => {
  return {
    demo: process.env.INCIDENTS_DEMO === '1',
    updatedDate: calendarDateSchema.parse(metadata.updatedDate)
  };
};
