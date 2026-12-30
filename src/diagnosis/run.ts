import { RULES } from '@/src/diagnosis/rules';
import type { Finding, RuleContext } from '@/src/diagnosis/types';

/**
 * Runs every rule and returns the findings, errors first. Retries leave the same evidence again, so it is listed once.
 *
 * @param ctx - Rule context.
 * @returns Findings sorted by severity.
 */
export function runRules(ctx: RuleContext): Finding[] {
	const order: Record<Finding['severity'], number> = { error: 0, warn: 1, info: 2 };

	return RULES.flatMap((rule) => rule(ctx))
		.map((finding) => ({ ...finding, evidence: [...new Set(finding.evidence)] }))
		.sort((a, b) => order[a.severity] - order[b.severity]);
}
