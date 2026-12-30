import { defineBackground } from 'wxt/utils/define-background';
import { diagnoseTab, readPage } from '@/src/diagnosis/diagnose';
import { createEvent } from '@/src/event-log';
import { clearTab, recordEvent, saveReport } from '@/src/event-store';
import { abandonRequests, isSocketStarted, watchNetwork } from '@/src/network-log';
import { type DiagnoseRequest, isClearRequest, isDiagnoseRequest, isPageEventMessage } from '@/src/types';

/** Last check started in each tab. The panel can be closed and opened again while an earlier one still runs. */
const latestChecks = new Map<number, DiagnoseRequest>();

/** Page each tab shows. A message from the page before it can arrive late. */
const currentPages = new Map<number, string>();

/**
 * Diagnoses a tab and stores the report, unless a newer check started or another page opened meanwhile.
 *
 * @param request - Request from the side panel.
 * @returns Promise that resolves once the check is done.
 */
async function check(request: DiagnoseRequest): Promise<void> {
	const { tabId } = request;

	latestChecks.set(tabId, request);

	const diagnosis = await diagnoseTab(request);

	if (!diagnosis) return;

	await saveReport(tabId, diagnosis.report, async () => {
		return latestChecks.get(tabId) === request && (await readPage(tabId))?.documentId === diagnosis.documentId;
	});
}

/**
 * Forgets what belongs to the page a tab showed until now.
 *
 * @param tabId - Chrome tab id.
 */
function leavePage(tabId: number): void {
	abandonRequests(tabId);
	void clearTab(tabId);
}

export default defineBackground(() => {
	void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

	watchNetwork();

	chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
		if (isPageEventMessage(message)) {
			const { tab, frameId, documentId } = sender;

			if (tab?.id === undefined) return;

			const page = currentPages.get(tab.id);

			if (frameId === 0 && page !== undefined && page !== documentId) return;

			const { kind, url = '' } = message.event;

			if (kind !== 'socket-error') {
				void recordEvent(createEvent(tab.id, message.event));
			} else if (!isSocketStarted(tab.id, url)) {
				void recordEvent(
					createEvent(tab.id, { source: 'error', kind: 'csp-violation', url, detail: 'connect-src' }),
				);
			}

			return;
		}

		if (isClearRequest(message)) {
			void clearTab(message.tabId).finally(() => sendResponse());

			return true;
		}

		if (isDiagnoseRequest(message)) {
			void check(message).finally(() => sendResponse());

			return true;
		}
	});

	// Fires for reloads too, before the new page requests anything. In-page navigation keeps the widget, so it is ignored.
	chrome.webNavigation.onCommitted.addListener(({ tabId, frameId, documentId }) => {
		if (frameId !== 0) return;

		currentPages.set(tabId, documentId);
		leavePage(tabId);
	});

	// A page that does not open shows an error page without a commit. An aborted navigation leaves the old page in place.
	chrome.webNavigation.onErrorOccurred.addListener(({ tabId, frameId, error }) => {
		if (frameId === 0 && error !== 'net::ERR_ABORTED') leavePage(tabId);
	});

	chrome.tabs.onRemoved.addListener((tabId) => {
		latestChecks.delete(tabId);
		currentPages.delete(tabId);
		leavePage(tabId);
	});
});
