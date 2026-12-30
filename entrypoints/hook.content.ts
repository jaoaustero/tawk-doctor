import { defineContentScript } from 'wxt/utils/define-content-script';
import { omitStates } from '@/src/diagnosis/settings';
import { pickServerError } from '@/src/server-error';
import { pickSessionFlags } from '@/src/session-flags';
import { removalReason } from '@/src/socket-frames';
import { EMBED_URL_PATTERN, isTawkUrl } from '@/src/tawk-hosts';
import { PAGE_MESSAGE_SOURCE, type PageEvent } from '@/src/types';

const TAWK_TEXT = /tawk/i;

/** Requests whose answer decides whether the widget starts. */
const WATCHED_PATHS = ['/v1/session/start', '/v1/widget-settings'];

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
	return input instanceof Request ? input.url : String(input);
}

/**
 * Reports what a settings or session answer says: the error, the widget settings without the message texts of its
 * states, or three session flags. The extension cannot ask for the settings itself, because Tawk answers it with 403.
 *
 * @param url - Request URL.
 * @param response - Copy of the response.
 * @returns Promise that resolves once the answer is reported.
 */
async function reportAnswer(url: string, response: Response): Promise<void> {
	const body: unknown = await response.json();
	const error = pickServerError(body);
	const flags = pickSessionFlags(body);

	if (error) {
		const kind = error.reason === 'failed' ? 'server-error' : 'request-refused';

		post({ source: 'network', kind, url, detail: error.text });
	} else if (!response.ok) {
		// The request log has the status. A gateway can send JSON too, which is not an answer from Tawk.
		return;
	} else if (url.includes('/v1/widget-settings')) {
		post({ source: 'network', kind: 'settings-loaded', url, settings: omitStates(body) });
	} else if (flags) {
		post({ source: 'network', kind: 'session-start', url, flags });
	}
}

/** Wraps fetch to read two answers from Tawk. The background worker records the requests themselves. */
function hookFetch(): void {
	const originalFetch = window.fetch.bind(window);

	window.fetch = (...args: Parameters<typeof fetch>): Promise<Response> => {
		const url = urlOf(args[0]);

		if (!isTawkUrl(url)) return originalFetch(...args);

		// Chrome reports no CSP violation for a call that comes from an extension's code, and bound to a promise it does not.
		const request = Promise.resolve().then(originalFetch.bind(null, ...args));

		if (WATCHED_PATHS.some((path) => url.includes(path))) {
			// Failed requests and answers that are not JSON are visible in the request log.
			request.then((response) => reportAnswer(url, response.clone())).catch(() => undefined);
		}

		return request;
	};
}

/**
 * Reads a socket frame as text.
 *
 * @param data - Frame data, text or binary.
 * @returns The frame's text.
 */
async function frameText(data: unknown): Promise<string> {
	if (typeof data === 'string') return data;
	if (data instanceof Blob) return data.text();

	return data instanceof ArrayBuffer ? new TextDecoder().decode(data) : '';
}

/** Wraps WebSocket so the life of a Tawk connection is recorded, without the messages it carries. */
function hookWebSocket(): void {
	const OriginalWebSocket = window.WebSocket;

	window.WebSocket = new Proxy(OriginalWebSocket, {
		construct(target, args: unknown[], newTarget) {
			// Keeps the methods of a site's own class that extends WebSocket.
			const socket = Reflect.construct(target, args, newTarget) as WebSocket;
			const url = String(args[0]);

			if (!isTawkUrl(url)) return socket;

			// A site's own class may override addEventListener, and is not ready to be called yet.
			const listen: WebSocket['addEventListener'] = EventTarget.prototype.addEventListener.bind(socket);

			let isOpened = false;

			// The background worker knows the reason, unless the page's CSP kept the socket from connecting at all.
			listen('error', () => {
				if (!isOpened) post({ source: 'network', kind: 'socket-error', url });
			});
			listen('open', () => {
				isOpened = true;
				post({ source: 'network', kind: 'socket-open', url });
				listen('close', ({ code }) =>
					post({ source: 'network', kind: 'socket-close', url, detail: `code ${code}` }),
				);
			});
			listen('message', (event: MessageEvent<unknown>) => {
				void frameText(event.data).then((text) => {
					const reason = removalReason(text);

					if (reason) post({ source: 'network', kind: reason, url });
				});
			});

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

/** Records uncaught errors from Tawk code and CSP violations. */
function hookErrors(): void {
	window.addEventListener('error', (event) => {
		if (TAWK_TEXT.test(event.message) || isTawkUrl(event.filename)) {
			post({ source: 'error', kind: 'uncaught-error', url: event.filename, detail: event.message });
		}
	});

	window.addEventListener('securitypolicyviolation', (event) => {
		const { target, blockedURI, sourceFile, effectiveDirective, disposition } = event;

		// A report-only policy blocks nothing.
		if (disposition === 'report') return;

		// A blocked inline script names no host, so look for the snippet in the script itself.
		const snippet =
			target instanceof HTMLScriptElement ? new RegExp(EMBED_URL_PATTERN).exec(target.text)?.[0] : null;

		if (snippet || isTawkUrl(blockedURI) || isTawkUrl(sourceFile)) {
			post({
				source: 'error',
				kind: 'csp-violation',
				url: snippet ?? blockedURI,
				detail: snippet ? `${effectiveDirective}, inline snippet` : effectiveDirective,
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
