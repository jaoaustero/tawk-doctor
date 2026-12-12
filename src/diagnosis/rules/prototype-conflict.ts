import type { Rule } from '@/src/diagnosis/types';

/**
 * Reports an old Prototype.js that patches Array.toJSON, which breaks the widget's JSON handling.
 *
 * @param ctx - Rule context.
 * @returns A warning when an old Prototype.js is detected.
 */
export const prototypeConflict: Rule = ({ snapshot }) => {
	const version = snapshot.prototypeVersion;

	if (version === null || !snapshot.arrayToJsonPatched) return [];
	if (parseFloat(version.slice(0, 3)) >= 1.7) return [];

	return [
		{
			id: 'prototype-conflict',
			severity: 'warn',
			title: 'Old Prototype.js on the page may break the widget',
			why: 'Prototype.js below 1.7 patches Array.toJSON, which changes how the widget serializes data.',
			evidence: [`Prototype.Version: ${version}`],
			kbTags: ['compatibility'],
		},
	];
};
