import type { TimelineEvent } from '@/src/types';

/** Maximum number of events kept per tab. */
export const MAX_EVENTS_PER_TAB = 500;

/**
 * Appends an event and drops the oldest entries beyond the cap.
 *
 * @param events - Existing events for a tab, oldest first.
 * @param event - Event to append.
 * @param cap - Maximum number of events to keep.
 * @returns A new array with the event appended.
 */
export function appendCapped(events: TimelineEvent[], event: TimelineEvent, cap = MAX_EVENTS_PER_TAB): TimelineEvent[] {
	const next = [...events, event];

	return next.length > cap ? next.slice(next.length - cap) : next;
}
