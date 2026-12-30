import type { DiagnosisReport } from '@/src/diagnosis/types';
import type { TimelineEvent } from '@/src/types';

/** Query parameters that carry session or visitor identifiers. */
const SECRET_PARAMS = /^(k|sk|tkn|token|uid|visitor|vid)$/i;

/** Timeline entries included in the report. */
const MAX_TIMELINE = 50;

/**
 * Removes identifiers from a URL, including those embedded in free text.
 *
 * @param text - URL or text that may contain one.
 * @returns The text with secret query values replaced.
 */
export function redact(text: string): string {
	return text.replace(/([?&])([^=&\s]+)=([^&\s]*)/g, (match, sep: string, key: string) =>
		SECRET_PARAMS.test(key) ? `${sep}${key}=[redacted]` : match,
	);
}

/**
 * Formats the settings summary as Markdown lines.
 *
 * @param report - Report with optional settings.
 * @returns Markdown lines for the settings section.
 */
function settingsLines(report: DiagnosisReport): string[] {
	const settings = report.settings;

	if (!settings || settings.status !== 'ok') {
		return [settings?.status === 'error' ? `Could not load settings: ${settings.error}` : 'Settings not loaded.'];
	}

	const { visibility, scheduler, consentConfigured, settingsVersion } = settings.settings;

	return [
		`- Settings version: ${settingsVersion}`,
		`- Visibility: all ${JSON.stringify(visibility.all)}, desktop ${JSON.stringify(visibility.desktop)}, mobile ${JSON.stringify(visibility.mobile)}`,
		`- Schedule: ${scheduler.enabled ? `enabled, ${scheduler.slots.length} slot(s)` : 'off'}`,
		`- Consent form configured: ${consentConfigured ? 'yes' : 'no'}`,
	];
}

/**
 * Builds the Markdown report for a ticket, with session keys and visitor ids removed.
 *
 * @param report - Diagnosis report.
 * @param events - Tab timeline, oldest first.
 * @returns Markdown text.
 */
export function buildMarkdownReport(report: DiagnosisReport, events: TimelineEvent[]): string {
	const lines: string[] = [
		'# Tawk Doctor report',
		'',
		`- Page: ${redact(report.url)}`,
		`- Generated: ${new Date(report.generatedAt).toISOString()}`,
		'',
	];

	if (report.error) {
		lines.push(`Error: ${report.error}`);
	} else {
		lines.push('## Findings', '');

		if (report.findings.length === 0) lines.push('No problems found by the checks.');

		for (const finding of report.findings) {
			lines.push(`### [${finding.severity.toUpperCase()}] ${finding.title}`, '', finding.why, '');
			for (const item of finding.evidence) lines.push(`- ${redact(item)}`);
			lines.push('');
		}

		lines.push('## Checks', '');
		for (const check of report.checks) {
			lines.push(`- ${check.ok ? 'OK' : 'FAIL'} ${check.label}: ${redact(check.detail)}`);
		}

		lines.push('', '## Settings', '', ...settingsLines(report));
	}

	const recent = events.slice(-MAX_TIMELINE);

	lines.push('', `## Timeline (last ${recent.length})`, '');

	for (const event of recent) {
		const time = new Date(event.time).toISOString();
		const status = event.status === undefined ? '' : ` HTTP ${event.status}`;
		const url = event.url ? ` ${redact(event.url)}` : '';
		const detail = event.detail ? ` (${redact(event.detail)})` : '';

		lines.push(`- ${time} [${event.source}] ${event.kind}${status}${url}${detail}`);
	}

	return lines.join('\n');
}
