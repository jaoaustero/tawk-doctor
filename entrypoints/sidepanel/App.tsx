import { useState } from 'react';
import CopyButton from '@/entrypoints/sidepanel/CopyButton';
import Findings, { type Headline } from '@/entrypoints/sidepanel/Findings';
import { useActiveTab, useCopy, usePageIdentity, useSessionValue } from '@/entrypoints/sidepanel/hooks';
import Segmented from '@/entrypoints/sidepanel/Segmented';
import Settings from '@/entrypoints/sidepanel/Settings';
import Timeline from '@/entrypoints/sidepanel/Timeline';
import { buildLoadPath } from '@/src/diagnosis/load-path';
import type { DiagnosisReport } from '@/src/diagnosis/types';
import { eventsForEnvironment } from '@/src/event-log';
import { reportKey, timelineKey } from '@/src/event-store';
import { markdownToHtml } from '@/src/markdown-html';
import { buildMarkdownReport } from '@/src/report';
import { ENVIRONMENTS, type TawkEnvironment } from '@/src/tawk-hosts';
import type { ClearRequest, DiagnoseRequest, TimelineEvent } from '@/src/types';
import { verdictOf } from '@/src/verdict';

const VIEWS = ['findings', 'settings', 'timeline'] as const;

type View = (typeof VIEWS)[number];

const ENVIRONMENT_OPTIONS = (['staging', 'production'] as const).map((value) => ({
	value,
	label: ENVIRONMENTS[value].label,
}));

const SHARE_LABELS = {
	idle: 'Share report',
	copied: 'Copied, ready to paste in Slack',
	failed: 'Copy failed, try again',
};

/**
 * Keeps Firefox from stopping the background script during a check. It does so after 30 seconds without an event, even
 * while an answer is pending, and a slow page can take that long to load.
 *
 * @returns Function that ends it.
 */
function keepBackgroundAwake(): () => void {
	const timer = setInterval(() => void chrome.runtime.sendMessage({ type: 'tawk-doctor:awake' }), 10_000);

	return () => clearInterval(timer);
}

/**
 * Reads the host of a page the extension can check.
 *
 * @param tab - Tab to read. A tab that opens a link has no address yet, only a pending one.
 * @returns The host, the word "Local file", or null for the browser's own pages.
 */
function siteOf(tab: chrome.tabs.Tab | null): string | null {
	const url = tab?.url || tab?.pendingUrl;

	if (!url || !URL.canParse(url)) return null;

	const { protocol, host } = new URL(url);

	if (protocol === 'file:') return 'Local file';

	return protocol === 'http:' || protocol === 'https:' ? host : null;
}

/**
 * Side panel: runs a diagnosis for the active tab, and shows and shares what it found.
 *
 * @returns The side panel.
 */
