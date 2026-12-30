import {
	describeSettings,
	fetchWidgetSettings,
	groupSettings,
	omitStates,
	parseSettings,
} from '@/src/diagnosis/settings';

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

const answerWith = (body: unknown, status = 200) =>
	vi.fn<typeof fetch>(() => Promise.resolve(new Response(JSON.stringify(body), { status })));

describe('parseSettings', () => {
	it('Should read the version and the visibility rules of the widget', () => {
		const settings = parseSettings(makeBody());

		expect(settings?.settingsVersion).toBe('1-7-3');
		expect(settings?.visibility.mobile.show).toBe(false);
		expect(settings?.visibility.desktop.position).toBe('cr');
	});

	it('Should return null when the body has an unexpected shape', () => {
		expect(parseSettings(null)).toBeNull();
		expect(parseSettings({ data: { settingsVersion: '1' } })).toBeNull();
		expect(parseSettings({ data: { settingsVersion: '1', widget: {} } })).toBeNull();
	});

	it('Should convert schedule times from milliseconds to minutes', () => {
		const schedule = { '1': { start: 9 * 3600000, end: 17 * 3600000 } };
		const settings = parseSettings(makeBody({ scheduler: { enabled: true, config: { schedule } } }));

		expect(settings?.scheduler).toEqual({ enabled: true, slots: [{ day: 1, start: 540, end: 1020 }] });
	});

	it('Should report consent configured only when the consent object has keys', () => {
		expect(parseSettings(makeBody({ consent: {} }))?.consentConfigured).toBe(false);
		expect(parseSettings(makeBody({ consent: { gdpr: true } }))?.consentConfigured).toBe(true);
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
		const settings = parseSettings(makeBody());

		expect(settings && Object.fromEntries(describeSettings(settings))).toMatchObject({
			'On desktop': 'Shown',
			'On mobile': 'Hidden',
			'While offline': 'Shown',
			'Schedule': 'Off',
		});
	});
});

describe('fetchWidgetSettings', () => {
	it('Should ask the API of the environment under test', async () => {
		for (const [environment, origin] of [
			['production', 'https://va.tawk.to'],
			['staging', 'https://va.talk.lv'],
		] as const) {
			const fetchStub = answerWith(makeBody());

			await fetchWidgetSettings(environment, 'property-1', 'widget-1', fetchStub);

			const requested = new URL(fetchStub.mock.calls[0]?.[0] as string);

			expect(requested.origin).toBe(origin);
			expect(requested.searchParams.get('propertyId')).toBe('property-1');
			expect(requested.searchParams.get('widgetId')).toBe('widget-1');
		}
	});

	it('Should return the error Tawk answered with', async () => {
		const fetchStub = answerWith({ ok: false, error: { code: 'NotFoundError', message: 'widget' } }, 404);

		expect(await fetchWidgetSettings('production', 'p', 'w', fetchStub)).toEqual({
			status: 'error',
			reason: 'HTTP 404, NotFoundError: widget',
			refused: true,
		});
	});

	it('Should tell a broken server from a refused id', async () => {
		const fetchStub = vi.fn<typeof fetch>(() => Promise.resolve(new Response('Bad gateway', { status: 502 })));

		expect(await fetchWidgetSettings('production', 'p', 'w', fetchStub)).toEqual({
			status: 'error',
			reason: 'HTTP 502',
			refused: false,
		});
	});

	it('Should stop waiting for a network that never answers', async () => {
		const fetchStub = vi.fn<typeof fetch>(() => Promise.reject(new DOMException('timed out', 'TimeoutError')));

		expect(await fetchWidgetSettings('production', 'p', 'w', fetchStub)).toMatchObject({ reason: 'No answer' });
		expect(fetchStub.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
	});

	it('Should return an error when the network request throws', async () => {
		const fetchStub = vi.fn<typeof fetch>(() => Promise.reject(new Error('Failed to fetch')));

		expect(await fetchWidgetSettings('production', 'p', 'w', fetchStub)).toEqual({
			status: 'error',
			reason: 'Failed to fetch',
			refused: false,
		});
	});
});
