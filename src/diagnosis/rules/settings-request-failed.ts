import type { Rule } from '@/src/diagnosis/types';

/**
 * Reports a widget-settings request that failed.
 *
 * @param ctx - Rule context.
 * @returns A finding when the settings request failed.
 */
export const settingsRequestFailed: Rule = ({ settings }) => {
	if (settings.status !== 'error') return [];

	const likelyIds = settings.httpStatus === 400 || settings.httpStatus === 404;

	return [
		{
			id: 'settings-request-failed',
			severity: 'error',
			title: 'Widget settings could not be loaded',
			why:
				likelyIds ?
					'The settings service rejected the property or widget id. Check the embed code.'
				:	'The settings service could not be reached. The widget may not render.',
			evidence: [settings.error],
			kbTags: ['embed-code', 'widget-id', 'network'],
		},
	];
};
