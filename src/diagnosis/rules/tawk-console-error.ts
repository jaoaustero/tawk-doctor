import type { Rule } from '@/src/diagnosis/types';

/** Number of messages listed in the evidence. */
const MAX_LISTED = 5;

/**
 * Reports Tawk console errors and warnings, and uncaught Tawk errors, as a catch-all.
 *
 * @param ctx - Rule context.
 * @returns Findings for the logged messages.
 */
export const tawkConsoleError: Rule = ({ events }) => {
	const logged = events.filter((event) => event.source === 'console' || event.kind === 'uncaught-error');
	const errors = logged.filter((event) => event.kind !== 'warn');

	if (logged.length === 0) return [];

	const evidence = logged.slice(0, MAX_LISTED).map((event) => `${event.kind}: ${event.detail ?? ''}`);

	return [
		{
			id: 'tawk-console-error',
			severity: errors.length > 0 ? 'error' : 'warn',
			title: `Tawk logged ${logged.length} console message${logged.length === 1 ? '' : 's'}`,
			why: 'The messages below came from Tawk code on this page. They often explain a silent failure.',
			evidence,
			kbTags: [],
		},
	];
};
