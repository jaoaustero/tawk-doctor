import { isSettled } from '@/src/diagnosis/capture';
import { makeEvent } from '@/tests/diagnosis/fixtures';

const LOADED_AT = 10_000;

describe('isSettled', () => {
	it('Should finish soon after the live connection opens', () => {
		const events = [makeEvent({ kind: 'socket-open', time: LOADED_AT + 500 })];

		expect(isSettled(events, LOADED_AT, LOADED_AT + 1_000, false)).toBe(false);
		expect(isSettled(events, LOADED_AT, LOADED_AT + 1_500, false)).toBe(true);
	});

	it('Should wait for a retry after the connection drops', () => {
		const events = [
			makeEvent({ kind: 'socket-open', time: LOADED_AT }),
			makeEvent({ kind: 'socket-close', time: LOADED_AT }),
		];

		expect(isSettled(events, LOADED_AT, LOADED_AT + 3_000, false)).toBe(false);
	});

	it('Should wait through the first retry when nothing connected', () => {
		const events = [makeEvent({ status: 500, time: LOADED_AT })];

		expect(isSettled(events, LOADED_AT, LOADED_AT + 3_000, false)).toBe(false);
		expect(isSettled(events, LOADED_AT, LOADED_AT + 4_000, false)).toBe(true);
	});

	it('Should wait for a slow answer, connected or not, but not forever', () => {
		for (const kind of ['script', 'socket-open']) {
			const events = [makeEvent({ kind, time: LOADED_AT })];

			expect(isSettled(events, LOADED_AT, LOADED_AT + 11_000, true)).toBe(false);
			expect(isSettled(events, LOADED_AT, LOADED_AT + 12_000, true)).toBe(true);
		}
	});
});
