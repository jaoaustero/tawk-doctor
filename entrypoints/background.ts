import { defineBackground } from 'wxt/utils/define-background';
import { diagnoseTab } from '@/src/diagnosis/diagnose';
import { createEvent } from '@/src/event-log';
import { clearTab, recordEvent, saveReport } from '@/src/event-store';
import { watchNetwork } from '@/src/network-log';
import { isClearRequest, isDiagnoseRequest, isPageEventMessage } from '@/src/types';

export default defineBackground(() => {
	void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

	watchNetwork();

	chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
		if (isPageEventMessage(message)) {
			if (sender.tab?.id !== undefined) void recordEvent(createEvent(sender.tab.id, message.event));

			return;
		}

		if (isClearRequest(message)) {
			void clearTab(message.tabId).finally(() => sendResponse());

			return true;
		}

		if (isDiagnoseRequest(message)) {
			void diagnoseTab(message)
				.then((report) => report && saveReport(message.tabId, report))
				.finally(() => sendResponse());

			return true;
		}
	});

	// Fires for reloads too, before the new page requests anything. In-page navigation keeps the widget, so it is ignored.
	chrome.webNavigation.onCommitted.addListener(({ tabId, frameId }) => {
		if (frameId === 0) void clearTab(tabId);
	});

	// A page that does not open shows an error page without a commit. An aborted navigation leaves the old page in place.
	chrome.webNavigation.onErrorOccurred.addListener(({ tabId, frameId, error }) => {
		if (frameId === 0 && error !== 'net::ERR_ABORTED') void clearTab(tabId);
	});

	chrome.tabs.onRemoved.addListener((tabId) => void clearTab(tabId));
});
