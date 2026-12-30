import { useEffect, useRef, useState } from 'react';
import { readIdentity } from '@/src/diagnosis/snapshot';
import type { PageIdentity } from '@/src/diagnosis/types';

/**
 * Follows the active tab of the window that holds the side panel.
 *
 * @returns The tab, or null before it is known.
 */
export function useActiveTab(): chrome.tabs.Tab | null {
	const [tab, setTab] = useState<chrome.tabs.Tab | null>(null);

	useEffect(() => {
		const sync = () => {
			void chrome.tabs.query({ active: true, currentWindow: true }).then(([active]) => setTab(active ?? null));
		};
		const onUpdated = (_tabId: number, _changes: unknown, updated: chrome.tabs.Tab) => {
			if (updated.active) sync();
		};

		sync();
		chrome.tabs.onActivated.addListener(sync);
		chrome.tabs.onUpdated.addListener(onUpdated);

		return () => {
			chrome.tabs.onActivated.removeListener(sync);
			chrome.tabs.onUpdated.removeListener(onUpdated);
		};
	}, []);

	return tab;
}

/**
 * Reads a value that the background worker keeps in session storage, and follows its changes.
 *
 * @param key - Storage key.
 * @returns The value, or undefined when there is none.
 */
export function useSessionValue<T>(key: string): T | undefined {
	const [stored, setStored] = useState<{ key: string; value: T | undefined }>();

	useEffect(() => {
		let isCurrent = true;

		const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
			if (area === 'session' && key in changes) setStored({ key, value: changes[key].newValue as T | undefined });
		};

		chrome.storage.onChanged.addListener(onChanged);
		void chrome.storage.session.get(key).then((values) => {
			if (isCurrent) setStored({ key, value: values[key] as T | undefined });
		});

		return () => {
			isCurrent = false;
			chrome.storage.onChanged.removeListener(onChanged);
		};
	}, [key]);

	return stored?.key === key ? stored.value : undefined;
}

/**
 * Reads which widget a page carries, again after every load. The last answer stays while the same site reloads.
 *
 * @param tab - Tab to read.
 * @param siteKey - Key that changes with the tab and the site it shows.
 * @param isTawkActive - Whether the page called Tawk. Tag managers add the widget late, so the page is read again then.
 * @returns The identity, or null when it is not known or Chrome does not allow access.
 */
export function usePageIdentity(
	tab: chrome.tabs.Tab | null,
	siteKey: string,
	isTawkActive: boolean,
): PageIdentity | null {
	const [known, setKnown] = useState<{ siteKey: string; identity: PageIdentity | null }>();
	const { id, url, status } = tab ?? {};

	useEffect(() => {
		if (id === undefined || status !== 'complete') return;

		let isCurrent = true;
		const save = (identity: PageIdentity | null) => {
			if (isCurrent) setKnown({ siteKey, identity });
		};

		readIdentity(id).then(save, () => save(null));

		return () => {
			isCurrent = false;
		};
	}, [id, url, status, siteKey, isTawkActive]);

	return known?.siteKey === siteKey ? known.identity : null;
}

/** Result of the last copy, shown for a moment. */
export type CopyState = 'idle' | 'copied' | 'failed';

/**
 * Copies text to the clipboard and tells how it went.
 *
 * @returns The state, and a function that copies text with an optional HTML version for rich editors.
 */
export function useCopy(): [CopyState, (text: string, html?: string) => void] {
	const [state, setState] = useState<CopyState>('idle');
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

	useEffect(() => () => clearTimeout(timer.current), []);

	const show = (result: CopyState) => {
		clearTimeout(timer.current);
		setState(result);
		timer.current = setTimeout(() => setState('idle'), 2000);
	};

	const copy = (text: string, html?: string) => {
		const item: Record<string, string> = { 'text/plain': text };

		if (html !== undefined) item['text/html'] = html;

		navigator.clipboard.write([new ClipboardItem(item)]).then(
			() => show('copied'),
			() => show('failed'),
		);
	};

	return [state, copy];
}
