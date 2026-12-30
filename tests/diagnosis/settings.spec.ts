import { fetchWidgetSettings, parseSettings } from '@/src/diagnosis/settings';

const validBody = {
	data: {
		settingsVersion: 7,
		visibility: {
			all: { showWhenOffline: true },
			desktop: { show: true, position: 'cr' },
			mobile: { show: false },
		},
	},
};

describe('parseSettings', () => {
	it('Should keep the visibility rules and version', () => {
		const settings = parseSettings(validBody);

		expect(settings?.settingsVersion).toBe('7');
		expect(settings?.visibility.mobile.show).toBe(false);
		expect(settings?.visibility.desktop.position).toBe('cr');
	});

	it('Should return null when the body has no data wrapper', () => {
		expect(parseSettings({ visibility: {} })).toBeNull();
	});

	it('Should return null when visibility is missing', () => {
		expect(parseSettings({ data: { settingsVersion: '1' } })).toBeNull();
	});
});

describe('parseSettings schedule and consent', () => {
	it('Should convert object-form schedule times from milliseconds to minutes', () => {
		const body = {
			data: {
				settingsVersion: 1,
				visibility: { all: {}, desktop: {}, mobile: {} },
				scheduler: {
					enabled: true,
					config: { schedule: { '1': { start: 9 * 3600000, end: 17 * 3600000 } } },
				},
			},
		};

		expect(parseSettings(body)?.scheduler).toEqual({ enabled: true, slots: [{ day: 1, start: 540, end: 1020 }] });
	});

	it('Should report consent configured only when the consent object has keys', () => {
		const base = { settingsVersion: 1, visibility: { all: {}, desktop: {}, mobile: {} } };

		expect(parseSettings({ data: { ...base, consent: {} } })?.consentConfigured).toBe(false);
		expect(parseSettings({ data: { ...base, consent: { gdpr: true } } })?.consentConfigured).toBe(true);
	});
});

describe('fetchWidgetSettings', () => {
	it('Should send the property and widget ids as query parameters', async () => {
		const fetchStub = vi.fn<typeof fetch>(() => Promise.resolve(new Response(JSON.stringify(validBody))));

		await fetchWidgetSettings('property-1', 'widget-1', fetchStub);

		const requestedUrl = fetchStub.mock.calls[0]?.[0] as string;
		const requested = new URL(requestedUrl);

		expect(requested.origin).toBe('https://va.tawk.to');
		expect(requested.searchParams.get('propertyId')).toBe('property-1');
		expect(requested.searchParams.get('widgetId')).toBe('widget-1');
	});

	it('Should return an error with the HTTP status for a failed response', async () => {
		const fetchStub = vi.fn<typeof fetch>(() => Promise.resolve(new Response('', { status: 404 })));

		const result = await fetchWidgetSettings('p', 'w', fetchStub);

		expect(result).toEqual({ status: 'error', error: 'HTTP 404', httpStatus: 404 });
	});

	it('Should return an error when the network request throws', async () => {
		const fetchStub = vi.fn<typeof fetch>(() => Promise.reject(new Error('Failed to fetch')));

		const result = await fetchWidgetSettings('p', 'w', fetchStub);

		expect(result).toEqual({ status: 'error', error: 'Failed to fetch' });
	});
});
