import type { Rule } from '@/src/diagnosis/types';
import { isFailedRequest } from '@/src/event-log';

/**
 * Reports a snippet that is on the page although the Tawk loader never ran.
 *
 * @param ctx - Rule context.
 * @returns A finding that tells a snippet held back by the page from one Tawk answered without a widget.
 */
export const embedNotStarted: Rule = ({ snapshot, events }) => {
	const { embed, loaderPresent } = snapshot;

	if (!embed || loaderPresent) return [];
	// A blocked or failed file has its own finding.
	if (events.some((event) => isFailedRequest(event) || event.kind === 'csp-violation')) return [];

	if (!embed.requested) {
		return [
			{
				id: 'embed-not-started',
				severity: 'error',
				title: 'The embed code is on the page but has not run',
				why: 'A cookie banner, script manager or speed plugin is most likely holding it back.',
				evidence: [embed.type ? `Script type: ${embed.type}` : 'The snippet did not add its script', embed.url],
			},
		];
	}

	return [
		{
			id: 'embed-not-started',
			severity: 'error',
			title: 'The embed code ran but Tawk did not start a widget',
			why: 'Check that the property and widget are active, and that Availability Restriction allows this domain, country and device.',
			evidence: [embed.url, 'window.$_Tawk: undefined'],
		},
	];
};
