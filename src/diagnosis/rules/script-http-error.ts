import type { Rule } from '@/src/diagnosis/types';

/** Endpoints with their own rules, so they are not reported here. */
const OWN_RULE_PATHS = ['/v1/widget-settings', '/v1/session/start'];

/**
 * Reports Tawk requests that returned an HTTP error status.
 *
 * @param ctx - Rule context.
 * @returns A finding listing the failing requests.
 */
export const scriptHttpError: Rule = ({ events }) => {
	const failed = events.filter(
		(event) =>
			event.source === 'network' &&
			event.status !== undefined &&
			event.status >= 400 &&
			!OWN_RULE_PATHS.some((path) => event.url?.includes(path)),
	);

	if (failed.length === 0) return [];

	return [
		{
			id: 'script-http-error',
			severity: 'error',
			title: 'A Tawk script or resource returned an HTTP error',
			why: 'The file could not be served, so part of the widget may not load. Check the network and the Tawk status.',
			evidence: failed.map((event) => `HTTP ${event.status}: ${event.url ?? 'unknown url'}`),
			kbTags: ['network', 'firewall'],
		},
	];
};
