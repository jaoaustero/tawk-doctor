import { isTawkEnvironment, type TawkEnvironment } from '@/src/tawk-hosts';

/** Marker on window messages posted by the page hook. */
export const PAGE_MESSAGE_SOURCE = 'tawk-doctor';

/** Where a timeline event was captured. */
export type EventSource = 'network' | 'console' | 'error';

/** Non-identifying flags read from the session start response. */
export interface SessionFlags {
	agentStatus?: string;
	consentRequired?: boolean;
	timezone?: { tzo: number; utc: number };
}

/** One captured Tawk-related event shown in the timeline. */
export interface TimelineEvent {
	id: string;
	time: number;
	tabId: number;
	source: EventSource;
	/** Chrome's request type (`script`, `xmlhttprequest`…), or the name the page hook gave the event. */
	kind: string;
	url?: string;
	status?: number;
	detail?: string;
	flags?: SessionFlags;
	/** Settings the widget loaded, without its online, offline, away and prechat states. */
	settings?: Record<string, unknown>;
}

/** Event posted by the page hook, before the background adds id and tab id. */
export type PageEvent = Omit<TimelineEvent, 'id' | 'tabId' | 'time'>;

/** Message sent from the page relay to the background worker. */
export interface PageEventMessage {
	type: 'tawk-doctor:page-event';
	event: PageEvent;
}

/** Request from the side panel to diagnose a tab. */
export interface DiagnoseRequest {
	type: 'tawk-doctor:diagnose';
	tabId: number;
	environment: TawkEnvironment;
	/** Reload the page first, so requests and sockets are captured from the start. */
	reloadFirst: boolean;
}

/** Request from the side panel to drop a tab's findings and timeline. */
export interface ClearRequest {
	type: 'tawk-doctor:clear';
	tabId: number;
}

/**
 * Checks whether an unknown runtime message has a given type.
 *
 * @param message - Message received by the background worker.
 * @param type - Message type to look for.
 * @returns True when the message carries that type.
 */
function hasType(message: unknown, type: string): message is Record<string, unknown> {
	return typeof message === 'object' && message !== null && (message as { type?: unknown }).type === type;
}

/**
 * Checks whether an unknown runtime message is a page event message.
 *
 * @param message - Message received by the background worker.
 * @returns True when the message carries a page event.
 */
export function isPageEventMessage(message: unknown): message is PageEventMessage {
	return hasType(message, 'tawk-doctor:page-event') && typeof message.event === 'object';
}

/**
 * Checks whether an unknown runtime message is a diagnose request.
 *
 * @param message - Message received by the background worker.
 * @returns True when the message asks for a diagnosis.
 */
export function isDiagnoseRequest(message: unknown): message is DiagnoseRequest {
	return hasType(message, 'tawk-doctor:diagnose') && isTawkEnvironment(message.environment);
}

/**
 * Checks whether an unknown runtime message is a clear request.
 *
 * @param message - Message received by the background worker.
 * @returns True when the message asks to clear a tab.
 */
export function isClearRequest(message: unknown): message is ClearRequest {
	return hasType(message, 'tawk-doctor:clear');
}
