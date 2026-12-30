import { readTimeline, recordEvent, saveReport } from '@/src/event-store';
import { abandonRequests, isSocketStarted, openRequestsOf, watchNetwork } from '@/src/network-log';
import { makeEvent, makeReport } from '@/tests/diagnosis/fixtures';

const SETTINGS_URL = 'https://va.tawk.to/v1/widget-settings';

type Listener = (details: object) => void;

let stored: Record<string, unknown>;
let accepted: boolean;
let network: Record<'start' | 'complete' | 'fail', Listener>;

/** Waits until the writes that a listener started are done. */
const settle = () => recordEvent(makeEvent({ tabId: 99 }));

beforeEach(() => {
	stored = {};
	accepted = true;
	network = {} as typeof network;

	const listenTo = (name: keyof typeof network) => ({ addListener: (fn: Listener) => (network[name] = fn) });

	vi.stubGlobal('chrome', {
		storage: {
			local: { get: (key: string) => Promise.resolve({ [key]: accepted }) },
			session: {
				get: (key: string) => Promise.resolve({ [key]: stored[key] }),
				set: (values: object) => Promise.resolve(Object.assign(stored, values)),
			},
		},
		webRequest: {
			onBeforeRequest: listenTo('start'),
			onCompleted: listenTo('complete'),
			onErrorOccurred: listenTo('fail'),
		},
	});
	watchNetwork();
});

afterEach(() => {
	abandonRequests(1);
	vi.unstubAllGlobals();
});

describe('watchNetwork', () => {
	const request = { requestId: 'a', tabId: 1, type: 'xmlhttprequest', url: SETTINGS_URL };

	it('Should list a request of one environment until it is answered', async () => {
		network.start(request);
		network.start({ ...request, requestId: 'b', tabId: -1 });

		expect(openRequestsOf(1, 'production')).toHaveLength(1);
		expect(openRequestsOf(1, 'staging')).toEqual([]);

		network.complete({ ...request, statusCode: 200 });
		await settle();

		expect(openRequestsOf(1, 'production')).toEqual([]);
		expect(await readTimeline(1)).toMatchObject([{ kind: 'xmlhttprequest', status: 200 }]);
	});

	it('Should drop what happens to requests of the page before', async () => {
		network.start(request);
		abandonRequests(1);

		expect(openRequestsOf(1, 'production')).toEqual([]);

		network.fail({ ...request, error: 'net::ERR_FAILED' });
		await settle();

		expect(await readTimeline(1)).toEqual([]);
	});

	it('Should know which sockets the page tried to open, until it goes away', () => {
		const url = 'wss://vsa1.tawk.to/s/?k=1';

		network.start({ ...request, type: 'websocket', url });

		expect(isSocketStarted(1, url)).toBe(true);
		expect(isSocketStarted(1, 'wss://vsa1.tawk.to/s/?k=2')).toBe(false);

		abandonRequests(1);
		expect(isSocketStarted(1, url)).toBe(false);
	});

	it('Should leave opened sockets to the page hook', async () => {
		network.complete({ ...request, type: 'websocket', statusCode: 101 });
		await settle();

		expect(await readTimeline(1)).toEqual([]);
	});
});

describe('recordEvent', () => {
	it('Should record nothing until the user agreed', async () => {
		accepted = false;
		await recordEvent(makeEvent({ tabId: 1 }));
		expect(await readTimeline(1)).toEqual([]);

		accepted = true;
		await recordEvent(makeEvent({ tabId: 1 }));
		expect(await readTimeline(1)).toHaveLength(1);
	});
});

describe('saveReport', () => {
	it('Should store a report only while it belongs to what the tab shows', async () => {
		await saveReport(1, makeReport(), () => Promise.resolve(false));
		expect(stored['report:1']).toBeUndefined();

		await saveReport(1, makeReport(), () => Promise.resolve(true));
		expect(stored['report:1']).toEqual(makeReport());
	});
});
