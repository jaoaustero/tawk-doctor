import { AlertIcon, ArticleIcon, CheckIcon, CrossIcon } from '@/entrypoints/sidepanel/icons';
import { FINDING_STAGES, STAGES } from '@/src/diagnosis/load-path';
import type { Finding, Severity, StageCheck } from '@/src/diagnosis/types';
import { type Article, recommendArticles } from '@/src/kb/recommend';
import { MAX_EVIDENCE, SEVERITY_LABELS } from '@/src/report';
import type { TawkEnvironment } from '@/src/tawk-hosts';
import type { Verdict } from '@/src/verdict';

/** What the panel says at the top: the verdict, or what it is doing. */
export interface Headline extends Omit<Verdict, 'tone'> {
	tone: Verdict['tone'] | 'neutral';
}

type Mark = 'good' | 'warn' | 'bad' | 'open' | 'busy';

const HEADLINE_STYLES: Record<Headline['tone'], string> = {
	good: 'bg-good-wash',
	warn: 'bg-warn-wash',
	bad: 'bg-bad-wash',
	neutral: 'bg-wash',
};

const SEVERITY_STYLES: Record<Severity, { card: string; label: string }> = {
	error: { card: 'bg-bad-wash', label: 'text-bad' },
	warn: { card: 'bg-warn-wash', label: 'text-warn' },
	info: { card: 'bg-wash', label: 'text-muted' },
};

const MARKS: Record<Mark, { style: string; name: string; icon: React.ReactNode }> = {
	good: { style: 'bg-action text-white', name: 'Passed', icon: <CheckIcon /> },
	warn: { style: 'bg-warn text-white', name: 'Passed with a warning', icon: <AlertIcon /> },
	bad: { style: 'bg-bad text-white', name: 'Failed', icon: <CrossIcon /> },
	open: { style: 'border-2 border-line bg-white', name: 'No result', icon: null },
	busy: {
		style: 'border-2 border-line border-t-action bg-white motion-safe:animate-spin',
		name: 'In progress',
		icon: null,
	},
};

/**
 * Picks the mark for a step. A problem found at a step counts even when the step itself went through.
 *
 * @param check - Outcome of the step.
 * @param findings - Findings at the step.
 * @param isBusy - Whether the step is the one being waited for.
 * @returns The mark to draw.
 */
function markFor({ status }: StageCheck, findings: Finding[], isBusy: boolean): Mark {
	if (isBusy) return 'busy';
	if (status === 'fail' || findings.some((finding) => finding.severity === 'error')) return 'bad';
	if (findings.some((finding) => finding.severity === 'warn')) return 'warn';

	return status === 'pass' ? 'good' : 'open';
}

/**
 * Explains one finding: what is wrong, the evidence, and where to read how to fix it.
 *
 * @param props.finding - Finding to show.
 * @param props.articles - Help Center articles for it.
 * @param props.onSwitch - Switches to the environment the page uses and runs again. Only for that finding.
 * @returns The card.
 */
function FindingCard({
	finding,
	articles,
	onSwitch,
}: {
	finding: Finding;
	articles: Article[];
	onSwitch: (() => void) | null;
}) {
	const styles = SEVERITY_STYLES[finding.severity];
	const hidden = finding.evidence.length - MAX_EVIDENCE;

	return (
		<li className={`rounded-lg p-3 ${styles.card}`}>
			<p className={`text-xs font-semibold ${styles.label}`}>{SEVERITY_LABELS[finding.severity]}</p>
			<h3 className='text-base font-semibold text-balance'>{finding.title}</h3>
			<p className='mt-1 text-muted'>{finding.why}</p>

			<ul className='mt-2 flex flex-col gap-1 font-mono text-xs wrap-anywhere'>
				{finding.evidence.slice(0, MAX_EVIDENCE).map((item) => (
					<li
						key={item}
						className='rounded bg-white px-2 py-1'>
						{item}
					</li>
				))}
				{hidden > 0 && <li className='px-2 text-muted'>and {hidden} more in the timeline</li>}
			</ul>

			{onSwitch && (
				<button
					type='button'
					onClick={onSwitch}
					className='mt-3 rounded-md border border-action bg-white px-3 py-1.5 font-semibold text-action hover:bg-good-wash'>
					Switch and run again
				</button>
			)}

			{articles.length > 0 && (
				<ul className='mt-3 flex flex-col gap-2'>
					{articles.map(({ url, title, summary }) => (
						<li
							key={url}
							className='flex gap-2'>
							<span className='mt-0.5 text-action'>
								<ArticleIcon />
							</span>
							<div>
								<a
									href={url}
									target='_blank'
									rel='noreferrer'
									className='font-medium text-action underline underline-offset-2 hover:text-action-strong'>
									{title}
								</a>
								<p className='text-xs text-muted'>{summary}</p>
							</div>
						</li>
					))}
				</ul>
			)}
		</li>
	);
}

