import { appendCapped } from '@/src/event-log';
import type { TimelineEvent } from '@/src/types';

/**
 * Builds the session storage key that holds one tab's timeline.
 *
 * @param tabId - Chrome tab id.
 * @returns Storage key for the tab.
 */
export function timelineKey(tabId: number): string {
	return `tab:${tabId}`;
}

let queue: Promise<void> = Promise.resolve();

/**
 * Appends an event to its tab's timeline, one write at a time.
 *
 * @param event - Event to store.
 * @returns Promise that resolves once the write finishes.
 */
export function recordEvent(event: TimelineEvent): Promise<void> {
	queue = queue.then(async () => {
		const key = timelineKey(event.tabId);
		const stored = await chrome.storage.session.get(key);
		const existing = (stored[key] as TimelineEvent[] | undefined) ?? [];

		await chrome.storage.session.set({ [key]: appendCapped(existing, event) });
	});

	return queue;
}

/**
 * Removes a tab's timeline, used on top-level navigation and when the user clears it.
 *
 * @param tabId - Chrome tab id.
 * @returns Promise that resolves once the timeline is removed.
 */
export function clearTimeline(tabId: number): Promise<void> {
	return chrome.storage.session.remove(timelineKey(tabId));
}
