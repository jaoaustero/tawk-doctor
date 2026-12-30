import type { Rule } from '@/src/diagnosis/types';
import { latestSessionFlags } from '@/src/session-flags';

/**
 * Reports a widget hidden because the page is offline, when showWhenOffline is off.
 *
 * @param ctx - Rule context.
 * @returns A finding when the offline state hides the widget.
 */
export const hiddenOffline: Rule = ({ snapshot, events, settings }) => {
	const status = latestSessionFlags(events)?.agentStatus ?? snapshot.agentStatus;

	if (status !== 'offline' || settings.status !== 'ok') return [];
	if (settings.settings.visibility.all.showWhenOffline) return [];

	return [
		{
			id: 'hidden-offline',
			severity: 'error',
			title: 'Widget is hidden while the page is offline',
			why: 'No agent is available and "show when offline" is off, so the widget stays hidden.',
			evidence: [`agent status: ${status}`, 'visibility.all.showWhenOffline: false'],
			kbTags: ['offline', 'widget-visibility'],
		},
	];
};
