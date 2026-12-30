import { severityOf } from '@/src/diagnosis/load-path';
import type { Rule } from '@/src/diagnosis/types';
import { ENVIRONMENTS } from '@/src/tawk-hosts';

/**
 * Reports a page that loads Tawk from the environment that is not selected.
 *
 * @param ctx - Rule context.
 * @returns A finding that names the environment to pick.
 */
export const environmentMismatch: Rule = ({ environment, snapshot }) => {
	const actual = snapshot.environment;

	if (actual === null || actual === environment) return [];

	return [
		{
			id: 'environment-mismatch',
			severity: severityOf(snapshot),
			title: `This page uses the ${ENVIRONMENTS[actual].label.toLowerCase()} widget`,
			why: `The check ran against ${ENVIRONMENTS[environment].label.toLowerCase()}, so its other results do not apply here.`,
			evidence: snapshot.embed ? [snapshot.embed.url] : [],
		},
	];
};
