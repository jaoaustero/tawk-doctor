import type { Finding, Severity } from '@/src/diagnosis/types';
import { verdictOf } from '@/src/verdict';
import { makeReport, makeSnapshot } from '@/tests/diagnosis/fixtures';

const makeFinding = (severity: Severity, title: string): Finding => ({
	id: 'embed-missing',
	severity,
	title,
	why: '',
	evidence: [],
});

describe('verdictOf', () => {
	it('Should be good when the widget shows and nothing is wrong', () => {
		expect(verdictOf(makeReport({ findings: [makeFinding('info', 'Consent form')] }))).toEqual({
			tone: 'good',
			title: 'The widget is visible',
			detail: 'No problems found',
		});
	});

	it('Should name the main cause and count the others', () => {
		const findings = [makeFinding('error', 'Blocked by CSP'), makeFinding('warn', 'Old Prototype.js')];

		expect(verdictOf(makeReport({ findings, snapshot: makeSnapshot() }))).toEqual({
			tone: 'bad',
			title: 'The widget is not visible',
			detail: 'Blocked by CSP, and 1 more below',
		});
	});

	it('Should warn when the widget shows with a warning', () => {
		expect(verdictOf(makeReport({ findings: [makeFinding('warn', 'Covered')] })).tone).toBe('warn');
	});

	it('Should not call a missing widget fine when no rule explains it', () => {
		expect(verdictOf(makeReport({ snapshot: makeSnapshot() }))).toMatchObject({
			tone: 'bad',
			detail: 'No known cause matches. Share the report with the widget team.',
		});
	});
});
