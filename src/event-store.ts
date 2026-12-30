import { hasConsent } from '@/src/consent';
import type { DiagnosisReport } from '@/src/diagnosis/types';
import { appendCapped } from '@/src/event-log';
import type { TimelineEvent } from '@/src/types';

/**
 * Builds the session storage key that holds one tab's timeline.
 *
 * @param tabId - Chrome tab id.
 * @returns Storage key for the tab.
 */
export function timelineKey(tabId: number): string {
	return `events:${tabId}`;
}

/**
 * Builds the session storage key that holds one tab's last diagnosis.
 *
 * @param tabId - Chrome tab id.
 * @returns Storage key for the tab.
 */
export function reportKey(tabId: number): string {
	return `report:${tabId}`;
}

let queue: Promise<void> = Promise.resolve();

/**
 * Runs storage writes one at a time. Only the background worker may write, or writes could overlap.
 *
 * @param write - Write to run once the earlier ones finish.
 * @returns Promise that settles with this write. A failed write does not stop later ones.
 */
function enqueue(write: () => Promise<void>): Promise<void> {
	const result = queue.then(write);

	queue = result.catch(() => undefined);

	return result;
}

/**
 * Reads a tab's timeline.
 *
 * @param tabId - Chrome tab id.
 * @returns The events, oldest first.
 */
export async function readTimeline(tabId: number): Promise<TimelineEvent[]> {
	const key = timelineKey(tabId);
	const stored = await chrome.storage.session.get(key);

	return (stored[key] as TimelineEvent[] | undefined) ?? [];
}

/**
 * Appends an event to its tab's timeline. Drops it until the user agreed to what the extension reads.
 *
 * @param event - Event to store.
 * @returns Promise that resolves once the write finishes.
 */
export function recordEvent(event: TimelineEvent): Promise<void> {
	return enqueue(async () => {
		if (!(await hasConsent())) return;

		const events = appendCapped(await readTimeline(event.tabId), event);

		await chrome.storage.session.set({ [timelineKey(event.tabId)]: events });
	});
}

/**
 * Stores a tab's diagnosis, replacing the previous one. Checked as part of the write, because another page can open
 * while the write waits for its turn.
 *
 * @param tabId - Chrome tab id.
 * @param report - Report to store.
 * @param isCurrent - Tells whether the report still belongs to what the tab shows.
 * @returns Promise that resolves once the write finishes.
 */
export function saveReport(tabId: number, report: DiagnosisReport, isCurrent: () => Promise<boolean>): Promise<void> {
	return enqueue(async () => {
		if (await isCurrent()) await chrome.storage.session.set({ [reportKey(tabId)]: report });
	});
}

/**
 * Drops a tab's timeline and diagnosis, when the page changes or the user clears them.
 *
 * @param tabId - Chrome tab id.
 * @returns Promise that resolves once both are removed.
 */
export function clearTab(tabId: number): Promise<void> {
	return enqueue(() => chrome.storage.session.remove([timelineKey(tabId), reportKey(tabId)]));
}
