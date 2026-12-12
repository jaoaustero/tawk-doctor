import { defineContentScript } from 'wxt/utils/define-content-script';
import { pickSessionFlags } from '@/src/session-flags';
import { isTawkUrl } from '@/src/tawk-hosts';
import { PAGE_MESSAGE_SOURCE, type PageEvent } from '@/src/types';

const TAWK_TEXT = /tawk/i;

/**
 * Posts a captured event to the isolated-world relay.
 *
 * @param event - Event to send.
 */
function post(event: PageEvent): void {
	window.postMessage({ source: PAGE_MESSAGE_SOURCE, event }, '*');
}

/**
 * Returns the URL string from a fetch input.
 *
 * @param input - Value passed to fetch.
 * @returns The request URL.
 */
function urlOf(input: RequestInfo | URL): string {
	if (typeof input === 'string') return input;
	if (input instanceof URL) return input.href;

	return input.url;
}

/** Wraps fetch so Tawk requests and their failures are recorded. */
function hookFetch(): void {
	const originalFetch = window.fetch.bind(window);

	window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
		const url = urlOf(input);

		if (!isTawkUrl(url)) return originalFetch(input, init);

		return originalFetch(input, init).then(
			(response) => {
				post({ source: 'network', kind: 'fetch', url, status: response.status });

				if (url.includes('/v1/session/start') && response.ok) {
					response
						.clone()
						.json()
						.then((body: unknown) => {
							const flags = pickSessionFlags(body);

							if (flags) post({ source: 'network', kind: 'session-start', url, flags });
						})
						.catch(() => undefined);
				}

				return response;
			},
			(error: unknown) => {
				post({ source: 'network', kind: 'fetch-failed', url, detail: String(error) });

				throw error;
			},
		);
	};
}

/** Wraps WebSocket so Tawk socket opens, errors and closes are recorded. */
function hookWebSocket(): void {
	const OriginalWebSocket = window.WebSocket;

	window.WebSocket = new Proxy(OriginalWebSocket, {
		construct(target, args: [string | URL, string | string[] | undefined]) {
			const socket = new target(args[0], args[1]);
			const url = String(args[0]);

			if (!isTawkUrl(url)) return socket;

			socket.addEventListener('open', () => post({ source: 'network', kind: 'socket-open', url }));
			socket.addEventListener('error', () => post({ source: 'network', kind: 'socket-error', url }));
			socket.addEventListener('close', (event) =>
				post({ source: 'network', kind: 'socket-close', url, detail: `code ${event.code}` }),
			);

			return socket;
		},
	});
}

/** Records console errors and warnings that mention Tawk. */
function hookConsole(): void {
	for (const level of ['error', 'warn'] as const) {
		const original = console[level].bind(console);

		console[level] = (...args: unknown[]) => {
			const text = args
				.map((arg) =>
					typeof arg === 'string' ? arg
					: arg instanceof Error ? arg.message
					: '',
				)
				.join(' ');

			if (TAWK_TEXT.test(text)) {
				post({ source: 'console', kind: level, detail: text.slice(0, 500) });
			}

			original(...args);
		};
	}
}

/** Records Tawk script load failures, uncaught errors and CSP violations. */
function hookErrors(): void {
	window.addEventListener(
		'error',
		(event) => {
			const target = event.target;

			if (target instanceof HTMLScriptElement || target instanceof HTMLLinkElement) {
				const url = target instanceof HTMLScriptElement ? target.src : target.href;

				if (isTawkUrl(url)) post({ source: 'error', kind: 'resource-load-failed', url });

				return;
			}

			if (TAWK_TEXT.test(event.message) || isTawkUrl(event.filename)) {
				post({ source: 'error', kind: 'uncaught-error', url: event.filename, detail: event.message });
			}
		},
		true,
	);

	window.addEventListener('securitypolicyviolation', (event) => {
		if (isTawkUrl(event.blockedURI) || TAWK_TEXT.test(event.sourceFile)) {
			post({
				source: 'error',
				kind: 'csp-violation',
				url: event.blockedURI,
				detail: event.violatedDirective,
			});
		}
	});
}

export default defineContentScript({
	matches: ['<all_urls>'],
	runAt: 'document_start',
	allFrames: true,
	world: 'MAIN',
	main() {
		hookFetch();
		hookWebSocket();
		hookConsole();
		hookErrors();
	},
});
