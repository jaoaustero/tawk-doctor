import { severityOf } from '@/src/diagnosis/load-path';
import type { Rule } from '@/src/diagnosis/types';

/**
 * Reports Tawk requests that the browser or an extension blocked. CSP blocks have their own finding.
 *
 * @param ctx - Rule context.
 * @returns A finding listing the blocked requests.
 */
export const scriptBlocked: Rule = ({ events, snapshot }) => {
	const blocked = events.filter(({ detail }) => detail?.includes('BLOCKED') && !detail.includes('BLOCKED_BY_CSP'));

	if (blocked.length === 0) return [];

	return [
		{
			id: 'script-blocked',
			severity: severityOf(snapshot),
			title: 'The browser or an extension blocks Tawk',
			why: 'An ad blocker, privacy extension or company policy stopped Tawk requests. Try again with extensions off.',
			evidence: blocked.map((event) => `${event.detail ?? ''}: ${event.url ?? 'unknown URL'}`),
		},
	];
};
