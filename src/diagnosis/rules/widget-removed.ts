import { isWidgetMounted } from '@/src/diagnosis/load-path';
import type { Finding, Rule } from '@/src/diagnosis/types';
import { isDroppedSocket, isSocketEvent } from '@/src/event-log';
import type { RemovalReason } from '@/src/socket-frames';

const REASONS: Record<RemovalReason, Finding> = {
	'visitor-banned': {
		id: 'visitor-banned',
		severity: 'error',
		title: 'This visitor is banned',
		why: 'An agent banned this visitor or IP address, so the widget removed itself. Other visitors still see it.',
		evidence: ['Socket message: remoteDisconnect, BANNED'],
	},
	'property-disabled': {
		id: 'property-disabled',
		severity: 'error',
		title: 'The property is disabled',
		why: 'Tawk told the widget that the property is disabled, so it removed itself for every visitor.',
		evidence: ['Socket message: pageDisable'],
	},
};

/**
 * Reports a widget that connected and then removed itself from the page.
 *
 * @param ctx - Rule context.
 * @returns A finding with the reason Tawk sent, when it was captured.
 */
export const widgetRemoved: Rule = ({ events, snapshot }) => {
	// Connected again, so nothing is wrong now.
	if (snapshot.connected) return [];

	for (const kind of ['visitor-banned', 'property-disabled'] as const) {
		if (events.some((event) => event.kind === kind)) return [REASONS[kind]];
	}

	const isOpened = events.some((event) => event.kind === 'socket-open');
	const last = events.findLast(isSocketEvent);

	// A connection that was cut off belongs to the rule for failed sockets.
	if (!isOpened || isWidgetMounted(snapshot) || (last && isDroppedSocket(last))) return [];

	return [
		{
			id: 'widget-removed',
			severity: 'error',
			title: 'The widget connected, then removed itself',
			why: 'Tawk does this when the visitor is banned or the property is disabled. Check both in the dashboard.',
			evidence: ['Live connection: opened', 'Launcher: not on the page'],
		},
	];
};
