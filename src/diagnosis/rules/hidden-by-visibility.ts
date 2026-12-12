import type { Rule } from '@/src/diagnosis/types';

/**
 * Reports visibility settings that turn the widget off for the current device, and autoStart false.
 *
 * @param ctx - Rule context.
 * @returns Findings for visibility settings and JS API autoStart.
 */
export const hiddenByVisibility: Rule = ({ snapshot, settings }) => {
	const findings = [];

	if (settings.status === 'ok') {
		const device = snapshot.isMobile ? 'mobile' : 'desktop';
		const rule = settings.settings.visibility[device];

		if (rule.show === false) {
			findings.push({
				id: 'hidden-by-visibility',
				severity: 'error' as const,
				title: `Widget is turned off for ${device} visitors in settings`,
				why: `The ${device} visibility setting is off, so the widget stays hidden for this device.`,
				evidence: [`visibility.${device}.show: false`],
				kbTags: ['widget-visibility', device],
			});
		}
	}

	if (snapshot.autoStart === false) {
		findings.push({
			id: 'hidden-by-visibility',
			severity: 'warn' as const,
			title: 'Tawk_API.autoStart is false',
			why: 'The widget stays hidden until the page calls showWidget().',
			evidence: ['Tawk_API.autoStart: false'],
			kbTags: ['javascript-api'],
		});
	}

	return findings;
};
