import { isWidgetVisible } from '@/src/diagnosis/load-path';
import type { DiagnosisReport } from '@/src/diagnosis/types';

/** One-line answer to "does the widget show on this page, and if not, why?". */
export interface Verdict {
	tone: 'good' | 'warn' | 'bad';
	title: string;
	detail: string;
}

/**
 * Sums a report up. Whether the widget is visible comes from the page itself, not from the findings.
 *
 * @param report - Finished diagnosis.
 * @returns The verdict shown above the findings and at the top of the shared report.
 */
export function verdictOf(report: DiagnosisReport): Verdict {
	if ('error' in report) return { tone: 'bad', title: 'This page could not be checked', detail: report.error };

	const isVisible = isWidgetVisible(report.snapshot);
	const [main, ...others] = report.findings.filter((finding) => finding.severity !== 'info');
	const title = isVisible ? 'The widget is visible' : 'The widget is not visible';

	if (!main) {
		const detail =
			isVisible ? 'No problems found' : 'No known cause matches. Share the report with the widget team.';

		return { tone: isVisible ? 'good' : 'bad', title, detail };
	}

	return {
		tone: isVisible && main.severity === 'warn' ? 'warn' : 'bad',
		title,
		detail: others.length === 0 ? main.title : `${main.title}, and ${others.length} more below`,
	};
}
