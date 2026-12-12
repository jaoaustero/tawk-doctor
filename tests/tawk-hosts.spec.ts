import { isTawkUrl } from '@/src/tawk-hosts';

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
