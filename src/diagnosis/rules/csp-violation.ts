import { severityOf } from '@/src/diagnosis/load-path';
import type { Rule } from '@/src/diagnosis/types';

/**
 * Reports Content Security Policy violations that involve Tawk.
 *
 * @param ctx - Rule context.
 * @returns A finding listing the blocked resources.
 */
export const cspViolation: Rule = ({ events, snapshot }) => {
	const violations = events.filter((event) => event.kind === 'csp-violation');

	if (violations.length === 0) return [];

	return [
		{
			id: 'csp-violation',
			severity: severityOf(snapshot),
			title: 'Content Security Policy blocks part of Tawk',
			why: 'The site needs to allow the Tawk domains in the directives below.',
			evidence: violations.map(({ detail, url }) => `${detail ?? 'unknown directive'}: ${url ?? 'unknown URL'}`),
		},
	];
};
