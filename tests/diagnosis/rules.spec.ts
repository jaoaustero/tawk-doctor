import { embedMissing } from '@/src/diagnosis/rules/embed-missing';
import { hiddenByHostCss } from '@/src/diagnosis/rules/hidden-by-host-css';
import { hiddenByVisibility } from '@/src/diagnosis/rules/hidden-by-visibility';
import { scriptBlocked } from '@/src/diagnosis/rules/script-blocked';
import { settingsRequestFailed } from '@/src/diagnosis/rules/settings-request-failed';
import { socketFailed } from '@/src/diagnosis/rules/socket-failed';
import type { WidgetSettings } from '@/src/diagnosis/types';
import { makeContext, makeEvent, makeSettings, makeSnapshot, makeSurface } from '@/tests/diagnosis/fixtures';

const settingsOk = (show: { desktop?: boolean; mobile?: boolean }, extra: Partial<WidgetSettings> = {}) => ({
	status: 'ok' as const,
	settings: makeSettings({
		visibility: { all: {}, desktop: { show: show.desktop }, mobile: { show: show.mobile } },
		...extra,
	}),
});

describe('embedMissing', () => {
	it('Should report an error when the loader is not on the page', () => {
		const findings = embedMissing(makeContext({ snapshot: makeSnapshot({ loaderPresent: false }) }));

		expect(findings).toHaveLength(1);
		expect(findings[0].severity).toBe('error');
	});

	it('Should report an error when the property id is missing', () => {
		const findings = embedMissing(makeContext({ snapshot: makeSnapshot({ propertyId: null }) }));

		expect(findings[0].id).toBe('embed-missing');
	});

	it('Should return nothing when the embed is complete', () => {
		expect(embedMissing(makeContext())).toEqual([]);
	});
});

describe('scriptBlocked', () => {
	it('Should report requests blocked by the client', () => {
		const events = [makeEvent({ detail: 'net::ERR_BLOCKED_BY_CLIENT', url: 'https://embed.tawk.to/js' })];

		expect(scriptBlocked(makeContext({ events }))).toHaveLength(1);
	});

	it('Should return nothing when no request was blocked', () => {
		const events = [makeEvent({ status: 200 })];

		expect(scriptBlocked(makeContext({ events }))).toEqual([]);
	});
});

describe('settingsRequestFailed', () => {
	it('Should report a failed settings request', () => {
		const settings = { status: 'error' as const, error: 'HTTP 404', httpStatus: 404 };

		expect(settingsRequestFailed(makeContext({ settings }))[0].title).toContain('could not be loaded');
	});

	it('Should return nothing when settings loaded', () => {
		expect(settingsRequestFailed(makeContext({ settings: settingsOk({ desktop: true }) }))).toEqual([]);
	});
});

describe('socketFailed', () => {
	it('Should report an error after five failed socket attempts', () => {
		const events = Array.from({ length: 5 }, () => makeEvent({ kind: 'socket-error' }));
		const findings = socketFailed(makeContext({ events }));

		expect(findings[0].severity).toBe('error');
	});

	it('Should report a warning for fewer failures', () => {
		const events = [makeEvent({ kind: 'socket-error' })];

		expect(socketFailed(makeContext({ events }))[0].severity).toBe('warn');
	});

	it('Should return nothing when the socket opened after a failure', () => {
		const events = [makeEvent({ kind: 'socket-error' }), makeEvent({ kind: 'socket-open' })];

		expect(socketFailed(makeContext({ events }))).toEqual([]);
	});
});

describe('hiddenByVisibility', () => {
	it('Should report the desktop setting when a desktop visitor is hidden', () => {
		const findings = hiddenByVisibility(
			makeContext({ snapshot: makeSnapshot({ isMobile: false }), settings: settingsOk({ desktop: false }) }),
		);

		expect(findings[0].title).toContain('desktop');
	});

	it('Should use the mobile setting for mobile visitors', () => {
		const findings = hiddenByVisibility(
			makeContext({
				snapshot: makeSnapshot({ isMobile: true }),
				settings: settingsOk({ desktop: true, mobile: false }),
			}),
		);

		expect(findings[0].title).toContain('mobile');
	});

	it('Should report autoStart false as a warning', () => {
		const findings = hiddenByVisibility(makeContext({ snapshot: makeSnapshot({ autoStart: false }) }));

		expect(findings[0].severity).toBe('warn');
	});

	it('Should return nothing when the widget is enabled for this device', () => {
		expect(hiddenByVisibility(makeContext({ settings: settingsOk({ desktop: true }) }))).toEqual([]);
	});
});

describe('hiddenByHostCss', () => {
	it('Should report a surface hidden by page styles', () => {
		const surface = makeSurface({ hiddenBy: { element: 'div.banner', reason: 'display', setByWidget: false } });
		const findings = hiddenByHostCss(makeContext({ snapshot: makeSnapshot({ surfaces: [surface] }) }));

		expect(findings[0].severity).toBe('error');
	});

	it('Should ignore hiding the widget applied to its own root', () => {
		const surface = makeSurface({ hiddenBy: { element: 'div#root', reason: 'display', setByWidget: true } });

		expect(hiddenByHostCss(makeContext({ snapshot: makeSnapshot({ surfaces: [surface] }) }))).toEqual([]);
	});

	it('Should report a surface covered by another element', () => {
		const surface = makeSurface({ coveredBy: 'div.cookie-banner' });
		const findings = hiddenByHostCss(makeContext({ snapshot: makeSnapshot({ surfaces: [surface] }) }));

		expect(findings[0].severity).toBe('warn');
	});

	it('Should skip surfaces that are not mounted', () => {
		const surface = makeSurface({
			present: false,
			hiddenBy: { element: 'x', reason: 'display', setByWidget: false },
		});

		expect(hiddenByHostCss(makeContext({ snapshot: makeSnapshot({ surfaces: [surface] }) }))).toEqual([]);
	});
});
