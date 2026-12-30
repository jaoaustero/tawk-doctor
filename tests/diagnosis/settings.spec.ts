import { capturedSettings, describeSettings, groupSettings, omitStates, parseSettings } from '@/src/diagnosis/settings';
import { makeEvent } from '@/tests/diagnosis/fixtures';

const widget = {
	language: 'en',
	theme: { header: { background: '#03a84e' } },
	visibility: {
		all: { showWhenOffline: true },
		desktop: { show: true, position: 'cr' },
		mobile: { show: false },
	},
};

const states = { online: { text: 'hi' }, offline: {}, away: {}, prechat: {} };

const makeBody = (extra: object = {}) => ({
	data: { settingsVersion: '1-7-3', widget: { ...widget, ...extra }, webrtc: { video: true } },
});

const response = omitStates(makeBody());

describe('parseSettings', () => {
	it('Should read the version and the visibility rules of the widget', () => {
		const settings = parseSettings(response);

		expect(settings?.settingsVersion).toBe('1-7-3');
		expect(settings?.visibility.mobile.show).toBe(false);
		expect(settings?.visibility.desktop.position).toBe('cr');
	});

	it('Should return null when the body has an unexpected shape', () => {
		expect(parseSettings({})).toBeNull();
		expect(parseSettings({ settingsVersion: '1' })).toBeNull();
		expect(parseSettings({ settingsVersion: '1', widget: {} })).toBeNull();
	});

	it('Should convert schedule times from milliseconds to minutes', () => {
		const schedule = { '1': { start: 9 * 3600000, end: 17 * 3600000 } };
		const settings = parseSettings(omitStates(makeBody({ scheduler: { enabled: true, config: { schedule } } })));

		expect(settings?.scheduler).toEqual({ enabled: true, slots: [{ day: 1, start: 540, end: 1020 }] });
	});

	it('Should report consent configured only when the consent object has keys', () => {
		expect(parseSettings(omitStates(makeBody({ consent: {} })))?.consentConfigured).toBe(false);
		expect(parseSettings(omitStates(makeBody({ consent: { gdpr: true } })))?.consentConfigured).toBe(true);
	});
});

describe('omitStates', () => {
	it('Should leave out the online, offline, away and prechat states', () => {
		expect(omitStates(makeBody({ states }))).toEqual({
			settingsVersion: '1-7-3',
			widget,
			webrtc: { video: true },
		});
	});

	it('Should keep any other state', () => {
		const response = omitStates(makeBody({ states: { ...states, custom: { text: 'kept' } } }));

		expect(response.widget).toMatchObject({ states: { custom: { text: 'kept' } } });
	});
});

describe('groupSettings', () => {
	it('Should list the values of each block with their paths', () => {
		const groups = groupSettings(omitStates(makeBody({ states })));

		expect(groups.map((group) => group.name)).toEqual(['general', 'theme', 'visibility', 'webrtc']);
		expect(groups[0].rows).toEqual([
			['language', 'en'],
			['settingsVersion', '1-7-3'],
		]);
		expect(groups[1].rows).toEqual([['header.background', '#03a84e']]);
	});
});

describe('describeSettings', () => {
	it('Should say where the widget shows', () => {
		const settings = parseSettings(response);

		expect(settings && Object.fromEntries(describeSettings(settings))).toMatchObject({
			'On desktop': 'Shown',
			'On mobile': 'Hidden',
			'While offline': 'Shown',
			'Schedule': 'Off',
		});
	});
});

describe('capturedSettings', () => {
	it('Should use the last settings the widget loaded', () => {
		const older = makeEvent({ kind: 'settings-loaded', settings: { ...response, settingsVersion: '1-7-2' } });
		const events = [older, makeEvent({ kind: 'settings-loaded', settings: response }), makeEvent()];

		expect(capturedSettings(events)).toMatchObject({
			status: 'ok',
			settings: { settingsVersion: '1-7-3' },
			response,
		});
	});

	it('Should say why there are none', () => {
		const unreadable = makeEvent({ kind: 'settings-loaded', settings: {} });

		expect(capturedSettings([makeEvent()])).toMatchObject({ status: 'missing' });
		expect(capturedSettings([unreadable])).toEqual({ status: 'missing', reason: 'Unexpected settings response' });
	});
});
