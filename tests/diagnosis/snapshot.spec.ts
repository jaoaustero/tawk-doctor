import { toIdentity } from '@/src/diagnosis/snapshot';

const embed = { url: 'https://embed.talk.lv/property-1/widget-1', requested: true, type: '' };
const raw = { accountKey: null, widgetKey: null, embed: null, loaderPresent: false, scriptUrls: [] };

describe('toIdentity', () => {
	it('Should read ids and environment from a snippet that never ran', () => {
		expect(toIdentity({ ...raw, embed })).toMatchObject({
			propertyId: 'property-1',
			widgetId: 'widget-1',
			environment: 'staging',
		});
	});

	it('Should prefer the ids set by the loader', () => {
		const identity = toIdentity({ ...raw, embed, accountKey: 'property-2', widgetKey: 'widget-2' });

		expect(identity).toMatchObject({ propertyId: 'property-2', widgetId: 'widget-2' });
	});

	it('Should find the environment from any Tawk script when the snippet is hidden in a plugin', () => {
		const scriptUrls = ['https://cdn.example/app.js', 'https://embed.tawk.to/_s/v4/app/1/js/twk-main.js'];

		expect(toIdentity({ ...raw, scriptUrls }).environment).toBe('production');
	});

	it('Should return nothing for a page without Tawk', () => {
		expect(toIdentity(raw)).toMatchObject({ propertyId: null, widgetId: null, environment: null });
	});
});
