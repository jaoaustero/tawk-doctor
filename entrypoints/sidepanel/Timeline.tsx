import { useState } from 'react';
import Segmented from '@/entrypoints/sidepanel/Segmented';
import { eventLabel, eventOutcome, isProblemEvent, isSocketEvent } from '@/src/event-log';
import type { TimelineEvent } from '@/src/types';

type Filter = 'all' | 'http' | 'socket' | 'problems';

const FILTERS: Record<Filter, { label: string; matches: (event: TimelineEvent) => boolean }> = {
	all: { label: 'All', matches: () => true },
	http: { label: 'HTTP', matches: (event) => event.source === 'network' && !isSocketEvent(event) },
	socket: { label: 'Socket', matches: isSocketEvent },
	problems: { label: 'Problems', matches: isProblemEvent },
};

/**
 * Lists the captured Tawk calls of a tab, timed from the first one.
 *
 * @param props.events - Events, oldest first.
 * @returns The timeline view.
 */
export default function Timeline({ events }: { events: TimelineEvent[] }) {
	const [filter, setFilter] = useState<Filter>('all');

	if (events.length === 0) {
		return <p className='text-muted'>No Tawk calls yet. Run diagnosis to reload the page and capture them.</p>;
	}

	const shown = events.filter(FILTERS[filter].matches);

	return (
		<div className='flex flex-col gap-4'>
			<Segmented
				legend='Calls to show'
				options={(Object.keys(FILTERS) as Filter[]).map((value) => ({
					value,
					label: `${FILTERS[value].label} ${events.filter(FILTERS[value].matches).length}`,
				}))}
				value={filter}
				onChange={setFilter}
			/>

			{shown.length === 0 && <p className='text-muted'>Nothing here for this page.</p>}

			<ol className='divide-y divide-line'>
				{shown.map((event) => {
					const isProblem = isProblemEvent(event);

					return (
						<li
							key={event.id}
							className='py-2 first:pt-0'>
							<p className='flex items-baseline gap-2'>
								<span className='font-semibold whitespace-nowrap'>{eventLabel(event)}</span>
								<span
									className={`wrap-anywhere ${isProblem ? 'font-semibold text-bad' : 'text-muted'}`}>
									{eventOutcome(event)}
								</span>
								<time
									dateTime={new Date(event.time).toISOString()}
									className='ml-auto font-mono text-xs text-muted tabular-nums'>
									+{((event.time - events[0].time) / 1000).toFixed(2)}s
								</time>
							</p>
							{event.url && (
								<p className='mt-0.5 font-mono text-xs text-muted wrap-anywhere'>{event.url}</p>
							)}
						</li>
					);
				})}
			</ol>
		</div>
	);
}
