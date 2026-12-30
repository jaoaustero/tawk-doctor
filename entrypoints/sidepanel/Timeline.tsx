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
 * Renders the captured Tawk events for the active tab.
 *
 * @param props.events - Events, oldest first.
 * @returns The timeline list.
 */
export default function Timeline({ events }: { events: TimelineEvent[] }) {
	if (events.length === 0) {
		return <p className='text-slate-500'>No Tawk events captured for this tab yet.</p>;
	}

	return (
		<ol className='flex flex-col gap-2'>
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
	);
}
