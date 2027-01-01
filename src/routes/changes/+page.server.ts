import { changes } from '#lib/server/changes.ts';

export const load = async () => ({ items: await changes() });
