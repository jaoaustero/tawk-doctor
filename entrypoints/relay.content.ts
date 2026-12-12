import { defineContentScript } from 'wxt/utils/define-content-script';
import { PAGE_MESSAGE_SOURCE, type PageEventMessage, type PageEvent } from '@/src/types';

/** Relays events posted by the page hook to the background worker. */
export default defineContentScript({
	matches: ['<all_urls>'],
	runAt: 'document_start',
	allFrames: true,
	main() {
		window.addEventListener('message', (event: MessageEvent<{ source?: string; event?: PageEvent }>) => {
			if (event.source !== window || event.data?.source !== PAGE_MESSAGE_SOURCE || !event.data.event) return;

			const message: PageEventMessage = { type: 'tawk-doctor:page-event', event: event.data.event };

			void chrome.runtime.sendMessage(message).catch(() => undefined);
		});
	},
});
