import { cookiesBlocked } from '@/src/diagnosis/rules/cookies-blocked';
import { embedMissing } from '@/src/diagnosis/rules/embed-missing';
import { embedNotStarted } from '@/src/diagnosis/rules/embed-not-started';
import { environmentMismatch } from '@/src/diagnosis/rules/environment-mismatch';
import { hiddenByHostCss } from '@/src/diagnosis/rules/hidden-by-host-css';
import { hiddenByPageScript } from '@/src/diagnosis/rules/hidden-by-page-script';
import { hiddenByVisibility } from '@/src/diagnosis/rules/hidden-by-visibility';
import { scriptBlocked } from '@/src/diagnosis/rules/script-blocked';
import { settingsRequestFailed } from '@/src/diagnosis/rules/settings-request-failed';
import { runRules } from '@/src/diagnosis/run';
import { NO_ANSWER } from '@/src/event-log';
import type { TimelineEvent } from '@/src/types';
import {
	HIDDEN_BY_WIDGET,
	makeContext,
	makeEvent,
	makeSettings,
	makeSnapshot,
	makeSurface,
} from '@/tests/diagnosis/fixtures';

describe('embedMissing', () => {
	it('Should report a page without the snippet', () => {
		const snapshot = makeSnapshot({ embed: null, loaderPresent: false, propertyId: null, widgetId: null });

		expect(embedMissing(makeContext({ snapshot }))[0].title).toContain('not on this page');
	});

	it('Should report a loader without its property id', () => {
		const findings = embedMissing(makeContext({ snapshot: makeSnapshot({ propertyId: null }) }));

		expect(findings[0].title).toContain('ID is missing');
	});

	it('Should return nothing when the embed is complete', () => {
		expect(embedMissing(makeContext())).toEqual([]);
	});
});

describe('embedNotStarted', () => {
	it('Should report a snippet that a cookie banner holds back', () => {
		const embed = { url: 'https://embed.tawk.to/p/w', requested: false, type: 'text/plain' };
		const findings = embedNotStarted(makeContext({ snapshot: makeSnapshot({ embed, loaderPresent: false }) }));

		expect(findings[0].evidence).toContain('Script type: text/plain');
	});

	it('Should report an embed that Tawk answered without a widget', () => {
		const findings = embedNotStarted(makeContext({ snapshot: makeSnapshot({ loaderPresent: false }) }));

		expect(findings[0].title).toContain('did not start a widget');
	});

	it('Should leave a blocked or failed embed to its own rule', () => {
		const ran = makeSnapshot({ loaderPresent: false });
		const embed = { url: 'https://embed.tawk.to/p/w', requested: false, type: '' };
		const blocked = makeSnapshot({ loaderPresent: false, embed });

		expect(embedNotStarted(makeContext({ snapshot: ran, events: [makeEvent({ status: 404 })] }))).toEqual([]);
		expect(
			embedNotStarted(makeContext({ snapshot: blocked, events: [makeEvent({ kind: 'csp-violation' })] })),
		).toEqual([]);
	});
});

describe('environmentMismatch', () => {
	it('Should name the environment the page uses', () => {
		const snapshot = makeSnapshot({ environment: 'staging' });

		expect(environmentMismatch(makeContext({ snapshot }))[0].title).toContain('staging');
	});

	it('Should return nothing when the page matches or loads a local build', () => {
		expect(environmentMismatch(makeContext())).toEqual([]);
		expect(environmentMismatch(makeContext({ snapshot: makeSnapshot({ environment: null }) }))).toEqual([]);
	});
});

describe('scriptBlocked', () => {
	it('Should report requests blocked by the client', () => {
		const events = [makeEvent({ detail: 'net::ERR_BLOCKED_BY_CLIENT', url: 'https://embed.tawk.to/js' })];

		expect(scriptBlocked(makeContext({ events }))[0].severity).toBe('error');
	});

	it('Should only warn when the widget shows anyway', () => {
		const events = [makeEvent({ detail: 'net::ERR_BLOCKED_BY_CLIENT' })];
		const snapshot = makeSnapshot({ surfaces: [makeSurface()] });

		expect(scriptBlocked(makeContext({ events, snapshot }))[0].severity).toBe('warn');
	});

	it('Should name the tracking protection of Firefox', () => {
		const tracked = makeEvent({ detail: 'NS_ERROR_TRACKING_URI' });
		const cancelled = makeEvent({ detail: 'NS_ERROR_ABORT' });

		expect(scriptBlocked(makeContext({ events: [tracked] }))[0].title).toContain('Firefox tracking protection');
		expect(scriptBlocked(makeContext({ events: [tracked, cancelled] }))[0].title).toContain('an extension');
	});

	it('Should return nothing when no request was blocked', () => {
		expect(scriptBlocked(makeContext({ events: [makeEvent({ status: 200 })] }))).toEqual([]);
	});
});

describe('settingsRequestFailed', () => {
	const url = 'https://va.tawk.to/v1/widget-settings?propertyId=property-1';

	it('Should tell a refused id from a service that failed', () => {
		const whyFor = (fields: Partial<TimelineEvent>) =>
			settingsRequestFailed(makeContext({ events: [makeEvent({ url, ...fields })] }))[0].why;

		expect(whyFor({ kind: 'request-refused', detail: 'NotFoundError' })).toContain('turned down');
		expect(whyFor({ status: 404 })).toContain('turned down');
		expect(whyFor({ status: 429 })).toContain('did not answer');
		expect(whyFor({ detail: NO_ANSWER })).toContain('did not answer');
	});

	it('Should return nothing when settings loaded', () => {
		const events = [makeEvent({ kind: 'settings-loaded', url })];

		expect(settingsRequestFailed(makeContext({ events, settings: makeSettings() }))).toEqual([]);
		expect(settingsRequestFailed(makeContext())).toEqual([]);
	});
});

