import { appendCapped } from '@/src/event-log';
import type { TimelineEvent } from '@/src/types';

const makeEvent = (id: string): TimelineEvent => ({
	id,
	time: 0,
	tabId: 1,
	source: 'network',
	kind: 'request',
});

describe('appendCapped', () => {
	it('Should append the event to the end of the list', () => {
		const result = appendCapped([makeEvent('a')], makeEvent('b'));

		expect(result.map((event) => event.id)).toEqual(['a', 'b']);
	});

	it('Should drop the oldest events when the cap is exceeded', () => {
		const result = appendCapped([makeEvent('a'), makeEvent('b')], makeEvent('c'), 2);

		expect(result.map((event) => event.id)).toEqual(['b', 'c']);
	});

	it('Should not mutate the input list', () => {
		const existing = [makeEvent('a')];

		appendCapped(existing, makeEvent('b'));

		expect(existing).toHaveLength(1);
	});
});
