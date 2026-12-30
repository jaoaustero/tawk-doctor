import { connectionOutcome, isWidgetMounted } from '@/src/diagnosis/load-path';
import type { Rule } from '@/src/diagnosis/types';
import { isCancelled, isDroppedSocket } from '@/src/event-log';
import { isBlockError } from '@/src/network-error';

/** Failed connections after which the widget hides itself. */
const HIDE_THRESHOLD = 5;

/**
 * Reports a live connection that never opened, or did not stay open. Sockets blocked by the browser belong to the rule
 * for blocked requests, and a widget that removed itself to the rule for that.
 *
 * @param ctx - Rule context.
 * @returns A finding with the reason the browser gives.
 */
export const socketFailed: Rule = ({ events, snapshot }) => {
	if (connectionOutcome({ events, snapshot }).status !== 'fail') return [];

	const isOpened = events.some((event) => event.kind === 'socket-open');
	const isEndedByTawk = events.some(({ kind }) => kind === 'visitor-banned' || kind === 'property-disabled');
	const problems = events.filter((event) => {
		// The widget closes its socket normally when it removes itself.
		if (event.kind === 'socket-close') return isDroppedSocket(event) || isWidgetMounted(snapshot);

		return event.kind === 'websocket' && !isBlockError(event.detail) && !isCancelled(event);
	});

	if (problems.length === 0 || isEndedByTawk) return [];

	return [
		{
			id: 'socket-failed',
			severity: 'error',
			title: isOpened ? 'The live connection to Tawk drops' : 'The live connection to Tawk fails',
			why: `A firewall, proxy or VPN may block WebSocket (wss) traffic. After ${HIDE_THRESHOLD} failures the widget hides itself.`,
			evidence: [
				isOpened ? `Closed or failed: ${problems.length}` : `Failed attempts: ${problems.length}`,
				...problems.map(({ kind, detail, url }) => {
					const reason = kind === 'socket-close' ? `Closed, ${detail ?? 'no code'}` : (detail ?? 'Failed');

					return `${reason}: ${url?.split('?')[0] ?? 'unknown URL'}`;
				}),
			],
		},
	];
};
