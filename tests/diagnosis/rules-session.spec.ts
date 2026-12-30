import { consentRequired } from '@/src/diagnosis/rules/consent-required';
import { cspViolation } from '@/src/diagnosis/rules/csp-violation';
import { hiddenOffline } from '@/src/diagnosis/rules/hidden-offline';
import { outsideSchedule } from '@/src/diagnosis/rules/outside-schedule';
import { prototypeConflict } from '@/src/diagnosis/rules/prototype-conflict';
import { scriptHttpError } from '@/src/diagnosis/rules/script-http-error';
import { sessionStartFailed } from '@/src/diagnosis/rules/session-start-failed';
import { socketFailed } from '@/src/diagnosis/rules/socket-failed';
import { tawkConsoleError } from '@/src/diagnosis/rules/tawk-console-error';
import { widgetRemoved } from '@/src/diagnosis/rules/widget-removed';
import { clockAt, isOutsideSchedule } from '@/src/diagnosis/schedule';
import { NO_ANSWER } from '@/src/event-log';
import { latestSessionFlags, pickSessionFlags } from '@/src/session-flags';
import {
	HIDDEN_BY_WIDGET,
	makeContext,
	makeEvent,
	makeSettings,
	makeSnapshot,
	makeSurface,
} from '@/tests/diagnosis/fixtures';

const SESSION_URL = 'https://va.tawk.to/v1/session/start';

describe('pickSessionFlags', () => {
	it('Should keep only the agent status, consent flag and timezone', () => {
		const flags = pickSessionFlags({
			data: { ast: 'offline', rcf: true, wstz: { tzo: 3600000, utc: 1 }, uid: 'secret', k: 'secret' },
		});

		expect(flags).toEqual({
			agentStatus: 'offline',
			consentRequired: true,
			timezone: { tzo: 3600000, utc: 1 },
		});
	});

	it('Should return null when the body has no data', () => {
		expect(pickSessionFlags({ error: 'x' })).toBeNull();
	});

	it('Should return the latest captured flags', () => {
		const events = [
			makeEvent({ kind: 'session-start', flags: { agentStatus: 'online' } }),
			makeEvent({ kind: 'session-start', flags: { agentStatus: 'offline' } }),
		];

		expect(latestSessionFlags(events)?.agentStatus).toBe('offline');
	});
});

describe('isOutsideSchedule', () => {
	it('Should treat an enabled schedule with no slots as outside', () => {
		expect(isOutsideSchedule([], new Date())).toBe(true);
	});

	it('Should use the account timezone to pick the day and minute', () => {
		const now = new Date('2026-01-05T12:00:00Z');
		const utcPlus8 = { tzo: 8 * 3600000 };

		expect(clockAt(now, utcPlus8)).toEqual({ day: 1, minutes: 20 * 60 });
	});

	it('Should report inside when the current minute is within a slot', () => {
		const now = new Date('2026-01-05T12:00:00Z');
		const slots = [{ day: 1, start: 9 * 60, end: 21 * 60 }];

		expect(isOutsideSchedule(slots, now, { tzo: 0 })).toBe(false);
	});
});

describe('hiddenOffline', () => {
	const settings = makeSettings({ visibility: { all: { showWhenOffline: false }, desktop: {}, mobile: {} } });
	const offlineSession = makeEvent({ kind: 'session-start', flags: { agentStatus: 'offline' } });

	it('Should report a widget that hides because the page is offline', () => {
		const snapshot = makeSnapshot({ agentStatus: 'offline', surfaces: [HIDDEN_BY_WIDGET] });

		expect(hiddenOffline(makeContext({ snapshot, settings }))[0].severity).toBe('error');
	});

	it('Should not explain a widget that is not on the page', () => {
		expect(hiddenOffline(makeContext({ events: [offlineSession], settings }))).toEqual([]);
	});

	it('Should prefer the status of the widget, which follows the schedule', () => {
		const snapshot = makeSnapshot({ agentStatus: 'online', surfaces: [HIDDEN_BY_WIDGET] });

		expect(hiddenOffline(makeContext({ snapshot, events: [offlineSession], settings }))).toEqual([]);
	});

	it('Should return nothing when the settings show the widget while offline', () => {
		const snapshot = makeSnapshot({ agentStatus: 'offline', surfaces: [HIDDEN_BY_WIDGET] });

		expect(hiddenOffline(makeContext({ snapshot, settings: makeSettings() }))).toEqual([]);
	});
});

