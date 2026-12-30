import { reloadAndCapture } from '@/src/diagnosis/capture';
import { buildLoadPath } from '@/src/diagnosis/load-path';
import { runRules } from '@/src/diagnosis/run';
import { fetchWidgetSettings } from '@/src/diagnosis/settings';
import { readSnapshot } from '@/src/diagnosis/snapshot';
import type { DiagnosisReport, SettingsResult, Snapshot } from '@/src/diagnosis/types';
import { eventsForEnvironment } from '@/src/event-log';
import { readTimeline } from '@/src/event-store';
import { redact } from '@/src/redact';
import type { TawkEnvironment } from '@/src/tawk-hosts';
import type { DiagnoseRequest } from '@/src/types';

/**
 * Loads settings for the widget on the page, unless the page belongs to the other environment.
 *
 * @param environment - Environment under test.
 * @param snapshot - Page state with the property and widget ids.
 * @returns The settings, or why they were not loaded.
 */
async function loadSettings(environment: TawkEnvironment, snapshot: Snapshot): Promise<SettingsResult> {
	if (snapshot.environment !== null && snapshot.environment !== environment) {
		return { status: 'skipped', reason: `The page uses ${snapshot.environment}` };
	}
	if (snapshot.propertyId === null || snapshot.widgetId === null) {
		return { status: 'skipped', reason: 'No property and widget id' };
	}

	return fetchWidgetSettings(environment, snapshot.propertyId, snapshot.widgetId);
}

/**
 * Reads which page a tab shows.
 *
 * @param tabId - Chrome tab to read.
 * @returns The page, or null when the tab is gone.
 */
function readPage(tabId: number): Promise<chrome.webNavigation.GetFrameResultDetails | null | undefined> {
	return chrome.webNavigation.getFrame({ tabId, frameId: 0 });
}

/**
 * Reads the widget state of a tab, then runs every rule against it.
 *
 * @param request - Tab, environment and whether to reload the page first.
 * @returns The report, a report with an error when the page cannot be read, or null when the page is gone by now.
 */
export async function diagnoseTab({
	tabId,
	environment,
	reloadFirst,
}: DiagnoseRequest): Promise<DiagnosisReport | null> {
	try {
		if (reloadFirst) await reloadAndCapture(tabId, environment);

		if ((await readPage(tabId))?.errorOccurred) {
			throw new Error('The browser shows an error page instead of the site.');
		}

		const { documentId, snapshot } = await readSnapshot(tabId);
		const settings = await loadSettings(environment, snapshot);
		const events = eventsForEnvironment(await readTimeline(tabId), environment);
		const { url } = await chrome.tabs.get(tabId);
		const page = await readPage(tabId);

		// The user opened another page while the settings loaded. The results would show up there.
		if (page?.documentId !== documentId) return null;

		const ctx = { environment, snapshot, events, settings };

		return {
			generatedAt: Date.now(),
			url: redact(url ?? ''),
			environment,
			findings: runRules(ctx),
			path: buildLoadPath(ctx),
			snapshot,
			settings,
		};
	} catch (error) {
		const tab = await chrome.tabs.get(tabId).catch(() => null);

		return (
			tab && {
				generatedAt: Date.now(),
				url: redact(tab.url ?? ''),
				environment,
				error: error instanceof Error ? error.message : String(error),
			}
		);
	}
}
