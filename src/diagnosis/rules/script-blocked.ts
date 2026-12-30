import { severityOf } from '@/src/diagnosis/load-path';
import type { Rule } from '@/src/diagnosis/types';
import { isBlockError, isTrackingError } from '@/src/network-error';

/**
 * Reports Tawk requests that the browser or an extension blocked. CSP blocks have their own finding.
 *
 * @param ctx - Rule context.
 * @returns A finding listing the blocked requests.
 */
export const scriptBlocked: Rule = ({ events, snapshot }) => {
	const blocked = events.filter(({ detail }) => isBlockError(detail) && !detail?.includes('BLOCKED_BY_CSP'));

	if (blocked.length === 0) return [];

	const isTracking = blocked.every(({ detail }) => isTrackingError(detail));

	return [
		{
			id: 'script-blocked',
			severity: severityOf(snapshot),
			title: isTracking ? 'Firefox tracking protection blocks Tawk' : 'The browser or an extension blocks Tawk',
			why:
				isTracking ?
					'Enhanced Tracking Protection stopped Tawk requests. Turn it off for this site with the shield in the address bar.'
				:	'An ad blocker, privacy extension or company policy stopped Tawk requests. Try again with extensions off.',
			evidence: blocked.map((event) => `${event.detail ?? ''}: ${event.url ?? 'unknown URL'}`),
		},
	];
};
