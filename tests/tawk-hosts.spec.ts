import { environmentOf, isMainScript, isTawkUrl, parseEmbedUrl } from '@/src/tawk-hosts';

describe('isTawkUrl', () => {
	it('Should match the Tawk.to script host', () => {
		expect(isTawkUrl('https://embed.tawk.to/js/twk-main.js')).toBe(true);
	});

	it('Should match the bare Tawk domains and their subdomains', () => {
		expect(isTawkUrl('https://tawk.to/')).toBe(true);
		expect(isTawkUrl('https://va.tawk.to/v1/widget-settings')).toBe(true);
		expect(isTawkUrl('https://tawk.link/abc')).toBe(true);
	});

	it('Should reject look-alike hosts', () => {
		expect(isTawkUrl('https://eviltawk.to/')).toBe(false);
		expect(isTawkUrl('https://tawk.to.evil.com/')).toBe(false);
	});

	it('Should reject unrelated and invalid URLs', () => {
		expect(isTawkUrl('https://example.com/')).toBe(false);
		expect(isTawkUrl('not a url')).toBe(false);
	});
});

describe('environmentOf', () => {
	it('Should tell staging hosts from production hosts', () => {
		expect(environmentOf('wss://vsa1.talk.lv/s/')).toBe('staging');
		expect(environmentOf('https://file.tawkto.link/a')).toBe('staging');
		expect(environmentOf('wss://vsa1.tawk.to/s/')).toBe('production');
	});
});

describe('parseEmbedUrl', () => {
	it('Should read the ids of either environment', () => {
		const ids = { propertyId: '59f1a2b3', widgetId: 'default' };

		expect(parseEmbedUrl('https://embed.tawk.to/59f1a2b3/default')).toEqual(ids);
		expect(parseEmbedUrl('https://embed.talk.lv/59f1a2b3/default')).toEqual(ids);
	});

	it('Should ignore the files of the widget build', () => {
		expect(parseEmbedUrl('https://embed.tawk.to/_s/v4/app/1/js/twk-main.js')).toBeNull();
	});
});

describe('isMainScript', () => {
	it('Should know the main file of every widget build', () => {
		const build = 'https://embed.tawk.to/_s/v4/app/1/js';

		expect(isMainScript(`${build}/twk-main.js`)).toBe(true);
		expect(isMainScript(`${build}/twk-app.js`)).toBe(true);
		expect(isMainScript(`${build}/twk-vendor.js`)).toBe(false);
		expect(isMainScript(undefined)).toBe(false);
	});
});