/**
 * Shows the verdict, then every step from the embed code to a visible widget, with the findings at the step where
 * they happen.
 *
 * @param props.headline - Verdict or progress.
 * @param props.path - Outcome of each step.
 * @param props.findings - Findings of the last run, empty while there are none.
 * @param props.state - Whether nothing has run, a check is running, or the results are in.
 * @param props.pageEnvironment - Environment the page uses, when known.
 * @param props.onSwitch - Runs again on another environment.
 * @returns The findings view.
 */
export default function Findings({
	headline,
	path,
	findings,
	state,
	pageEnvironment,
	onSwitch,
}: {
	headline: Headline;
	path: StageCheck[];
	findings: Finding[];
	state: 'idle' | 'running' | 'done';
	pageEnvironment: TawkEnvironment | null;
	onSwitch: (environment: TawkEnvironment) => void;
}) {
	const steps = path.map((check) => ({
		check,
		findings: findings.filter((finding) => FINDING_STAGES[finding.id] === check.stage),
	}));
	const articles = recommendArticles(steps.flatMap((step) => step.findings));
	const waitingFor = state === 'running' ? path.findIndex((check) => check.status === 'unknown') : -1;

	return (
		<div className='flex flex-col gap-5'>
			<div
				role='status'
				className={`rounded-xl px-4 py-3.5 ${HEADLINE_STYLES[headline.tone]}`}>
				<h2 className='text-lg leading-6 font-semibold text-balance'>{headline.title}</h2>
				<p className='mt-0.5 text-muted wrap-anywhere'>{headline.detail}</p>
			</div>

			<ol aria-label='Load path'>
				{steps.map(({ check, findings: found }, index) => {
					const mark = MARKS[markFor(check, found, index === waitingFor)];
					const isLast = index === steps.length - 1;

					return (
						<li
							key={check.stage}
							className='relative grid grid-cols-[1.25rem_1fr] gap-x-3 pb-4 last:pb-0'>
							{!isLast && (
								<span
									aria-hidden='true'
									className={`absolute top-5 bottom-0 left-2.25 border-l-2 ${check.status === 'pass' ? 'border-brand' : 'border-dashed border-line'}`}
								/>
							)}
							<span
								className={`flex size-5 items-center justify-center rounded-full *:size-3.5 ${mark.style}`}>
								{mark.icon}
							</span>
							<div className='min-w-0'>
								<p className='flex flex-wrap items-baseline justify-between gap-x-3'>
									<span className='font-semibold'>{STAGES[check.stage]}</span>
									{state !== 'idle' && (
										<span className='text-xs text-muted wrap-anywhere'>
											<span className='sr-only'>{mark.name}. </span>
											{check.detail}
										</span>
									)}
								</p>
								{found.length > 0 && (
									<ul className='mt-2 flex flex-col gap-2'>
										{found.map((finding) => (
											<FindingCard
												key={finding.id + finding.title}
												finding={finding}
												articles={articles.get(finding) ?? []}
												onSwitch={
													finding.id === 'environment-mismatch' && pageEnvironment ?
														() => onSwitch(pageEnvironment)
													:	null
												}
											/>
										))}
									</ul>
								)}
							</div>
						</li>
					);
				})}
			</ol>
		</div>
	);
}
