import { json } from '@sveltejs/kit';
import { changes } from '$lib/server/changes';

export const prerender = true;
export const GET = async () => json({ version: 1, items: await changes() });
