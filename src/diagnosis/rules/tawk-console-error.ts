import { severityOf } from '@/src/diagnosis/load-path';
import type { Rule } from '@/src/diagnosis/types';

/** Number of messages listed in the evidence. */
const MAX_LISTED = 5;

/**
 * Reports Tawk console errors and warnings, and uncaught Tawk errors, as a catch-all.
 *
 * @param ctx - Rule context.
 * @returns Findings for the logged messages.
 */
export const tawkConsoleError: Rule = ({ events, snapshot }) => {
	const logged = events.filter((event) => event.source === 'console' || event.kind === 'uncaught-error');
	const hasErrors = logged.some((event) => event.kind !== 'warn');

	if (logged.length === 0) return [];

	const evidence = logged.slice(0, MAX_LISTED).map((event) => `${event.kind}: ${event.detail ?? ''}`);

	return [
		{
			id: 'tawk-console-error',
			severity: hasErrors ? severityOf(snapshot) : 'warn',
			title: `Tawk logged ${logged.length} message${logged.length === 1 ? '' : 's'} in the console`,
			why: 'These messages mention Tawk. They often explain a failure that shows nothing on the page.',
			evidence,
		},
	];
};
