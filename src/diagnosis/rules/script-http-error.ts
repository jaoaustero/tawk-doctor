import { severityOf } from '@/src/diagnosis/load-path';
import type { Rule } from '@/src/diagnosis/types';
import { failedRequests, isSocketEvent } from '@/src/event-log';
import { isBlockError } from '@/src/network-error';
import { parseEmbedUrl } from '@/src/tawk-hosts';

/** Endpoints covered by the settings and session rules. */
const OWN_RULE_PATHS = ['/v1/widget-settings', '/v1/session/start'];

/**
 * Reports Tawk files that failed with an HTTP or network error.
 *
 * @param ctx - Rule context.
 * @returns A finding listing the failed files, or one that says the embed points to no widget.
 */
export const scriptHttpError: Rule = ({ events, snapshot }) => {
	const failed = failedRequests(events).filter(
		(event) =>
			!isSocketEvent(event) &&
			!isBlockError(event.detail) &&
			!OWN_RULE_PATHS.some((path) => event.url?.includes(path)),
	);

	if (failed.length === 0) return [];

	const evidence = failed.map((event) => {
		return `${event.detail ?? `HTTP ${event.status}`}: ${event.url ?? 'unknown URL'}`;
	});

	if (failed.some((event) => event.status === 404 && event.url !== undefined && parseEmbedUrl(event.url) !== null)) {
		return [
			{
				id: 'widget-not-found',
				severity: 'error',
				title: 'The embed code points to a widget that does not exist',
				why: 'Tawk has no widget with this property and widget ID. Copy the code from the dashboard again.',
				evidence,
			},
		];
	}

	return [
		{
			id: 'script-http-error',
			severity: severityOf(snapshot),
			title: 'A Tawk file could not be loaded',
			why: 'A server error, DNS problem or firewall stopped it, so part of the widget may be missing.',
			evidence,
		},
	];
};
