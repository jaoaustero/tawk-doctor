import { isAbortError, isNetworkError } from '@/src/network-error';
import { redact } from '@/src/redact';
import { environmentOf, type TawkEnvironment } from '@/src/tawk-hosts';
import type { TimelineEvent } from '@/src/types';

/** Maximum number of events kept per tab. */
export const MAX_EVENTS_PER_TAB = 500;

/** Detail of a request that was still open when the check ended. A firewall that drops traffic causes no error. */
export const NO_ANSWER = 'No answer';

/** Readable names for event kinds. Kinds without one are shown as they are. */
const KIND_LABELS: Record<string, string> = {
	'xmlhttprequest': 'Fetch',
	'script': 'Script',
	'stylesheet': 'Stylesheet',
	'image': 'Image',
	'media': 'Media',
	'font': 'Font',
	'sub_frame': 'Frame',
	'websocket': 'Socket failed',
	'settings-loaded': 'Settings loaded',
	'session-start': 'Session started',
	'server-error': 'Server error',
	'request-refused': 'Request refused',
	'socket-open': 'Socket opened',
	'socket-close': 'Socket closed',
	'visitor-banned': 'Visitor banned',
	'property-disabled': 'Property disabled',
	'csp-violation': 'Blocked by CSP',
	'uncaught-error': 'Uncaught error',
	'error': 'Console error',
	'warn': 'Console warning',
};

const SOCKET_KINDS = ['websocket', 'socket-open', 'socket-close', 'visitor-banned', 'property-disabled'];

const PROBLEM_KINDS = [
	'server-error',
	'request-refused',
	'visitor-banned',
	'property-disabled',
	'csp-violation',
	'uncaught-error',
	'error',
];

/**
 * Builds a timeline event with a fresh id and the current time. Session and visitor ids are removed here, so
 * nothing that is stored, shown or shared can contain them.
 *
 * @param tabId - Tab the event belongs to.
 * @param fields - Event fields without id, tab id and time.
 * @returns The complete timeline event.
 */
export function createEvent(tabId: number, fields: Omit<TimelineEvent, 'id' | 'tabId' | 'time'>): TimelineEvent {
	return {
		...fields,
		url: fields.url === undefined ? undefined : redact(fields.url),
		detail: fields.detail === undefined ? undefined : redact(fields.detail),
		id: crypto.randomUUID(),
		tabId,
		time: Date.now(),
	};
}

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

/**
 * Keeps the events of one environment, plus events that name no Tawk host (console messages, for example).
 *
 * @param events - Tab timeline, oldest first.
 * @param environment - Environment under test.
 * @returns The matching events, oldest first.
 */
export function eventsForEnvironment(events: TimelineEvent[], environment: TawkEnvironment): TimelineEvent[] {
	return events.filter((event) => {
		const source = event.url === undefined ? null : environmentOf(event.url);

		return source === null || source === environment;
	});
}

/**
 * Checks whether the page cancelled a request itself, which tells nothing about Tawk.
 *
 * @param event - Event to check.
 * @returns True for cancelled requests and sockets.
 */
export function isCancelled(event: TimelineEvent): boolean {
	return isAbortError(event.detail);
}

/**
 * Checks whether a request got no usable answer. A request the page cancelled itself does not count.
 *
 * @param event - Event to check.
 * @returns True for HTTP errors, network errors reported by the browser, and requests without an answer.
 */
export function isFailedRequest(event: TimelineEvent): boolean {
	if (event.status !== undefined) return event.status >= 400;
	if (event.detail === NO_ANSWER) return true;

	return isNetworkError(event.detail) && !isCancelled(event);
}

/**
 * Lists the requests that failed for good. A retry that worked, or a slow answer that came in the end, clears a failure.
 *
 * @param events - Captured events, oldest first.
 * @returns The failed requests, oldest first.
 */
export function failedRequests(events: TimelineEvent[]): TimelineEvent[] {
	return events.filter((event, index) => {
		const isLoadedLater = () => {
			return events.slice(index + 1).some((later) => {
				return later.url === event.url && !isFailedRequest(later) && !isCancelled(later);
			});
		};

		return isFailedRequest(event) && !isLoadedLater();
	});
}

/**
 * Checks whether an event belongs to the live connection.
 *
 * @param event - Event to check.
 * @returns True for WebSocket events.
 */
export function isSocketEvent(event: TimelineEvent): boolean {
	return SOCKET_KINDS.includes(event.kind);
}

/**
 * Checks whether an open socket was cut off, by the network or the server. The widget and the page close theirs with
 * one of the codes for a normal end.
 *
 * @param event - Event to check.
 * @returns True for sockets that closed with any other code.
 */
export function isDroppedSocket(event: TimelineEvent): boolean {
	return event.kind === 'socket-close' && !/^code (1000|1001|1005)$/.test(event.detail ?? '');
}

/**
 * Checks whether an event shows something going wrong.
 *
 * @param event - Event to check.
 * @returns True for failed requests, failed sockets and errors.
 */
export function isProblemEvent(event: TimelineEvent): boolean {
	return isFailedRequest(event) || isDroppedSocket(event) || PROBLEM_KINDS.includes(event.kind);
}

/**
 * Names an event for people.
 *
 * @param event - Event to name.
 * @returns A label such as "Fetch" or "Socket opened".
 */
export function eventLabel(event: TimelineEvent): string {
	return KIND_LABELS[event.kind] ?? event.kind;
}

/**
 * Describes how an event ended, with Chrome's error prefix removed.
 *
 * @param event - Event to describe.
 * @returns The HTTP status, the error, or an empty string when the label says it all.
 */
export function eventOutcome(event: TimelineEvent): string {
	if (event.status !== undefined) return String(event.status);
	if (event.flags?.agentStatus !== undefined) return `agents ${event.flags.agentStatus}`;

	return event.detail?.replace(/^net::/, '') ?? '';
}
