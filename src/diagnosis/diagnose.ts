import { fetchWidgetSettings } from '@/src/diagnosis/settings';
import { collectSnapshot } from '@/src/diagnosis/snapshot';
import { buildChecks, runRules } from '@/src/diagnosis/run';
import type { DiagnosisReport, SettingsResult, Snapshot } from '@/src/diagnosis/types';
import { timelineKey } from '@/src/event-store';
import type { TimelineEvent } from '@/src/types';

/**
 * Reads the widget state of a tab, then runs every rule against it.
 *
 * @param tabId - Chrome tab to diagnose.
 * @returns The report, or a report with an error when the page cannot be inspected.
 */
export async function diagnoseTab(tabId: number): Promise<DiagnosisReport> {
	const tab = await chrome.tabs.get(tabId);
	const url = tab.url ?? '';
	const generatedAt = Date.now();

	let snapshot: Snapshot;

	try {
		const [injection] = await chrome.scripting.executeScript({
			target: { tabId },
			world: 'MAIN',
			func: collectSnapshot,
		});

		snapshot = injection.result as Snapshot;
	} catch (error) {
		return { generatedAt, url, findings: [], checks: [], error: `Cannot inspect this page: ${String(error)}` };
	}

	const key = timelineKey(tabId);
	const stored = await chrome.storage.session.get(key);
	const events = (stored[key] as TimelineEvent[] | undefined) ?? [];

	const settings: SettingsResult =
		snapshot.propertyId && snapshot.widgetId ?
			await fetchWidgetSettings(snapshot.propertyId, snapshot.widgetId)
		:	{ status: 'skipped', reason: 'Property or widget id missing' };

	const ctx = { snapshot, events, settings };

	return { generatedAt, url, findings: runRules(ctx), checks: buildChecks(ctx), snapshot, settings };
}
