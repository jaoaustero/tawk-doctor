import { createEvent, eventsForEnvironment, isSocketEvent, NO_ANSWER } from '@/src/event-log';
import { readTimeline, recordEvent } from '@/src/event-store';
import { openRequestsOf } from '@/src/network-log';
import type { TawkEnvironment } from '@/src/tawk-hosts';
import type { TimelineEvent } from '@/src/types';

const POLL_MS = 250;
/** Longest wait for the page itself to load. */
const LOAD_TIMEOUT_MS = 30_000;
/** Longest wait for the widget once the page has loaded. */
const WIDGET_TIMEOUT_MS = 12_000;
/** Quiet time that ends the wait once the live connection is open. */
const CONNECTED_QUIET_MS = 1_000;
/** Quiet time that ends the wait without a connection. Longer than the widget's first retry, which takes up to 3 s. */
const QUIET_MS = 4_000;
/** Age at which a request without an answer is reported. Longer than Tawk ever takes to answer. */
const NO_ANSWER_MS = 5_000;

/**
 * Decides whether a reloaded page has shown enough widget activity to diagnose it.
 *
 * @param events - Events of the environment under test, oldest first.
 * @param loadedAt - Time the page finished loading, in epoch milliseconds.
 * @param now - Current time in epoch milliseconds.
 * @param isWaiting - Whether a request to Tawk is still open.
 * @returns True once the widget went quiet or ran out of time.
 */
export function isSettled(events: TimelineEvent[], loadedAt: number, now: number, isWaiting: boolean): boolean {
	if (now - loadedAt >= WIDGET_TIMEOUT_MS) return true;

	const quietFor = now - Math.max(loadedAt, events.at(-1)?.time ?? 0);
	const isConnected = events.findLast(isSocketEvent)?.kind === 'socket-open';

	return !isWaiting && quietFor >= (isConnected ? CONNECTED_QUIET_MS : QUIET_MS);
}

/**
 * Reloads a tab and resolves once it reports a finished load, or the load times out.
 *
 * @param tabId - Chrome tab to reload.
 * @returns Promise that resolves after the load.
 */
async function reloadTab(tabId: number): Promise<void> {
	let onUpdated: (updatedId: number, changeInfo: { status?: string }) => void = () => undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;

	const loaded = new Promise<void>((resolve) => {
		onUpdated = (updatedId, changeInfo) => {
			if (updatedId === tabId && changeInfo.status === 'complete') resolve();
		};
		timer = setTimeout(resolve, LOAD_TIMEOUT_MS);
		chrome.tabs.onUpdated.addListener(onUpdated);
	});

	try {
		await chrome.tabs.reload(tabId);
		await loaded;
	} finally {
		clearTimeout(timer);
		chrome.tabs.onUpdated.removeListener(onUpdated);
	}
}

/**
 * Reloads a tab and waits until the widget has made its requests and opened its socket.
 *
 * @param tabId - Chrome tab to reload.
 * @param environment - Environment whose activity counts.
 * @returns Promise that resolves when the page can be diagnosed.
 */
export async function reloadAndCapture(tabId: number, environment: TawkEnvironment): Promise<void> {
	await reloadTab(tabId);

	const loadedAt = Date.now();
	const readEvents = async () => eventsForEnvironment(await readTimeline(tabId), environment);

	while (!isSettled(await readEvents(), loadedAt, Date.now(), openRequestsOf(tabId, environment).length > 0)) {
		await new Promise((resolve) => setTimeout(resolve, POLL_MS));
	}

	for (const { kind, url, startedAt } of openRequestsOf(tabId, environment)) {
		if (Date.now() - startedAt < NO_ANSWER_MS) continue;

		await recordEvent(createEvent(tabId, { source: 'network', kind, url, detail: NO_ANSWER }));
	}
}
