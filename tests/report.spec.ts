import type { Finding } from '@/src/diagnosis/types';
import { buildMarkdownReport } from '@/src/report';
import { makeEvent, makeReport, makeSnapshot } from '@/tests/diagnosis/fixtures';

const refused: Finding = {
	id: 'property-rejected',
	severity: 'error',
	title: 'Tawk refused to start this widget',
	why: 'The property may be banned.',
	evidence: ['session/start: ForbiddenError'],
};

describe('buildMarkdownReport', () => {
	it('Should open with the verdict, its cause and the ids', () => {
		const report = makeReport({ findings: [refused], snapshot: makeSnapshot() });

		expect(buildMarkdownReport(report, []).split('\n').slice(0, 9)).toEqual([
			'**Tawk Doctor: the widget is not visible**',
			'Tawk refused to start this widget',
			'',
			'- Page: https://shop.example/cart',
			'- Property ID: `property-1`',
			'- Widget ID: `widget-1`',
			'- Environment: Production',
			'- Browser: Chrome 143 on Windows, desktop, 1280x800',
			'- Checked: 1970-01-01 00:00 UTC',
		]);
	});

	it('Should name Firefox', () => {
		const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:162.0) Gecko/20100101 Firefox/162.0';

		expect(buildMarkdownReport(makeReport({ snapshot: makeSnapshot({ userAgent }) }), [])).toContain(
			'- Browser: Firefox 162 on Windows',
		);
	});

	it('Should list each finding with its evidence and guides', () => {
		const markdown = buildMarkdownReport(makeReport({ findings: [refused] }), []);

		expect(markdown).toContain('**1. Problem: Tawk refused to start this widget**\nThe property may be banned.');
		expect(markdown).toContain('- `session/start: ForbiddenError`');
		expect(markdown).toMatch(/- Guide: \[.+\]\(https:\/\/help\.tawk\.to\/article\/.+\)/);
	});

	it('Should cut long evidence and say how much is missing', () => {
		const evidence = Array.from({ length: 7 }, (_, index) => `line ${index}`);
		const markdown = buildMarkdownReport(makeReport({ findings: [{ ...refused, evidence }] }), []);

		expect(markdown).toContain('- `line 4`\n- and 2 more');
		expect(markdown).not.toContain('line 5');
	});

	it('Should not let page content break out of code', () => {
		const evidence = ['error: `rm` **bold**\nnext line'];
		const markdown = buildMarkdownReport(makeReport({ findings: [{ ...refused, evidence }] }), []);

		expect(markdown).toContain("- `error: 'rm' **bold** next line`");
	});

	it('Should list key calls with their time, and leave out files that loaded', () => {
		const events = [
			makeEvent({ time: 1_000, url: 'https://embed.tawk.to/property-1/widget-1', status: 200 }),
			makeEvent({ time: 1_100, url: 'https://embed.tawk.to/_s/v4/app/1/js/twk-chunk.js', status: 200 }),
			makeEvent({
				time: 2_250,
				kind: 'websocket',
				url: 'wss://vsa1.tawk.to/s/?k=[redacted]',
				detail: 'net::ERR_TIMED_OUT',
			}),
		];
		const markdown = buildMarkdownReport(makeReport(), events);

		expect(markdown).toContain('**Key calls (2 of 3 captured)**');
		expect(markdown).toContain('+1.25s  Socket failed  ERR_TIMED_OUT  vsa1.tawk.to/s/');
		expect(markdown).not.toContain('twk-chunk');
	});

	it('Should say when settings were not loaded', () => {
		const settings = { status: 'missing' as const, reason: 'Unexpected settings response' };

		expect(buildMarkdownReport(makeReport({ settings }), [])).toContain(
			'- Not loaded: Unexpected settings response',
		);
	});

	it('Should explain a page that could not be checked', () => {
		const report = {
			generatedAt: 0,
			url: 'https://shop.example/',
			environment: 'staging' as const,
			error: 'No access',
		};
		const markdown = buildMarkdownReport(report, []);

		expect(markdown).toContain('**Tawk Doctor: this page could not be checked**\n`No access`');
		expect(markdown).toContain('- Environment: Staging');
	});
});
