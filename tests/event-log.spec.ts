import {
	appendCapped,
	createEvent,
	eventOutcome,
	eventsForEnvironment,
	failedRequests,
	isFailedRequest,
	isProblemEvent,
	NO_ANSWER,
} from '@/src/event-log';
import { makeEvent } from '@/tests/diagnosis/fixtures';

describe('createEvent', () => {
	it('Should never store session or visitor ids', () => {
		const event = createEvent(1, {
			source: 'network',
			kind: 'socket-open',
			url: 'wss://vsa1.tawk.to/s/?k=session-key&cver=0&tkn=session-token',
			detail: 'failed for ?uid=visitor-id',
		});

		expect(event.url).toBe('wss://vsa1.tawk.to/s/?k=[redacted]&cver=0&tkn=[redacted]');
		expect(event.detail).toBe('failed for ?uid=[redacted]');
	});
});

describe('appendCapped', () => {
	it('Should append the event to the end of the list', () => {
		const result = appendCapped([makeEvent({ id: 'a' })], makeEvent({ id: 'b' }));

		expect(result.map((event) => event.id)).toEqual(['a', 'b']);
	});

	it('Should drop the oldest events when the cap is exceeded', () => {
		const result = appendCapped([makeEvent({ id: 'a' }), makeEvent({ id: 'b' })], makeEvent({ id: 'c' }), 2);

		expect(result.map((event) => event.id)).toEqual(['b', 'c']);
	});

	it('Should not mutate the input list', () => {
		const existing = [makeEvent({ id: 'a' })];

		appendCapped(existing, makeEvent({ id: 'b' }));

		expect(existing).toHaveLength(1);
	});
});

describe('eventsForEnvironment', () => {
	it('Should keep one environment, and events that name no Tawk host', () => {
		const events = [
			makeEvent({ id: 'production', url: 'https://va.tawk.to/v1/widget-settings' }),
			makeEvent({ id: 'staging', url: 'https://va.talk.lv/v1/widget-settings' }),
			makeEvent({ id: 'console', source: 'console', kind: 'error' }),
		];

		expect(eventsForEnvironment(events, 'staging').map((event) => event.id)).toEqual(['staging', 'console']);
	});
});

describe('isFailedRequest', () => {
	it('Should count HTTP errors and network errors', () => {
		expect(isFailedRequest(makeEvent({ status: 404 }))).toBe(true);
		expect(isFailedRequest(makeEvent({ detail: 'net::ERR_NAME_NOT_RESOLVED' }))).toBe(true);
		expect(isFailedRequest(makeEvent({ status: 304 }))).toBe(false);
	});

	it('Should count a request that never got an answer', () => {
		expect(isFailedRequest(makeEvent({ detail: NO_ANSWER }))).toBe(true);
	});

	it('Should ignore requests the page cancelled itself', () => {
		expect(isFailedRequest(makeEvent({ detail: 'net::ERR_ABORTED' }))).toBe(false);
	});
});

describe('failedRequests', () => {
	it('Should drop a failure once the same file loads', () => {
		const vendor = makeEvent({ url: 'https://embed.tawk.to/twk-vendor.js', status: 503 });
		const common = makeEvent({ url: 'https://embed.tawk.to/twk-common.js', detail: NO_ANSWER });
		const retried = makeEvent({ url: vendor.url, status: 200 });

		expect(failedRequests([vendor, common])).toEqual([vendor, common]);
		expect(failedRequests([vendor, common, retried])).toEqual([common]);
	});
});

describe('isProblemEvent', () => {
	it('Should tell a failed socket from one that closed', () => {
		expect(isProblemEvent(makeEvent({ kind: 'websocket', detail: 'net::ERR_FAILED' }))).toBe(true);
		expect(isProblemEvent(makeEvent({ kind: 'socket-close', detail: 'code 1000' }))).toBe(false);
	});
});

describe('eventOutcome', () => {
	it('Should show the status, the agents, or the error', () => {
		expect(eventOutcome(makeEvent({ status: 403 }))).toBe('403');
		expect(eventOutcome(makeEvent({ kind: 'session-start', flags: { agentStatus: 'away' } }))).toBe('agents away');
		expect(eventOutcome(makeEvent({ detail: 'net::ERR_BLOCKED_BY_CLIENT' }))).toBe('ERR_BLOCKED_BY_CLIENT');
	});
});
