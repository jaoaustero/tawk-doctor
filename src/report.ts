import { STAGES } from '@/src/diagnosis/load-path';
import { describeSettings } from '@/src/diagnosis/settings';
import type { CompleteReport, DiagnosisReport, Outcome, Severity } from '@/src/diagnosis/types';
import { eventLabel, eventOutcome, isProblemEvent, isSocketEvent } from '@/src/event-log';
import { recommendArticles } from '@/src/kb/recommend';
import { ENVIRONMENTS, isMainScript, parseEmbedUrl } from '@/src/tawk-hosts';
import type { TimelineEvent } from '@/src/types';
import { verdictOf } from '@/src/verdict';

/** Calls listed in the report, so it stays short enough for one Slack message. */
const MAX_CALLS = 25;

/** Evidence lines listed per finding, in the report and in the panel. */
export const MAX_EVIDENCE = 5;

const STATUS_MARKS: Record<Outcome['status'], string> = { pass: '✅', fail: '❌', unknown: '➖' };

/** Severity in words, so it never depends on color alone. */
export const SEVERITY_LABELS: Record<Severity, string> = { error: 'Problem', warn: 'Warning', info: 'Note' };

/**
 * Formats text as inline code. Page content can end up here, so nothing in it may close the code span.
 *
 * @param text - Text to format.
 * @returns Markdown inline code on one line.
 */
function code(text: string): string {
	return `\`${text.replaceAll('`', "'").replace(/\s+/g, ' ')}\``;
}

/**
 * Names a browser. The extension runs in Chromium browsers, and all of them call themselves Chrome too.
 *
 * @param userAgent - User agent of the page.
 * @returns Name, version and system, or the user agent itself when a phone is emulated that never runs Chromium.
 */
function browserOf(userAgent: string): string {
	const names: Record<string, string> = { Edg: 'Edge', OPR: 'Opera' };
	const match = /(Edg|OPR)\/(\d+)/.exec(userAgent) ?? /(Chrome)\/(\d+)/.exec(userAgent);
	const system = ['Windows', 'Android', 'Mac', 'CrOS', 'Linux'].find((name) => userAgent.includes(name));

	return match && system ? `${names[match[1]] ?? match[1]} ${match[2]} on ${system}` : userAgent;
}

/**
 * Checks whether a call helps to trace a problem. Files that loaded fine are left out, except the two that start
 * the widget.
 *
 * @param event - Captured event.
 * @returns True when the report should list the event.
 */
function isKeyCall(event: TimelineEvent): boolean {
	if (isProblemEvent(event) || isSocketEvent(event)) return true;
	if (event.kind === 'xmlhttprequest' || event.kind === 'session-start') return true;

	return isMainScript(event.url) || parseEmbedUrl(event.url ?? '') !== null;
}

/**
 * Formats each finding as a numbered heading with its evidence and guides below. List items stay on one line, because
 * Slack splits longer ones into several items.
 *
 * @param report - Finished diagnosis.
 * @returns Markdown lines, empty when nothing was found.
 */
function findingLines({ findings }: CompleteReport): string[] {
	const articles = recommendArticles(findings);

	return findings.flatMap((finding, index) => {
		const hidden = finding.evidence.length - MAX_EVIDENCE;

		return [
			`**${index + 1}. ${SEVERITY_LABELS[finding.severity]}: ${finding.title}**`,
			finding.why,
			'',
			...finding.evidence.slice(0, MAX_EVIDENCE).map((item) => `- ${code(item)}`),
			...(hidden > 0 ? [`- and ${hidden} more`] : []),
			...(articles.get(finding) ?? []).map(({ title, url }) => `- Guide: [${title}](${url})`),
			'',
		];
	});
}

/**
 * Formats the captured calls as a table in a code block, with times relative to the first one.
 *
 * @param events - Captured events, oldest first.
 * @returns Markdown lines, empty when nothing was captured.
 */
function callLines(events: TimelineEvent[]): string[] {
	const key = events.filter(isKeyCall);
	const calls = key.slice(-MAX_CALLS);

	if (calls.length === 0) return ['**Calls:** none captured'];

	const rows = calls.map((event) => {
		const offset = `+${((event.time - events[0].time) / 1000).toFixed(2)}s`;
		const address = (event.url ?? '').replace(/^\w+:\/\//, '').replace(/[?#].*$/, '');

		return [offset.padStart(8), eventLabel(event), eventOutcome(event), address]
			.filter(Boolean)
			.join('  ')
			.replace(/\s*\n\s*/g, ' ')
			.replaceAll('```', "'''");
	});

	return [`**Key calls (${calls.length} of ${events.length} captured)**`, '', '```', ...rows, '```'];
}

/**
 * Builds the report to share, as Markdown.
 *
 * @param report - Finished diagnosis.
 * @param events - Captured events of the same environment, oldest first.
 * @returns Markdown text.
 */
export function buildMarkdownReport(report: DiagnosisReport, events: TimelineEvent[]): string {
	const verdict = verdictOf(report);
	const environment = ENVIRONMENTS[report.environment].label;
	const checkedAt = `${new Date(report.generatedAt).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
	const heading = `**Tawk Doctor: ${verdict.title.charAt(0).toLowerCase()}${verdict.title.slice(1)}**`;

	if ('error' in report) {
		return [
			heading,
			code(report.error),
			'',
			`- Page: ${report.url}`,
			`- Environment: ${environment}`,
			`- Checked: ${checkedAt}`,
		].join('\n');
	}

	const { snapshot, settings } = report;

	return [
		heading,
		verdict.detail,
		'',
		`- Page: ${report.url}`,
		`- Property ID: ${snapshot.propertyId ? code(snapshot.propertyId) : 'not found'}`,
		`- Widget ID: ${snapshot.widgetId ? code(snapshot.widgetId) : 'not found'}`,
		`- Environment: ${environment}`,
		`- Browser: ${browserOf(snapshot.userAgent)}, ${snapshot.isMobile ? 'mobile' : 'desktop'}, ${snapshot.viewport}`,
		`- Checked: ${checkedAt}`,
		'',
		...findingLines(report),
		'**Load path**',
		'',
		...report.path.map(({ stage, status, detail }) => `- ${STATUS_MARKS[status]} ${STAGES[stage]}: ${detail}`),
		'',
		'**Settings**',
		'',
		...(settings.status === 'ok' ?
			describeSettings(settings.settings).map(([label, value]) => `- ${label}: ${value}`)
		:	[`- Not loaded: ${settings.reason}`]),
		'',
		...callLines(events),
	].join('\n');
}
