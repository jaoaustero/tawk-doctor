import type { Rule } from '@/src/diagnosis/types';
import { isFailedRequest } from '@/src/event-log';
import { latestSessionFlags } from '@/src/session-flags';

/**
 * Reports a visitor session that never started. The widget does not render without one.
 *
 * @param ctx - Rule context.
 * @returns A finding that tells a refusal, such as a property ban, from a server or network failure.
 */
export const sessionStartFailed: Rule = ({ events }) => {
	// The widget retries, and a later attempt worked.
	if (latestSessionFlags(events)) return [];

	const attempts = events.filter((event) => event.url?.includes('/v1/session/start'));
	const refusal = attempts.find((event) => event.kind === 'request-refused');

	if (refusal) {
		return [
			{
				id: 'property-rejected',
				severity: 'error',
				title: 'Tawk refused to start this widget',
				why: 'The property may be banned or disabled, or the IDs may be wrong. The widget does not retry after this.',
				evidence: [`session/start: ${refusal.detail ?? 'refused'}`],
			},
		];
	}

	const failures = attempts.filter((event) => event.kind === 'server-error' || isFailedRequest(event));

	if (failures.length === 0) return [];

	const isServerSide = failures.some((event) => event.kind === 'server-error' || (event.status ?? 0) >= 500);

	return [
		{
			id: 'session-start-failed',
			severity: 'error',
			title:
				isServerSide ? 'Tawk had a server error starting the session' : 'The visitor session could not start',
			why: 'The widget retries three times, then stays hidden. It cannot appear without a session.',
			evidence: failures.map((event) => `session/start: ${event.detail ?? `HTTP ${event.status}`}`),
		},
	];
};
