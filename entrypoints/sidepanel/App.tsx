import { useEffect, useState } from 'react';
import { timelineKey } from '@/src/event-store';
import type { TimelineEvent } from '@/src/types';

/**
 * Formats a timestamp as a local clock time.
 *
 * @param time - Epoch milliseconds.
 * @returns Time as HH:MM:SS.
 */
function formatTime(time: number): string {
	return new Date(time).toLocaleTimeString([], { hour12: false });
}

/**
 * Side panel showing the captured Tawk timeline for the active tab.
 *
 * @returns The timeline view.
 */
export default function App() {
	const [tabId, setTabId] = useState<number | null>(null);
	const [events, setEvents] = useState<TimelineEvent[]>([]);

	useEffect(() => {
		const syncActiveTab = () => {
			void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => setTabId(tab?.id ?? null));
		};

		syncActiveTab();
		chrome.tabs.onActivated.addListener(syncActiveTab);

		return () => chrome.tabs.onActivated.removeListener(syncActiveTab);
	}, []);

	useEffect(() => {
		if (tabId === null) return;

		const key = timelineKey(tabId);

		void chrome.storage.session.get(key).then((stored) => {
			setEvents((stored[key] as TimelineEvent[] | undefined) ?? []);
		});

		const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
			if (area !== 'session' || !(key in changes)) return;

			setEvents((changes[key].newValue as TimelineEvent[] | undefined) ?? []);
		};

		chrome.storage.onChanged.addListener(onChanged);

		return () => chrome.storage.onChanged.removeListener(onChanged);
	}, [tabId]);

	const reloadAndCapture = () => {
		if (tabId !== null) void chrome.tabs.reload(tabId);
	};

	const clearTimeline = () => {
		if (tabId !== null) void chrome.storage.session.remove(timelineKey(tabId));
	};

	return (
		<main className='flex min-h-screen flex-col gap-3 bg-white p-4 font-sans text-sm text-slate-800'>
			<header className='flex items-center justify-between'>
				<h1 className='text-base font-semibold'>Tawk Doctor</h1>
				<div className='flex gap-2'>
					<button
						type='button'
						onClick={reloadAndCapture}
						disabled={tabId === null}
						className='rounded bg-slate-900 px-3 py-1 text-white hover:bg-slate-700 disabled:opacity-50'>
						Reload &amp; capture
					</button>
					<button
						type='button'
						onClick={clearTimeline}
						disabled={tabId === null}
						className='rounded border border-slate-300 px-3 py-1 hover:bg-slate-100 disabled:opacity-50'>
						Clear
					</button>
				</div>
			</header>

			{events.length === 0 ?
				<p className='text-slate-500'>No Tawk events captured for this tab yet.</p>
			:	<ol className='flex flex-col gap-2'>
					{events.map((event) => (
						<li
							key={event.id}
							className='rounded border border-slate-200 p-2'>
							<div className='flex items-center gap-2 text-xs text-slate-500'>
								<time dateTime={new Date(event.time).toISOString()}>{formatTime(event.time)}</time>
								<span className='rounded bg-slate-100 px-1.5 py-0.5 uppercase'>{event.source}</span>
								<span className='font-medium text-slate-800'>{event.kind}</span>
								{event.status !== undefined && <span>HTTP {event.status}</span>}
							</div>
							{event.url && <p className='mt-1 break-all text-xs'>{event.url}</p>}
							{event.detail && <p className='mt-1 break-words text-xs text-slate-600'>{event.detail}</p>}
						</li>
					))}
				</ol>
			}
		</main>
	);
}
