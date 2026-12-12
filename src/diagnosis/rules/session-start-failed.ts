import type { Rule } from '@/src/diagnosis/types';

/**
 * Reports a failed session start, the request the widget makes before it can chat.
 *
 * @param ctx - Rule context.
 * @returns A finding when the session start request failed.
 */
export const sessionStartFailed: Rule = ({ events }) => {
	const failed = events.filter(
		(event) =>
			event.url?.includes('/v1/session/start') === true &&
			(event.detail !== undefined || (event.status !== undefined && event.status >= 400)),
	);

	if (failed.length === 0) return [];

	return [
		{
			id: 'session-start-failed',
			severity: 'error',
			title: 'The widget could not start a session',
			why: 'Without a session the widget cannot register the visitor or open a chat.',
			evidence: failed.map((event) => event.detail ?? `HTTP ${event.status ?? 'unknown'}`),
			kbTags: ['network', 'visitor'],
		},
	];
};
