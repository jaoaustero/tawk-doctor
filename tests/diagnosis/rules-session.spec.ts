import { consentRequired } from '@/src/diagnosis/rules/consent-required';
import { cspViolation } from '@/src/diagnosis/rules/csp-violation';
import { hiddenOffline } from '@/src/diagnosis/rules/hidden-offline';
import { outsideSchedule } from '@/src/diagnosis/rules/outside-schedule';
import { prototypeConflict } from '@/src/diagnosis/rules/prototype-conflict';
import { scriptHttpError } from '@/src/diagnosis/rules/script-http-error';
import { sessionStartFailed } from '@/src/diagnosis/rules/session-start-failed';
import { tawkConsoleError } from '@/src/diagnosis/rules/tawk-console-error';
import { isOutsideSchedule, clockAt } from '@/src/diagnosis/schedule';
import { latestSessionFlags, pickSessionFlags } from '@/src/session-flags';
import { makeContext, makeEvent, makeSettings, makeSnapshot } from '@/tests/diagnosis/fixtures';

const okSettings = (extra: Parameters<typeof makeSettings>[0] = {}) => ({
	status: 'ok' as const,
	settings: makeSettings(extra),
});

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
	it('Should report an error when offline and showWhenOffline is off', () => {
		const ctx = makeContext({
			snapshot: makeSnapshot({ agentStatus: 'offline' }),
			settings: okSettings(),
		});

		expect(hiddenOffline(ctx)[0].severity).toBe('error');
	});

	it('Should return nothing when showWhenOffline is on', () => {
		const ctx = makeContext({
			snapshot: makeSnapshot({ agentStatus: 'offline' }),
			settings: okSettings({ visibility: { all: { showWhenOffline: true }, desktop: {}, mobile: {} } }),
		});

		expect(hiddenOffline(ctx)).toEqual([]);
	});

	it('Should prefer the session flag over the page status', () => {
		const ctx = makeContext({
			snapshot: makeSnapshot({ agentStatus: 'online' }),
			events: [makeEvent({ kind: 'session-start', flags: { agentStatus: 'offline' } })],
			settings: okSettings(),
		});

		expect(hiddenOffline(ctx)).toHaveLength(1);
	});
});

describe('outsideSchedule', () => {
	it('Should warn when the schedule is enabled with no hours', () => {
		const ctx = makeContext({ settings: okSettings({ scheduler: { enabled: true, slots: [] } }) });

		expect(outsideSchedule(ctx)[0].title).toContain('no hours');
	});

	it('Should return nothing when the schedule is disabled', () => {
		expect(outsideSchedule(makeContext({ settings: okSettings() }))).toEqual([]);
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
	it('Should report a Tawk CSP violation', () => {
		const events = [makeEvent({ source: 'error', kind: 'csp-violation', url: 'https://embed.tawk.to/x' })];

		expect(cspViolation(makeContext({ events }))).toHaveLength(1);
	});
});

describe('scriptHttpError', () => {
	it('Should report a Tawk resource with an error status', () => {
		const events = [makeEvent({ status: 404, url: 'https://embed.tawk.to/js/twk-main.js' })];

		expect(scriptHttpError(makeContext({ events }))[0].evidence[0]).toContain('404');
	});

	it('Should leave the settings and session endpoints to their own rules', () => {
		const events = [makeEvent({ status: 500, url: 'https://va.tawk.to/v1/widget-settings?x=1' })];

		expect(scriptHttpError(makeContext({ events }))).toEqual([]);
	});
});

describe('sessionStartFailed', () => {
	it('Should report a failed session start request', () => {
		const events = [makeEvent({ url: 'https://va.tawk.to/v1/session/start', status: 500 })];

		expect(sessionStartFailed(makeContext({ events }))).toHaveLength(1);
	});
});

describe('prototypeConflict', () => {
	it('Should warn for Prototype.js below 1.7 that patched Array.toJSON', () => {
		const ctx = makeContext({
			snapshot: makeSnapshot({ prototypeVersion: '1.6.0.3', arrayToJsonPatched: true }),
		});

		expect(prototypeConflict(ctx)).toHaveLength(1);
	});

	it('Should return nothing for Prototype.js 1.7 or later', () => {
		const ctx = makeContext({
			snapshot: makeSnapshot({ prototypeVersion: '1.7.3', arrayToJsonPatched: true }),
		});

		expect(prototypeConflict(ctx)).toEqual([]);
	});
});

describe('tawkConsoleError', () => {
	it('Should report console errors as errors and list their messages', () => {
		const events = [makeEvent({ source: 'console', kind: 'error', detail: 'boom' })];
		const findings = tawkConsoleError(makeContext({ events }));

		expect(findings[0].severity).toBe('error');
		expect(findings[0].evidence).toEqual(['error: boom']);
	});

	it('Should report warnings only as warnings', () => {
		const events = [makeEvent({ source: 'console', kind: 'warn', detail: 'careful' })];

		expect(tawkConsoleError(makeContext({ events }))[0].severity).toBe('warn');
	});
});
