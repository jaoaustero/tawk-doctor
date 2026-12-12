import type { Rule } from '@/src/diagnosis/types';
import { latestSessionFlags } from '@/src/session-flags';

/**
 * Reports a session that must accept a consent form before chatting.
 *
 * @param ctx - Rule context.
 * @returns An info finding when consent gates the chat.
 */
export const consentRequired: Rule = ({ events }) => {
	if (latestSessionFlags(events)?.consentRequired !== true) return [];

	return [
		{
			id: 'consent-required',
			severity: 'info',
			title: 'Visitor must accept a consent form before chatting',
			why: 'Consent is required for this visitor region, so the widget shows the consent form first.',
			evidence: ['session flag rcf: true'],
			kbTags: ['consent', 'gdpr'],
		},
	];
};
