import { defineBackground } from 'wxt/utils/define-background';
import { diagnoseTab } from '@/src/diagnosis/diagnose';
import { clearTimeline, recordEvent } from '@/src/event-store';
import { isTawkUrl } from '@/src/tawk-hosts';
import { isDiagnoseRequest, isPageEventMessage, type TimelineEvent } from '@/src/types';

const TAWK_URL_FILTERS = ['*://*.tawk.to/*', '*://*.tawk.link/*', '*://*.tawkto.link/*'];

/**
 * Builds a timeline event with a fresh id and the current time.
 *
 * @param tabId - Tab the event belongs to.
 * @param fields - Event fields without id, tab id and time.
 * @returns The complete timeline event.
 */
function buildEvent(tabId: number, fields: Omit<TimelineEvent, 'id' | 'tabId' | 'time'>): TimelineEvent {
	return { ...fields, id: crypto.randomUUID(), tabId, time: Date.now() };
}

export default defineBackground(() => {
	void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

	chrome.webRequest.onCompleted.addListener(
		(details) => {
			if (details.tabId < 0 || !isTawkUrl(details.url)) return;

			void recordEvent(
				buildEvent(details.tabId, {
					source: 'network',
					kind: details.type,
					url: details.url,
					status: details.statusCode,
				}),
			);
		},
		{ urls: TAWK_URL_FILTERS },
	);

	chrome.webRequest.onErrorOccurred.addListener(
		(details) => {
			if (details.tabId < 0 || !isTawkUrl(details.url)) return;

			void recordEvent(
				buildEvent(details.tabId, {
					source: 'network',
					kind: details.type,
					url: details.url,
					detail: details.error,
				}),
			);
		},
		{ urls: TAWK_URL_FILTERS },
	);

	chrome.runtime.onMessage.addListener((message: unknown, sender) => {
		if (!isPageEventMessage(message) || sender.tab?.id === undefined) return;

		void recordEvent(buildEvent(sender.tab.id, message.event));
	});

	chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
		if (!isDiagnoseRequest(message)) return;

		void diagnoseTab(message.tabId).then(sendResponse);

		return true;
	});

	chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
		if (changeInfo.url !== undefined) void clearTimeline(tabId);
	});
});
