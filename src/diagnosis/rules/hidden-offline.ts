import { isWidgetMounted, isWidgetVisible } from '@/src/diagnosis/load-path';
import type { Rule } from '@/src/diagnosis/types';
import { latestSessionFlags } from '@/src/session-flags';

/**
 * Reports a widget hidden because the page is offline.
 *
 * @param ctx - Rule context.
 * @returns A finding when the status is offline and the settings hide the widget then.
 */
export const hiddenOffline: Rule = ({ snapshot, events, settings }) => {
	// While offline the launcher stays on the page, hidden. When it is missing, something else is wrong.
	if (settings.status !== 'ok' || !isWidgetMounted(snapshot) || isWidgetVisible(snapshot)) return [];

	// The widget's own status follows the schedule. The session only knows about agents.
	const status = snapshot.agentStatus ?? latestSessionFlags(events)?.agentStatus;

	if (status !== 'offline' || settings.settings.visibility.all.showWhenOffline) return [];

	return [
		{
			id: 'hidden-offline',
			severity: 'error',
			title: 'The widget is set to hide while offline',
			why: 'The page is offline now. Bring an agent online, or turn off "Hide widget when offline" in the dashboard under Chat Widget > Widget Behavior.',
			evidence: [`Page status: ${status}`, 'visibility.all.showWhenOffline: false'],
		},
	];
};
