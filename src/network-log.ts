import { createEvent } from '@/src/event-log';
import { recordEvent } from '@/src/event-store';
import { environmentOf, TAWK_URL_FILTERS, type TawkEnvironment } from '@/src/tawk-hosts';

/** Request that has no answer yet. */
interface OpenRequest {
	tabId: number;
	kind: string;
	url: string;
	startedAt: number;
}

/** Open requests by Chrome's request id. Kept in memory, because they only matter while a check is running. */
const openRequests = new Map<string, OpenRequest>();

/** Requests that were open when their page went away. How they end says nothing about the page that replaced it. */
const abandonedRequests = new Set<string>();

/** Records every finished request to Tawk, and keeps track of the ones the widget cannot start without. */
export function watchNetwork(): void {
	chrome.webRequest.onBeforeRequest.addListener(
		({ requestId, tabId, type, url }) => {
			if (tabId >= 0) openRequests.set(requestId, { tabId, kind: type, url, startedAt: Date.now() });

			return undefined;
		},
		{ urls: TAWK_URL_FILTERS, types: ['script', 'xmlhttprequest', 'websocket'] },
	);

	chrome.webRequest.onCompleted.addListener(
		({ requestId, tabId, type, url, statusCode }) => {
			openRequests.delete(requestId);

			if (abandonedRequests.delete(requestId)) return;
			// The page hook reports opened sockets, together with what happens to them later.
			if (tabId < 0 || type === 'websocket') return;

			void recordEvent(createEvent(tabId, { source: 'network', kind: type, url, status: statusCode }));
		},
		{ urls: TAWK_URL_FILTERS },
	);

	chrome.webRequest.onErrorOccurred.addListener(
		({ requestId, tabId, type, url, error }) => {
			openRequests.delete(requestId);

			if (abandonedRequests.delete(requestId)) return;
			if (tabId >= 0) void recordEvent(createEvent(tabId, { source: 'network', kind: type, url, detail: error }));
		},
		{ urls: TAWK_URL_FILTERS },
	);
}

/**
 * Lists a tab's requests to one environment that have no answer yet.
 *
 * @param tabId - Chrome tab id.
 * @param environment - Environment to list.
 * @returns The open requests, oldest first.
 */
export function openRequestsOf(tabId: number, environment: TawkEnvironment): OpenRequest[] {
	return [...openRequests.values()].filter((request) => {
		return request.tabId === tabId && environmentOf(request.url) === environment;
	});
}

/**
 * Stops following a tab's open requests, because another page takes its place.
 *
 * @param tabId - Chrome tab id.
 */
export function abandonRequests(tabId: number): void {
	for (const [requestId, request] of openRequests) {
		if (request.tabId !== tabId) continue;

		openRequests.delete(requestId);
		abandonedRequests.add(requestId);
	}
}
