import type { FindingId } from '@/src/diagnosis/load-path';
import type { Finding } from '@/src/diagnosis/types';
import knowledge from '@/src/kb/articles.json';

/** Help Center article that helps to fix a finding. */
export interface Article {
	title: string;
	url: string;
	/** What the reader can fix with it. */
	summary: string;
}

const MAX_PER_FINDING = 2;

const ARTICLES: Record<string, Omit<Article, 'url'>> = knowledge.articles;
const SLUGS_BY_FINDING: Partial<Record<FindingId, string[]>> = knowledge.byFinding;

/**
 * Picks Help Center articles for a list of findings. Each article is recommended once, at the first finding it fits.
 *
 * @param findings - Findings in the order they are shown.
 * @returns Articles per finding, best first. Findings without a fitting article get an empty list.
 */
export function recommendArticles(findings: Finding[]): Map<Finding, Article[]> {
	const used = new Set<string>();
	const recommended = new Map<Finding, Article[]>();

	for (const finding of findings) {
		const slugs = (SLUGS_BY_FINDING[finding.id] ?? []).filter((slug) => !used.has(slug)).slice(0, MAX_PER_FINDING);

		slugs.forEach((slug) => used.add(slug));
		recommended.set(
			finding,
			slugs.map((slug) => ({ ...ARTICLES[slug], url: `https://help.tawk.to/article/${slug}` })),
		);
	}

	return recommended;
}
