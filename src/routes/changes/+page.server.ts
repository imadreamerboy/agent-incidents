import { changes } from '$lib/server/changes';

export const load = async () => ({ items: await changes() });
