import type { Finding, HideReason, Rule, SurfaceSnapshot } from '@/src/diagnosis/types';

const SURFACE_NAMES: Record<SurfaceSnapshot['id'], string> = {
	'min-widget': 'launcher',
	'max-widget': 'chat window',
};

const REASONS: Record<HideReason, string> = {
	display: 'display: none',
	visibility: 'visibility: hidden',
	opacity: 'opacity: 0',
	size: 'no width or height',
	offscreen: 'outside the window',
};

/**
 * Reports a launcher or chat window hidden or covered by the page, ignoring the widget's own hiding.
 *
 * @param ctx - Rule context.
 * @returns Findings for each hidden or covered surface.
 */
export const hiddenByHostCss: Rule = ({ snapshot }) => {
	const findings: Finding[] = [];

	for (const { id, hiddenBy, coveredBy } of snapshot.surfaces) {
		if (hiddenBy && !hiddenBy.setByWidget) {
			findings.push({
				id: 'hidden-by-host-css',
				severity: 'error',
				title: `The site's CSS hides the ${SURFACE_NAMES[id]}`,
				why: 'The widget is on the page, but a style on the site keeps it out of sight.',
				evidence: [`${hiddenBy.element}: ${REASONS[hiddenBy.reason]}`],
			});
		}

		if (coveredBy) {
			findings.push({
				id: 'covered-by-element',
				severity: 'warn',
				title: `Something covers the ${SURFACE_NAMES[id]}`,
				why: 'Another element sits on top of it, so visitors cannot click it.',
				evidence: [`Covered by ${coveredBy}`],
			});
		}
	}

	return findings;
};
