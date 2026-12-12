/** Marker on window messages posted by the page hook. */
export const PAGE_MESSAGE_SOURCE = 'tawk-doctor';

/** Where a timeline event was captured. */
export type EventSource = 'network' | 'page' | 'console' | 'error';

/** One captured Tawk-related event shown in the timeline. */
/** Non-identifying flags read from the session start response. */
export interface SessionFlags {
	agentStatus?: string;
	consentRequired?: boolean;
	timezone?: { tzo: number; utc: number };
}

export interface TimelineEvent {
	id: string;
	time: number;
	tabId: number;
	source: EventSource;
	kind: string;
	url?: string;
	status?: number;
	detail?: string;
	flags?: SessionFlags;
}

/** Event posted by the page hook, before the background adds id and tab id. */
export type PageEvent = Omit<TimelineEvent, 'id' | 'tabId' | 'time'>;

/** Message sent from the page relay to the background worker. */
export interface PageEventMessage {
	type: 'tawk-doctor:page-event';
	event: PageEvent;
}

/**
 * Checks whether an unknown runtime message is a page event message.
 *
 * @param message - Message received by the background worker.
 * @returns True when the message carries a page event.
 */
export function isPageEventMessage(message: unknown): message is PageEventMessage {
	return (
		typeof message === 'object' &&
		message !== null &&
		(message as { type?: unknown }).type === 'tawk-doctor:page-event' &&
		typeof (message as { event?: unknown }).event === 'object'
	);
}

/** Request from the side panel to diagnose a tab. */
export interface DiagnoseRequest {
	type: 'tawk-doctor:diagnose';
	tabId: number;
}

/**
 * Checks whether an unknown runtime message is a diagnose request.
 *
 * @param message - Message received by the background worker.
 * @returns True when the message asks for a diagnosis.
 */
export function isDiagnoseRequest(message: unknown): message is DiagnoseRequest {
	return (
		typeof message === 'object' &&
		message !== null &&
		(message as { type?: unknown }).type === 'tawk-doctor:diagnose'
	);
}
