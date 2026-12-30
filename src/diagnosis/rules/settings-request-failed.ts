import { lastCall, SETTINGS_PATH, settingsOutcome } from '@/src/diagnosis/load-path';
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

	const last = lastCall(events, SETTINGS_PATH);
	// The rule for CSP covers it.
	if (last?.kind === 'csp-violation') return [];

	const isRefused = last?.kind === 'request-refused' || last?.status === 400 || last?.status === 404;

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
