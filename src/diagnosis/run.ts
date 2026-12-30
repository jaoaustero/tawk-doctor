import { RULES } from '@/src/diagnosis/rules';
import { environmentMismatch } from '@/src/diagnosis/rules/environment-mismatch';
import type { Finding, RuleContext } from '@/src/diagnosis/types';

/**
 * Runs every rule and returns the findings, errors first. Retries leave the same evidence again, so it is listed once.
 * On a page of the other environment that is the only finding, because the page state belongs to the other widget.
 *
 * @param ctx - Rule context.
 * @returns Findings sorted by severity.
 */
export function runRules(ctx: RuleContext): Finding[] {
	const order: Record<Finding['severity'], number> = { error: 0, warn: 1, info: 2 };

	const mismatch = environmentMismatch(ctx);

	if (mismatch.length > 0) return mismatch;

	return RULES.flatMap((rule) => rule(ctx))
		.map((finding) => ({ ...finding, evidence: [...new Set(finding.evidence)] }))
		.sort((a, b) => order[a.severity] - order[b.severity]);
}
