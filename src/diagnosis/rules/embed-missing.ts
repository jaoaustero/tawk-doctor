import type { Rule } from '@/src/diagnosis/types';

/**
 * Reports a missing Tawk loader or missing property and widget ids.
 *
 * @param ctx - Rule context.
 * @returns Findings for the embed code.
 */
export const embedMissing: Rule = ({ snapshot }) => {
	if (!snapshot.loaderPresent) {
		return [
			{
				id: 'embed-missing',
				severity: 'error',
				title: 'Tawk embed code is not on this page',
				why: 'window.$_Tawk is not defined, so the Tawk loader never ran.',
				evidence: ['window.$_Tawk: undefined'],
				kbTags: ['install', 'embed-code'],
			},
		];
	}

	if (snapshot.propertyId === null || snapshot.widgetId === null) {
		return [
			{
				id: 'embed-missing',
				severity: 'error',
				title: 'Property or widget id is missing from the embed code',
				why: 'The loader is present but $_Tawk_AccountKey or $_Tawk_WidgetId is not set.',
				evidence: [
					`$_Tawk_AccountKey: ${snapshot.propertyId ?? 'missing'}`,
					`$_Tawk_WidgetId: ${snapshot.widgetId ?? 'missing'}`,
				],
				kbTags: ['embed-code', 'widget-id'],
			},
		];
	}

	return [];
};
