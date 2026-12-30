import { isWidgetMounted } from '@/src/diagnosis/load-path';
import { hiddenByVisibility } from '@/src/diagnosis/rules/hidden-by-visibility';
import { hiddenOffline } from '@/src/diagnosis/rules/hidden-offline';
import type { Rule } from '@/src/diagnosis/types';

/** Settings that make a connected widget hide itself without help from the page. */
const OTHER_REASONS = [hiddenOffline, hiddenByVisibility];

/**
 * Reports a widget that hides itself although its settings and connection say it should show. Only the site calling
 * the JavaScript API leaves it in that state.
 *
 * @param ctx - Rule context.
 * @returns A finding when nothing else explains the hidden widget.
 */
export const hiddenByPageScript: Rule = (ctx) => {
	const { snapshot, settings } = ctx;

	// Without a connection, the widget hides itself after a few attempts.
	if (!snapshot.connected || !snapshot.chatHidden || !isWidgetMounted(snapshot) || settings.status !== 'ok')
		return [];
	if (OTHER_REASONS.some((rule) => rule(ctx).length > 0)) return [];

	return [
		{
			id: 'hidden-by-page-script',
			severity: 'error',
			title: 'A script on this site hides the widget',
			why: 'The settings allow the widget here, so the site most likely calls Tawk_API.hideWidget().',
			evidence: ['Tawk_API.isChatHidden(): true'],
		},
	];
};
