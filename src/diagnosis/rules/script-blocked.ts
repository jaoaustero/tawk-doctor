import type { Rule } from '@/src/diagnosis/types';

/**
 * Reports Tawk requests blocked by the browser or an extension, such as an ad blocker.
 *
 * @param ctx - Rule context.
 * @returns A finding when Tawk requests were blocked.
 */
export const scriptBlocked: Rule = ({ events }) => {
	const blocked = events.filter((event) => event.source === 'network' && event.detail?.includes('BLOCKED'));

	if (blocked.length === 0) return [];

	return [
		{
			id: 'script-blocked',
			severity: 'error',
			title: 'Tawk requests are blocked by the browser or an extension',
			why: 'An ad blocker, privacy extension or network policy stopped Tawk from loading.',
			evidence: blocked.map((event) => `${event.url ?? 'unknown url'}: ${event.detail ?? ''}`),
			kbTags: ['adblock', 'blocked'],
		},
	];
};