describe('cookiesBlocked', () => {
	it('Should tell a browser setting from a page that drops cookies', () => {
		const byBrowser = makeContext({ snapshot: makeSnapshot({ cookies: 'blocked-by-browser' }) });
		const byPage = makeContext({ snapshot: makeSnapshot({ cookies: 'blocked-by-page' }) });

		expect(cookiesBlocked(byBrowser)[0].title).toContain('browser blocks cookies');
		expect(cookiesBlocked(byPage)[0].title).toContain('page does not keep cookies');
	});

	it('Should return nothing when cookies work, or the page has no widget', () => {
		const noWidget = makeSnapshot({ embed: null, loaderPresent: false, cookies: 'blocked-by-browser' });

		expect(cookiesBlocked(makeContext())).toEqual([]);
		expect(cookiesBlocked(makeContext({ snapshot: noWidget }))).toEqual([]);
	});
});

describe('hiddenByVisibility', () => {
	it('Should use the setting of the visitor device', () => {
		const settings = makeSettings({ visibility: { all: {}, desktop: { show: true }, mobile: { show: false } } });
		const mobile = makeSnapshot({ isMobile: true });

		expect(hiddenByVisibility(makeContext({ snapshot: mobile, settings }))[0].title).toContain('mobile');
		expect(hiddenByVisibility(makeContext({ settings }))).toEqual([]);
	});

	it('Should report autoStart false while the widget is hidden', () => {
		const snapshot = makeSnapshot({ autoStart: false });

		expect(hiddenByVisibility(makeContext({ snapshot }))[0].id).toBe('auto-start-off');
	});

	it('Should return nothing once the widget shows', () => {
		const snapshot = makeSnapshot({ autoStart: false, surfaces: [makeSurface()] });

		expect(hiddenByVisibility(makeContext({ snapshot }))).toEqual([]);
	});
});

describe('hiddenByPageScript', () => {
	const snapshot = makeSnapshot({ chatHidden: true, connected: true, surfaces: [HIDDEN_BY_WIDGET] });

	it('Should report a hidden widget that nothing else explains', () => {
		expect(hiddenByPageScript(makeContext({ snapshot, settings: makeSettings() }))).toHaveLength(1);
	});

	it('Should return nothing when a setting explains it', () => {
		const settings = makeSettings({ visibility: { all: {}, desktop: { show: false }, mobile: {} } });

		expect(hiddenByPageScript(makeContext({ snapshot, settings }))).toEqual([]);
	});

	it('Should not blame the site when the widget lost its connection', () => {
		const disconnected = makeSnapshot({ ...snapshot, connected: false });

		expect(hiddenByPageScript(makeContext({ snapshot: disconnected, settings: makeSettings() }))).toEqual([]);
	});
});

describe('hiddenByHostCss', () => {
	it('Should report a launcher hidden by page styles', () => {
		const surface = makeSurface({ hiddenBy: { element: 'div.banner', reason: 'opacity', setByWidget: false } });
		const findings = hiddenByHostCss(makeContext({ snapshot: makeSnapshot({ surfaces: [surface] }) }));

		expect(findings[0].evidence).toEqual(['div.banner: opacity: 0']);
	});

	it('Should ignore hiding the widget applied to its own root', () => {
		const snapshot = makeSnapshot({ surfaces: [HIDDEN_BY_WIDGET] });

		expect(hiddenByHostCss(makeContext({ snapshot }))).toEqual([]);
	});

	it('Should warn about a launcher covered by another element', () => {
		const surface = makeSurface({ coveredBy: 'div.cookie-banner' });
		const findings = hiddenByHostCss(makeContext({ snapshot: makeSnapshot({ surfaces: [surface] }) }));

		expect(findings[0]).toMatchObject({ id: 'covered-by-element', severity: 'warn' });
	});
});

describe('runRules', () => {
	it('Should report only the mismatch on a page of the other environment', () => {
		const snapshot = makeSnapshot({ environment: 'staging', autoStart: false, cookies: 'blocked-by-page' });

		expect(runRules(makeContext({ snapshot })).map(({ id }) => id)).toEqual(['environment-mismatch']);
	});

	it('Should return nothing for a page with a working widget', () => {
		const snapshot = makeSnapshot({ connected: true, agentStatus: 'online', surfaces: [makeSurface()] });
		const events = [makeEvent({ status: 200 }), makeEvent({ kind: 'socket-open' })];

		expect(runRules(makeContext({ snapshot, events, settings: makeSettings() }))).toEqual([]);
	});

	it('Should list errors before warnings, and repeated evidence once', () => {
		const failed = makeEvent({ url: 'https://va.tawk.to/v1/session/start', status: 500 });
		const snapshot = makeSnapshot({ prototypeVersion: '1.6.0', arrayToJsonPatched: true });
		const findings = runRules(makeContext({ snapshot, events: [failed, failed] }));

		expect(findings.map((finding) => finding.id)).toEqual(['session-start-failed', 'prototype-conflict']);
		expect(findings[0].evidence).toEqual(['session/start: HTTP 500']);
	});
});
