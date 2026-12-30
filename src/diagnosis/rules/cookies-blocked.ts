import { severityOf } from '@/src/diagnosis/load-path';
import type { Rule } from '@/src/diagnosis/types';

/**
 * Reports a page where the widget cannot store its visitor cookie.
 *
 * @param ctx - Rule context.
 * @returns A finding that tells a browser setting from a page that drops cookies.
 */
export const cookiesBlocked: Rule = ({ snapshot }) => {
	if (snapshot.cookies === 'allowed' || (!snapshot.embed && !snapshot.loaderPresent)) return [];

	const isBrowserSetting = snapshot.cookies === 'blocked-by-browser';

	return [
		{
			id: 'cookies-blocked',
			severity: severityOf(snapshot),
			title: isBrowserSetting ? 'The browser blocks cookies for this site' : 'This page does not keep cookies',
			why:
				isBrowserSetting ?
					'The widget needs a cookie to remember the visitor. Allow cookies for this site and try again.'
				:	'A cookie banner or consent plugin most likely drops them until the visitor accepts.',
			evidence: [isBrowserSetting ? 'Cookies: denied by the browser' : 'Test cookie: not stored'],
		},
	];
};
