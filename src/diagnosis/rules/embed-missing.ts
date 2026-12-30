import type { Rule } from '@/src/diagnosis/types';

/**
 * Reports a page without the embed snippet, or a loader without its property and widget ids.
 *
 * @param ctx - Rule context.
 * @returns Findings for the embed code.
 */
export const embedMissing: Rule = ({ snapshot }) => {
	if (!snapshot.embed && !snapshot.loaderPresent) {
		return [
			{
				id: 'embed-missing',
				severity: 'error',
				title: 'Tawk embed code is not on this page',
				why: 'The page has no Tawk snippet, so the widget cannot load.',
				evidence: ['No embed script found', 'window.$_Tawk: undefined'],
			},
		];
	}

	if (snapshot.propertyId === null || snapshot.widgetId === null) {
		return [
			{
				id: 'embed-missing',
				severity: 'error',
				title: 'Property or widget ID is missing from the embed code',
				why: 'The loader ran, but it does not know which widget to load.',
				evidence: [
					`$_Tawk_AccountKey: ${snapshot.propertyId ?? 'missing'}`,
					`$_Tawk_WidgetId: ${snapshot.widgetId ?? 'missing'}`,
				],
			},
		];
	}

	return [];
};
