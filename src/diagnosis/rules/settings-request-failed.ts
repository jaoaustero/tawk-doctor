import { SETTINGS_PATH, settingsOutcome } from '@/src/diagnosis/load-path';
import type { Rule } from '@/src/diagnosis/types';

/**
 * Reports widget settings that could not be loaded.
 *
 * @param ctx - Rule context.
 * @returns A finding that tells ids Tawk turned down from a service that failed.
 */
export const settingsRequestFailed: Rule = ({ events, settings }) => {
	const outcome = settingsOutcome({ events, settings });

	if (outcome.status !== 'fail') return [];

	const isRefused =
		(settings.status === 'error' && settings.refused) ||
		events.some((event) => event.kind === 'request-refused' && event.url?.includes(SETTINGS_PATH));

	return [
		{
			id: 'settings-request-failed',
			severity: 'error',
			title: 'Widget settings could not be loaded',
			why:
				isRefused ?
					'Tawk turned down this property or widget ID. The widget does not start without its settings.'
				:	'The settings service did not answer as it should. The widget does not start without its settings.',
			evidence: [`widget-settings: ${outcome.detail}`],
		},
	];
};
