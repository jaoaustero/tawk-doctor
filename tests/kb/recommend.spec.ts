import { FINDING_STAGES, type FindingId } from '@/src/diagnosis/load-path';
import type { Finding } from '@/src/diagnosis/types';
import knowledge from '@/src/kb/articles.json';
import { recommendArticles } from '@/src/kb/recommend';

const makeFinding = (id: FindingId): Finding => ({ id, severity: 'error', title: id, why: '', evidence: [] });

describe('articles.json', () => {
	it('Should only use known findings and listed articles', () => {
		for (const [finding, slugs] of Object.entries(knowledge.byFinding)) {
			expect(Object.keys(FINDING_STAGES)).toContain(finding);
			for (const slug of slugs) expect(Object.keys(knowledge.articles)).toContain(slug);
		}
	});

	it('Should not carry articles that no finding uses', () => {
		const used = new Set(Object.values(knowledge.byFinding).flat());

		expect(Object.keys(knowledge.articles).filter((slug) => !used.has(slug))).toEqual([]);
	});
});

describe('recommendArticles', () => {
	it('Should link up to two articles for a finding', () => {
		const banned = makeFinding('visitor-banned');

		expect(
			recommendArticles([banned])
				.get(banned)
				?.map((article) => article.url),
		).toEqual(['https://help.tawk.to/article/removing-a-ban', 'https://help.tawk.to/article/banning-a-visitor']);
	});

	it('Should recommend each article once', () => {
		const findings = [makeFinding('property-rejected'), makeFinding('settings-request-failed')];
		const urls = [...recommendArticles(findings).values()].flat().map((article) => article.url);

		expect(new Set(urls).size).toBe(urls.length);
	});

	it('Should return an empty list when no article fits', () => {
		const finding = makeFinding('hidden-by-host-css');

		expect(recommendArticles([finding]).get(finding)).toEqual([]);
	});
});
