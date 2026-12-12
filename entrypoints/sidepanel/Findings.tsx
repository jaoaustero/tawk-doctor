import type { DiagnosisReport, Finding, Severity } from '@/src/diagnosis/types';

const BADGE: Record<Severity, string> = {
	error: 'bg-red-100 text-red-800',
	warn: 'bg-amber-100 text-amber-800',
	info: 'bg-slate-100 text-slate-700',
};

/**
 * Renders one finding with its evidence.
 *
 * @param props.finding - Finding to show.
 * @returns A card for the finding.
 */
function FindingCard({ finding }: { finding: Finding }) {
	return (
		<li className='rounded border border-slate-200 p-3'>
			<div className='flex items-start gap-2'>
				<span className={`rounded px-1.5 py-0.5 text-xs font-semibold uppercase ${BADGE[finding.severity]}`}>
					{finding.severity}
				</span>
				<p className='font-medium'>{finding.title}</p>
			</div>
			<p className='mt-1 text-xs text-slate-600'>{finding.why}</p>
			<ul className='mt-2 list-disc break-all pl-4 text-xs text-slate-500'>
				{finding.evidence.map((item) => (
					<li key={item}>{item}</li>
				))}
			</ul>
		</li>
	);
}

/**
 * Renders a diagnosis report: findings first, then the raw checks.
 *
 * @param props.report - Report from the last run.
 * @returns The findings and checks view.
 */
export default function Findings({ report }: { report: DiagnosisReport }) {
	if (report.error) {
		return <p className='text-red-700'>{report.error}</p>;
	}

	return (
		<div className='flex flex-col gap-4'>
			{report.findings.length === 0 ?
				<p className='rounded bg-green-50 p-3 text-green-800'>No problems found by the checks below.</p>
			:	<ul className='flex flex-col gap-2'>
					{report.findings.map((finding) => (
						<FindingCard
							key={finding.id + finding.title}
							finding={finding}
						/>
					))}
				</ul>
			}

			<section>
				<h2 className='mb-2 text-xs font-semibold uppercase text-slate-500'>Checks</h2>
				<ul className='flex flex-col gap-1'>
					{report.checks.map((check) => (
						<li
							key={check.label}
							className='flex gap-2 text-xs'>
							<span className={check.ok ? 'text-green-700' : 'text-red-700'}>{check.ok ? '✔' : '✖'}</span>
							<span className='font-medium'>{check.label}</span>
							<span className='break-all text-slate-500'>{check.detail}</span>
						</li>
					))}
				</ul>
			</section>
		</div>
	);
}
