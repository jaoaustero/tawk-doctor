import { buildLoadPath, type LoadPathInput, type StageId } from '@/src/diagnosis/load-path';
import { HIDDEN_BY_WIDGET, makeEvent, makeSettings, makeSnapshot, makeSurface } from '@/tests/diagnosis/fixtures';

const EMBED = makeEvent({ url: 'https://embed.tawk.to/property-1/widget-1', status: 200 });
const MAIN = makeEvent({ url: 'https://embed.tawk.to/_s/v4/app/1/js/twk-main.js', status: 200 });
const SESSION_URL = 'https://va.tawk.to/v1/session/start';
const STARTED = makeEvent({ kind: 'session-start', url: SESSION_URL, flags: { agentStatus: 'online' } });

const SETTINGS_URL = 'https://va.tawk.to/v1/widget-settings';
const SETTINGS = makeEvent({ kind: 'settings-loaded', url: SETTINGS_URL });

const checkOf = (stage: StageId, input: LoadPathInput) => buildLoadPath(input).find((check) => check.stage === stage);

describe('buildLoadPath', () => {
	it('Should pass every step of a working widget', () => {
		const path = buildLoadPath({
			events: [EMBED, MAIN, SETTINGS, STARTED, makeEvent({ kind: 'socket-open' })],
			snapshot: makeSnapshot({ connected: true, agentStatus: 'online', surfaces: [makeSurface()] }),
			settings: makeSettings(),
		});

		expect(path.map((check) => check.status)).toEqual(Array(6).fill('pass'));
	});

	it('Should not judge a page of the other environment', () => {
		const snapshot = makeSnapshot({ environment: 'staging', connected: true, surfaces: [makeSurface()] });
		const path = buildLoadPath({ environment: 'production', events: [], snapshot });

		expect(path[0]).toMatchObject({ status: 'fail', detail: 'This page uses staging' });
		expect(path.slice(1).every((check) => check.status === 'unknown')).toBe(true);
	});

	it('Should show the steps that CSP blocks', () => {
		const blocked = (url: string) =>
			makeEvent({ source: 'error', kind: 'csp-violation', url, detail: 'connect-src' });
		const events = [blocked(SETTINGS_URL), blocked('wss://vsa1.tawk.to/s/')];

		expect(checkOf('settings', { events })).toMatchObject({ status: 'fail', detail: 'Blocked by CSP' });
		expect(checkOf('connection', { events })).toMatchObject({ status: 'fail', detail: 'Blocked by CSP' });
	});

	it('Should ignore requests the page cancelled', () => {
		const events = [makeEvent({ url: SETTINGS_URL, detail: 'net::ERR_ABORTED' })];

		expect(checkOf('settings', { events })?.status).toBe('unknown');
	});

	it('Should show a failed session even when the page starts the widget itself', () => {
		const snapshot = makeSnapshot({ autoStart: false });

		expect(checkOf('session', { events: [], snapshot })?.detail).toContain('Waiting');
		expect(checkOf('session', { events: [makeEvent({ url: SESSION_URL, status: 500 })], snapshot })?.status).toBe(
			'fail',
		);
	});

	it('Should show progress from events alone while the page loads', () => {
		const path = buildLoadPath({ events: [EMBED, MAIN] });

		expect(path.map((check) => check.status)).toEqual(['pass', 'pass', ...Array<string>(4).fill('unknown')]);
		expect(path[2].detail).toBe('Waiting');
	});

	it('Should fail the script when one of several files fails, until a retry loads it', () => {
		const url = 'https://embed.tawk.to/_s/v4/app/1/js/twk-vendor.js';
		const failed = makeEvent({ url, status: 503 });
		const snapshot = makeSnapshot();

		expect(checkOf('script', { events: [EMBED, MAIN, failed], snapshot })).toMatchObject({
			status: 'fail',
			detail: 'HTTP 503',
		});
		expect(
			checkOf('script', { events: [EMBED, MAIN, failed, { ...failed, status: 200 }], snapshot }),
		).toMatchObject({
			status: 'pass',
		});
	});

	it('Should mark the steps after a failure as not reached', () => {
		const path = buildLoadPath({ events: [], snapshot: makeSnapshot({ embed: null, loaderPresent: false }) });

		expect(path[0]).toMatchObject({ status: 'fail', detail: 'Not on this page' });
		expect(path[1]).toMatchObject({ status: 'unknown', detail: 'Not reached' });
	});

	it('Should fail the session with the answer from Tawk', () => {
		const events = [
			makeEvent({ url: SESSION_URL, status: 403 }),
			makeEvent({ url: SESSION_URL, kind: 'request-refused', detail: 'ForbiddenError' }),
		];

		expect(checkOf('session', { events, snapshot: makeSnapshot() })).toMatchObject({
			status: 'fail',
			detail: 'ForbiddenError',
		});
	});

	it('Should trust the answer over an HTTP 200, in whichever order they arrive', () => {
		const answer = makeEvent({ url: SESSION_URL, kind: 'request-refused', detail: 'ForbiddenError' });
		const request = makeEvent({ url: SESSION_URL, kind: 'xmlhttprequest', status: 200 });

		for (const events of [
			[answer, request],
			[request, answer],
		]) {
			expect(checkOf('session', { events })).toMatchObject({ status: 'fail', detail: 'ForbiddenError' });
		}
	});

	it('Should fail a connection that never opened, dropped, or was ended by Tawk', () => {
		const failed = [makeEvent({ kind: 'websocket', detail: 'net::ERR_CONNECTION_RESET' })];
		const ended = [makeEvent({ kind: 'socket-open' }), makeEvent({ kind: 'visitor-banned' })];
		const dropped = [makeEvent({ kind: 'socket-open' }), makeEvent({ kind: 'socket-close', detail: 'code 1006' })];

		expect(checkOf('connection', { events: failed })?.detail).toBe('Failed 1 time');
		expect(checkOf('connection', { events: ended })).toMatchObject({ status: 'fail', detail: 'Ended by Tawk' });
		expect(checkOf('connection', { events: dropped })).toMatchObject({
			status: 'fail',
			detail: 'Closed, code 1006',
		});
	});

	it('Should say who hides the launcher', () => {
		const byPage = makeSurface({ hiddenBy: { element: 'div', reason: 'opacity', setByWidget: false } });
		const detailFor = (surfaces: ReturnType<typeof makeSurface>[]) =>
			checkOf('launcher', { events: [], snapshot: makeSnapshot({ surfaces }) })?.detail;

		expect(detailFor([HIDDEN_BY_WIDGET])).toBe('Hidden by the widget');
		expect(detailFor([byPage])).toBe('Hidden by the page');
		expect(detailFor([])).toBe('Not on the page');
		expect(detailFor([HIDDEN_BY_WIDGET, makeSurface({ id: 'max-widget' })])).toBe('Chat is open');
	});
});