describe('outsideSchedule', () => {
	it('Should warn when the schedule is enabled with no hours', () => {
		const settings = makeSettings({ scheduler: { enabled: true, slots: [] } });

		expect(outsideSchedule(makeContext({ settings }))[0].title).toContain('no hours');
	});

	it('Should return nothing when the schedule is disabled', () => {
		expect(outsideSchedule(makeContext({ settings: makeSettings() }))).toEqual([]);
	});
});

describe('consentRequired', () => {
	it('Should report info when the session requires consent', () => {
		const events = [makeEvent({ kind: 'session-start', flags: { consentRequired: true } })];

		expect(consentRequired(makeContext({ events }))[0].severity).toBe('info');
	});

	it('Should return nothing when consent is not required', () => {
		expect(consentRequired(makeContext())).toEqual([]);
	});
});

describe('cspViolation', () => {
	it('Should name the directive that blocks Tawk', () => {
		const event = makeEvent({
			source: 'error',
			kind: 'csp-violation',
			url: 'https://embed.tawk.to/x',
			detail: 'script-src-elem',
		});

		expect(cspViolation(makeContext({ events: [event] }))[0].evidence).toEqual([
			'script-src-elem: https://embed.tawk.to/x',
		]);
	});
});

describe('scriptHttpError', () => {
	it('Should report a Tawk file with an error status', () => {
		const events = [makeEvent({ status: 503, url: 'https://embed.tawk.to/_s/v4/app/1/js/twk-main.js' })];

		expect(scriptHttpError(makeContext({ events }))[0]).toMatchObject({ id: 'script-http-error' });
	});

	it('Should say that a missing embed URL points to no widget', () => {
		const events = [makeEvent({ status: 404, url: 'https://embed.tawk.to/property-1/widget-1' })];

		expect(scriptHttpError(makeContext({ events }))[0].id).toBe('widget-not-found');
	});

	it('Should ignore a file that loaded in the end', () => {
		const url = 'https://embed.tawk.to/_s/v4/app/1/js/twk-chunk.js';
		const events = [makeEvent({ url, detail: NO_ANSWER }), makeEvent({ url, status: 200 })];

		expect(scriptHttpError(makeContext({ events }))).toEqual([]);
	});

	it('Should leave the settings and session endpoints to their own rules', () => {
		const events = [makeEvent({ status: 500, url: 'https://va.tawk.to/v1/widget-settings?x=1' })];

		expect(scriptHttpError(makeContext({ events }))).toEqual([]);
	});
});

describe('sessionStartFailed', () => {
	it('Should report a refusal, such as a property ban, with the answer from Tawk', () => {
		const events = [
			makeEvent({ url: SESSION_URL, status: 403 }),
			makeEvent({ url: SESSION_URL, kind: 'request-refused', detail: 'ForbiddenError: Property is banned' }),
		];
		const findings = sessionStartFailed(makeContext({ events }));

		expect(findings[0].id).toBe('property-rejected');
		expect(findings[0].evidence).toEqual(['session/start: ForbiddenError: Property is banned']);
	});

	it('Should tell a server error from a network failure', () => {
		const server = [makeEvent({ url: SESSION_URL, status: 500 })];
		const network = [makeEvent({ url: SESSION_URL, detail: 'net::ERR_TIMED_OUT' })];

		expect(sessionStartFailed(makeContext({ events: server }))[0].title).toContain('server error');
		expect(sessionStartFailed(makeContext({ events: network }))[0].title).toContain('could not start');
	});

	it('Should return nothing when a retry worked', () => {
		const events = [
			makeEvent({ url: SESSION_URL, status: 500 }),
			makeEvent({ url: SESSION_URL, kind: 'session-start', flags: { agentStatus: 'online' } }),
		];

		expect(sessionStartFailed(makeContext({ events }))).toEqual([]);
	});
});

