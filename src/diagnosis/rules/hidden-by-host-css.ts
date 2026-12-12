import type { Finding, Rule } from '@/src/diagnosis/types';

/**
 * Reports widget surfaces hidden or covered by the host page's CSS. Hiding set by the widget itself is ignored.
 *
 * @param ctx - Rule context.
 * @returns Findings for each hidden or covered surface.
 */
export const hiddenByHostCss: Rule = ({ snapshot }) => {
	const findings: Finding[] = [];

	for (const surface of snapshot.surfaces) {
		if (!surface.present) continue;

		if (surface.hiddenBy && !surface.hiddenBy.setByWidget) {
			findings.push({
				id: 'hidden-by-host-css',
				severity: 'error',
				title: `${surface.id} is hidden by the page`,
				why: `A style on the page hides the widget (${surface.hiddenBy.reason}).`,
				evidence: [`${surface.hiddenBy.element}: ${surface.hiddenBy.reason}`],
				kbTags: ['widget-visibility', 'custom-css'],
			});
		}

		if (surface.coveredBy) {
			findings.push({
				id: 'hidden-by-host-css',
				severity: 'warn',
				title: `${surface.id} is covered by another element`,
				why: 'Another element sits on top of the widget, so visitors cannot click it.',
				evidence: [`covered by ${surface.coveredBy}`],
				kbTags: ['widget-visibility', 'z-index'],
			});
		}
	}

	return findings;
};
