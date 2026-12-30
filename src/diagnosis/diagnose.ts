import { reloadAndCapture } from '@/src/diagnosis/capture';
import { buildLoadPath } from '@/src/diagnosis/load-path';
import { runRules } from '@/src/diagnosis/run';
import { capturedSettings } from '@/src/diagnosis/settings';
import { readSnapshot } from '@/src/diagnosis/snapshot';
import type { DiagnosisReport } from '@/src/diagnosis/types';
import { eventsForEnvironment } from '@/src/event-log';
import { readTimeline } from '@/src/event-store';
import { redact } from '@/src/redact';
import type { DiagnoseRequest } from '@/src/types';

/**
 * Reads which page a tab shows.
 *
 * @param tabId - Chrome tab to read.
 * @returns The page, or null when the tab is gone.
 */
export function readPage(tabId: number): Promise<chrome.webNavigation.GetFrameResultDetails | null | undefined> {
	return chrome.webNavigation.getFrame({ tabId, frameId: 0 });
}

/** Report with the page it describes. */
export interface Diagnosis {
	documentId: string;
	report: DiagnosisReport;
}

/**
 * Reads the widget state of a tab, then runs every rule against it.
 *
 * @param request - Tab, environment and whether to reload the page first.
 * @returns The report, a report with an error when the page cannot be read, or null when the tab is gone.
 */
export async function diagnoseTab({ tabId, environment, reloadFirst }: DiagnoseRequest): Promise<Diagnosis | null> {
	// Rejects when the tab is gone.
	if (reloadFirst) await reloadAndCapture(tabId, environment).catch(() => undefined);

	const page = await readPage(tabId);
	const tab = await chrome.tabs.get(tabId).catch(() => null);

	if (!page || !tab) return null;

	const { documentId } = page;
	const base = { generatedAt: Date.now(), url: redact(tab.url ?? ''), environment };

	try {
		if (page.errorOccurred) throw new Error('The browser shows an error page instead of the site.');

		const snapshot = await readSnapshot(tabId, documentId);
		const events = eventsForEnvironment(await readTimeline(tabId), environment);
		const ctx = { environment, snapshot, events, settings: capturedSettings(events) };

		return {
			documentId,
			report: {
				...base,
				generatedAt: Date.now(),
				findings: runRules(ctx),
				path: buildLoadPath(ctx),
				snapshot,
				settings: ctx.settings,
			},
		};
	} catch (error) {
		return { documentId, report: { ...base, error: error instanceof Error ? error.message : String(error) } };
	}
}
