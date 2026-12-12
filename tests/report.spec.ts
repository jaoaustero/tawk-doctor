import { buildMarkdownReport, redact } from '@/src/report';
import type { DiagnosisReport } from '@/src/diagnosis/types';
import { makeEvent } from '@/tests/diagnosis/fixtures';

const report: DiagnosisReport = {
	generatedAt: 0,
	url: 'https://shop.example/cart?k=session-key&page=2',
	findings: [
		{
			id: 'embed-missing',
			severity: 'error',
			title: 'Tawk embed code is not on this page',
			why: 'The loader never ran.',
			evidence: ['window.$_Tawk: undefined'],
			kbTags: [],
		},
	],
	checks: [{ label: 'Tawk loader on page', ok: false, detail: 'window.$_Tawk missing' }],
};

describe('redact', () => {
	it('Should replace session and visitor query values', () => {
		expect(redact('https://va.tawk.to/s?k=abc&tkn=def&x=1')).toBe(
			'https://va.tawk.to/s?k=[redacted]&tkn=[redacted]&x=1',
		);
	});

	it('Should leave URLs without secrets unchanged', () => {
		expect(redact('https://example.com/?page=2')).toBe('https://example.com/?page=2');
	});
});

describe('buildMarkdownReport', () => {
	it('Should list findings and checks', () => {
		const markdown = buildMarkdownReport(report, []);

		expect(markdown).toContain('### [ERROR] Tawk embed code is not on this page');
		expect(markdown).toContain('- FAIL Tawk loader on page: window.$_Tawk missing');
	});

	it('Should never include session keys from the page or timeline', () => {
		const events = [makeEvent({ url: 'https://va.tawk.to/s?k=secret-session&tkn=secret-token' })];
		const markdown = buildMarkdownReport(report, events);

		expect(markdown).not.toContain('secret-session');
		expect(markdown).not.toContain('secret-token');
		expect(markdown).not.toContain('session-key');
	});

	it('Should say when settings were not loaded', () => {
		expect(buildMarkdownReport({ ...report, settings: { status: 'skipped', reason: 'no ids' } }, [])).toContain(
			'Settings not loaded.',
		);
	});
});
