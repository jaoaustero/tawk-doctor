import type { Rule } from '@/src/diagnosis/types';

/**
 * Reports Content Security Policy violations that involve Tawk.
 *
 * @param ctx - Rule context.
 * @returns A finding listing the blocked resources.
 */
export const cspViolation: Rule = ({ events }) => {
	const violations = events.filter((event) => event.kind === 'csp-violation');

	if (violations.length === 0) return [];

	return [
		{
			id: 'csp-violation',
			severity: 'error',
			title: 'Content Security Policy blocks part of Tawk',
			why: 'The site CSP does not allow Tawk to load or connect. Add the Tawk domains to the policy.',
			evidence: violations.map((event) => `${event.detail ?? 'directive unknown'}: ${event.url ?? 'unknown'}`),
			kbTags: ['csp', 'install'],
		},
	];
};
