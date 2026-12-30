import { isWidgetVisible, SESSION_PATH } from '@/src/diagnosis/load-path';
import type { Finding, Rule } from '@/src/diagnosis/types';

/**
 * Reports visibility settings that turn the widget off for the current device, and autoStart false.
 *
 * @param ctx - Rule context.
 * @returns Findings for visibility settings and the autoStart option of the JavaScript API.
 */
export const hiddenByVisibility: Rule = ({ events, snapshot, settings }) => {
	const findings: Finding[] = [];
	const device = snapshot.isMobile ? 'mobile' : 'desktop';

	if (isWidgetVisible(snapshot)) return [];

	if (settings.status === 'ok' && settings.settings.visibility[device].show === false) {
		findings.push({
			id: 'hidden-by-visibility',
			severity: 'error',
			title: `The widget is set to hide on ${device}`,
			why: `Turn off "Hide widget on load in ${device}" in the dashboard under Chat Widget > Widget Behavior.`,
			evidence: [`visibility.${device}.show: false`],
		});
	}

	// The option stays false after the site starts the widget itself.
	const isStarted = snapshot.connected || events.some((event) => event.url?.includes(SESSION_PATH));

	if (snapshot.autoStart === false && !isStarted) {
		findings.push({
			id: 'auto-start-off',
			severity: 'error',
			title: 'The page tells the widget not to start',
			why: 'The site set autoStart to false. The widget stays hidden until the site calls Tawk_API.start().',
			evidence: ['Tawk_API.autoStart: false'],
		});
	}

	return findings;
};