export default function App() {
	const tab = useActiveTab();
	const tabId = tab?.id ?? -1;
	const site = siteOf(tab);
	const siteKey = `${tabId} ${site}`;

	const capturedEvents = useSessionValue<TimelineEvent[]>(timelineKey(tabId)) ?? [];
	const lastReport = useSessionValue<DiagnosisReport>(reportKey(tabId));
	const pageIdentity = usePageIdentity(tab, siteKey, capturedEvents.length > 0);

	const [choice, setChoice] = useState<{ siteKey: string; environment: TawkEnvironment }>();
	const [reloadFirst, setReloadFirst] = useState(true);
	const [runningTabs, setRunningTabs] = useState<number[]>([]);
	const [view, setView] = useState<View>('findings');
	const [shareState, share] = useCopy();

	// The page decides the environment until the user picks one for this site.
	const environment = choice?.siteKey === siteKey ? choice.environment : (pageIdentity?.environment ?? 'production');
	const events = eventsForEnvironment(capturedEvents, environment);
	const report = lastReport?.environment === environment ? lastReport : undefined;
	const results = report && !('error' in report) ? report : undefined;
	const identity = results?.snapshot ?? pageIdentity;
	const isRunning = runningTabs.includes(tabId);

	const run = (target: TawkEnvironment) => {
		const request: DiagnoseRequest = { type: 'tawk-doctor:diagnose', tabId, environment: target, reloadFirst };

		// Keeps the results on screen if the page turns out to use the other environment.
		setChoice({ siteKey, environment: target });
		setView('findings');
		setRunningTabs((tabs) => [...tabs, tabId]);

		const stopKeepingAwake = import.meta.env.FIREFOX ? keepBackgroundAwake() : undefined;

		void chrome.runtime.sendMessage(request).finally(() => {
			stopKeepingAwake?.();
			setRunningTabs((tabs) => tabs.filter((id) => id !== tabId));
		});
	};

	const clear = () => {
		const request: ClearRequest = { type: 'tawk-doctor:clear', tabId };

		void chrome.runtime.sendMessage(request);
	};

	const shareReport = () => {
		if (!report) return;

		// Calls made after the check would contradict its findings.
		const checkedEvents = events.filter((event) => event.time <= report.generatedAt);
		const markdown = buildMarkdownReport(report, checkedEvents);

		share(markdown, markdownToHtml(markdown));
	};

	const headline = ((): Headline => {
		if (isRunning) {
			return {
				tone: 'neutral',
				title: tab?.status === 'loading' ? 'Reloading the page' : 'Watching the widget start',
				detail: `${events.length} Tawk call${events.length === 1 ? '' : 's'} captured`,
			};
		}
		if (report) return verdictOf(report);

		return {
			tone: 'neutral',
			title: 'Ready to check',
			detail: 'Follows the widget from its embed code to the page, and shows where it stops.',
		};
	})();

	const counts: Record<View, number> = {
		findings: results?.findings.length ?? 0,
		settings: 0,
		timeline: events.length,
	};

	if (tab && site === null) {
		return (
			<main className='p-4 font-sans text-sm text-ink'>
				<h1 className='sr-only'>Tawk Doctor</h1>
				<p className='text-muted'>
					{import.meta.env.FIREFOX ? 'Firefox' : 'Chrome'} does not let extensions read this page. Open the
					site that has the widget, then check it from here.
				</p>
			</main>
		);
	}

	return (
		<main className='flex min-h-screen flex-col bg-white font-sans text-sm text-ink'>
			<header className='flex flex-col gap-3 px-4 pt-4 pb-2'>
				{/* Chrome shows the extension's name and icon above the panel. */}
				<h1 className='sr-only'>Tawk Doctor</h1>

				<section
					aria-label='This page'
					className='rounded-xl border border-line px-3 py-2.5'>
					<p className='truncate text-base font-semibold'>{site}</p>
					{identity?.propertyId || identity?.widgetId ?
						<dl className='mt-1 grid grid-cols-[auto_1fr] items-center gap-x-2'>
							{(['property', 'widget'] as const).map((name) => {
								const id = identity[`${name}Id`];

								return (
									<div
										key={name}
										className='contents'>
										<dt className='text-xs text-muted capitalize'>{name} ID</dt>
										<dd className='flex min-w-0'>
											{id ?
												<CopyButton
													name={`${name} ID`}
													text={id}
												/>
											:	<span className='px-1.5 py-1 text-xs'>Missing</span>}
										</dd>
									</div>
								);
							})}
						</dl>
					:	<p className='mt-1 text-xs text-muted'>
							{tab?.status === 'loading' ? 'Loading the page' : 'No Tawk widget found on this page'}
						</p>
					}
				</section>

				<div className='flex flex-wrap items-center justify-between gap-x-3 gap-y-2'>
					<Segmented
						legend='Environment to check'
						options={ENVIRONMENT_OPTIONS}
						value={environment}
						onChange={(value) => setChoice({ siteKey, environment: value })}
						disabled={isRunning}
					/>
					<label className='flex items-center gap-2 text-muted'>
						<input
							type='checkbox'
							checked={reloadFirst}
							onChange={(event) => setReloadFirst(event.target.checked)}
							className='size-4 accent-action'
						/>
						Reload page first
					</label>
				</div>

				<div className='flex gap-2'>
					<button
						type='button'
						onClick={() => run(environment)}
						disabled={isRunning || !tab}
						className='flex-1 rounded-lg bg-action px-4 py-2 text-base font-semibold text-white hover:bg-action-strong disabled:opacity-60'>
						{isRunning ? 'Checking…' : 'Run diagnosis'}
					</button>
					<button
						type='button'
						onClick={clear}
						disabled={isRunning || (!lastReport && capturedEvents.length === 0)}
						className='rounded-lg border border-line px-4 py-2 text-base font-semibold hover:bg-wash disabled:text-muted disabled:opacity-60'>
						Clear
					</button>
				</div>
			</header>

			<div
				role='tablist'
				aria-label='Results'
				className='sticky top-0 z-10 flex gap-5 border-b border-line bg-white px-4'>
				{VIEWS.map((item, index) => (
					<button
						key={item}
						id={`tab-${item}`}
						type='button'
						role='tab'
						aria-selected={view === item}
						aria-controls='results'
						tabIndex={view === item ? 0 : -1}
						onClick={() => setView(item)}
						onKeyDown={(event) => {
							const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];

							if (step === undefined) return;

							const next = VIEWS[(index + step + VIEWS.length) % VIEWS.length];

							setView(next);
							document.getElementById(`tab-${next}`)?.focus();
						}}
						className='-mb-px border-b-2 border-transparent py-2.5 font-medium text-muted capitalize hover:text-ink aria-selected:border-action aria-selected:text-ink'>
						{item}
						{counts[item] > 0 && (
							<span className='ml-1.5 rounded-full bg-wash px-1.5 py-0.5 text-xs'>{counts[item]}</span>
						)}
					</button>
				))}
			</div>

			<div
				id='results'
				role='tabpanel'
				aria-labelledby={`tab-${view}`}
				className='flex-1 px-4 py-4'>
				{view === 'findings' && (
					<Findings
						headline={headline}
						path={isRunning || !results ? buildLoadPath({ events: isRunning ? events : [] }) : results.path}
						findings={isRunning || !results ? [] : results.findings}
						state={
							isRunning ? 'running'
							: results ?
								'done'
							:	'idle'
						}
						pageEnvironment={identity?.environment ?? null}
						onSwitch={run}
					/>
				)}
				{view === 'settings' && <Settings settings={results?.settings} />}
				{view === 'timeline' && <Timeline events={events} />}
			</div>

			{report && !isRunning && (
				<footer className='sticky bottom-0 border-t border-line bg-white px-4 py-3'>
					<button
						type='button'
						onClick={shareReport}
						className='w-full rounded-lg border border-action px-4 py-2 text-base font-semibold text-action hover:bg-good-wash'>
						{SHARE_LABELS[shareState]}
					</button>
					<span
						role='status'
						className='sr-only'>
						{shareState !== 'idle' && SHARE_LABELS[shareState]}
					</span>
				</footer>
			)}
		</main>
	);
}