describe('socketFailed', () => {
	const failed = makeEvent({
		kind: 'websocket',
		url: 'wss://vsa1.tawk.to/s/?k=[redacted]',
		detail: 'net::ERR_CONNECTION_RESET',
	});

	it('Should report a connection that never opened, with the reason and the server', () => {
		const findings = socketFailed(makeContext({ events: [failed, failed] }));

		expect(findings[0].evidence.slice(0, 2)).toEqual([
			'Failed attempts: 2',
			'net::ERR_CONNECTION_RESET: wss://vsa1.tawk.to/s/',
		]);
	});

	it('Should report a firewall that never answers', () => {
		const events = [{ ...failed, detail: NO_ANSWER }];

		expect(socketFailed(makeContext({ events }))[0].evidence).toContain('No answer: wss://vsa1.tawk.to/s/');
	});

	it('Should report a connection that opens and then drops', () => {
		const closed = makeEvent({ kind: 'socket-close', url: failed.url, detail: 'code 1006' });
		const events = [makeEvent({ kind: 'socket-open' }), closed];
		const snapshot = makeSnapshot({ surfaces: [makeSurface()] });

		expect(socketFailed(makeContext({ snapshot, events }))[0]).toMatchObject({
			title: 'The live connection to Tawk drops',
			evidence: ['Closed or failed: 1', 'Closed, code 1006: wss://vsa1.tawk.to/s/'],
		});
		// The network can cut the connection before the launcher renders.
		expect(socketFailed(makeContext({ events }))).toHaveLength(1);
		expect(widgetRemoved(makeContext({ events }))).toEqual([]);
	});

	it('Should leave a connection that Tawk or the page ended to other rules', () => {
		const opened = makeEvent({ kind: 'socket-open' });
		const banned = makeEvent({ kind: 'visitor-banned' });
		const closed = makeEvent({ kind: 'socket-close', detail: 'code 1005' });
		const cancelled = { ...failed, detail: 'net::ERR_ABORTED' };
		const snapshot = makeSnapshot({ surfaces: [makeSurface()] });

		expect(socketFailed(makeContext({ snapshot, events: [opened, banned, closed] }))).toEqual([]);
		expect(widgetRemoved(makeContext({ snapshot, events: [opened, banned, closed] }))[0].id).toBe('visitor-banned');
		expect(socketFailed(makeContext({ events: [opened, closed] }))).toEqual([]);
		expect(socketFailed(makeContext({ events: [cancelled] }))).toEqual([]);
	});

	it('Should return nothing when a later attempt opened, or the browser blocked the socket', () => {
		const blocked = { ...failed, detail: 'net::ERR_BLOCKED_BY_CLIENT' };

		expect(socketFailed(makeContext({ events: [failed, makeEvent({ kind: 'socket-open' })] }))).toEqual([]);
		expect(socketFailed(makeContext({ events: [blocked] }))).toEqual([]);
	});
});

describe('widgetRemoved', () => {
	const opened = makeEvent({ kind: 'socket-open' });

	it('Should tell a banned visitor from a disabled property', () => {
		const banned = [opened, makeEvent({ kind: 'visitor-banned' })];
		const disabled = [opened, makeEvent({ kind: 'property-disabled' })];

		expect(widgetRemoved(makeContext({ events: banned }))[0].id).toBe('visitor-banned');
		expect(widgetRemoved(makeContext({ events: disabled }))[0].id).toBe('property-disabled');
	});

	it('Should still report a removal when its reason was not captured', () => {
		expect(widgetRemoved(makeContext({ events: [opened] }))[0].id).toBe('widget-removed');
	});

	it('Should return nothing while the widget is on the page', () => {
		const snapshot = makeSnapshot({ surfaces: [makeSurface()] });

		expect(widgetRemoved(makeContext({ snapshot, events: [opened] }))).toEqual([]);
	});
});

describe('prototypeConflict', () => {
	it('Should warn for Prototype.js below 1.7 that patched Array.toJSON', () => {
		const snapshot = makeSnapshot({ prototypeVersion: '1.6.0.3', arrayToJsonPatched: true });

		expect(prototypeConflict(makeContext({ snapshot }))).toHaveLength(1);
	});

	it('Should return nothing for Prototype.js 1.7 or later', () => {
		const snapshot = makeSnapshot({ prototypeVersion: '1.7.3', arrayToJsonPatched: true });

		expect(prototypeConflict(makeContext({ snapshot }))).toEqual([]);
	});
});

describe('tawkConsoleError', () => {
	const error = makeEvent({ source: 'console', kind: 'error', detail: 'boom' });

	it('Should report console errors as errors and list their messages', () => {
		const findings = tawkConsoleError(makeContext({ events: [error] }));

		expect(findings[0].severity).toBe('error');
		expect(findings[0].evidence).toEqual(['error: boom']);
	});

	it('Should only warn for warnings, and for errors that leave the widget visible', () => {
		const warning = makeEvent({ source: 'console', kind: 'warn', detail: 'careful' });
		const snapshot = makeSnapshot({ surfaces: [makeSurface()] });

		expect(tawkConsoleError(makeContext({ events: [warning] }))[0].severity).toBe('warn');
		expect(tawkConsoleError(makeContext({ events: [error], snapshot }))[0].severity).toBe('warn');
	});
});
