import { error } from '@sveltejs/kit';
import { fetchCover } from '#lib/services/jelu-api.ts';
import type { RequestHandler } from './$types';

/** Serves a Jelu cover from this origin, so neither pages nor the CSP name the Jelu address. */
export const GET: RequestHandler = async ({ params }) => (await fetchCover(params.file)) ?? error(404, 'Cover not found');
