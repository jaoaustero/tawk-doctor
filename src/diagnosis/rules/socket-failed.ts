import type { Rule } from '@/src/diagnosis/types';

/** Number of failed socket attempts after which the widget hides itself. */
const HIDE_THRESHOLD = 5;

/**
 * Reports WebSocket failures. Five failures in a row make the widget hide itself.
 *
 * @param ctx - Rule context.
 * @returns A finding when the socket failed.
 */
export const socketFailed: Rule = ({ events }) => {
	const errors = events.filter((event) => event.kind === 'socket-error').length;
	const opened = events.some((event) => event.kind === 'socket-open');

	if (errors === 0 || opened) return [];

	return [
		{
			id: 'socket-failed',
			severity: errors >= HIDE_THRESHOLD ? 'error' : 'warn',
			title:
				errors >= HIDE_THRESHOLD ?
					'Live connection failed repeatedly, so the widget hides itself'
				:	'Live connection to Tawk failed',
			why: 'A firewall, proxy or network policy may block WebSocket connections (wss) to Tawk.',
			evidence: [`socket errors: ${errors}`, 'socket opened: no'],
			kbTags: ['websocket', 'firewall', 'proxy'],
		},
	];
};
