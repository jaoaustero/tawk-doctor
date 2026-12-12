import { useEffect, useState } from 'react';
import Findings from '@/entrypoints/sidepanel/Findings';
import Settings from '@/entrypoints/sidepanel/Settings';
import Timeline from '@/entrypoints/sidepanel/Timeline';
import { timelineKey } from '@/src/event-store';
import type { DiagnosisReport } from '@/src/diagnosis/types';
import { buildMarkdownReport } from '@/src/report';
import type { DiagnoseRequest, TimelineEvent } from '@/src/types';

type View = 'findings' | 'settings' | 'timeline';

const VIEWS: { id: View; label: string }[] = [
	{ id: 'findings', label: 'Findings' },
	{ id: 'settings', label: 'Settings' },
	{ id: 'timeline', label: 'Timeline' },
];

/**
 * Checks whether a runtime response is a diagnosis report.
 *
 * @param value - Response from the background worker.
 * @returns True when the value looks like a report.
 */
function isReport(value: unknown): value is DiagnosisReport {
	return typeof value === 'object' && value !== null && Array.isArray((value as DiagnosisReport).checks);
}

/**
 * Side panel: runs diagnosis for the active tab and shows findings, settings or the raw timeline.
 *
 * @returns The side panel.
 */
export default function App() {
	const [tabId, setTabId] = useState<number | null>(null);
	const [events, setEvents] = useState<TimelineEvent[]>([]);
	const [report, setReport] = useState<DiagnosisReport | null>(null);
	const [running, setRunning] = useState(false);
	const [copied, setCopied] = useState(false);
	const [view, setView] = useState<View>('findings');

	useEffect(() => {
		const syncActiveTab = () => {
			void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
				setTabId(tab?.id ?? null);
				setReport(null);
			});
		};

		syncActiveTab();
		chrome.tabs.onActivated.addListener(syncActiveTab);

		return () => chrome.tabs.onActivated.removeListener(syncActiveTab);
	}, []);

	useEffect(() => {
		if (tabId === null) return;

		const key = timelineKey(tabId);

		void chrome.storage.session.get(key).then((stored) => {
			setEvents((stored[key] as TimelineEvent[] | undefined) ?? []);
		});

		const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
			if (area !== 'session' || !(key in changes)) return;

			setEvents((changes[key].newValue as TimelineEvent[] | undefined) ?? []);
		};

		chrome.storage.onChanged.addListener(onChanged);

		return () => chrome.storage.onChanged.removeListener(onChanged);
	}, [tabId]);

	const runDiagnosis = () => {
		if (tabId === null) return;

		setRunning(true);

		const request: DiagnoseRequest = { type: 'tawk-doctor:diagnose', tabId };

		void chrome.runtime.sendMessage(request).then((response: unknown) => {
			setRunning(false);
			setReport(isReport(response) ? response : null);
		});
	};

	const copyReport = () => {
		if (!report) return;

		void navigator.clipboard.writeText(buildMarkdownReport(report, events)).then(() => {
			setCopied(true);
			setTimeout(() => setCopied(false), 1500);
		});
	};

	const reloadAndCapture = () => {
		if (tabId !== null) void chrome.tabs.reload(tabId);
	};

	const clearTimeline = () => {
		if (tabId !== null) void chrome.storage.session.remove(timelineKey(tabId));
	};

	const tabClass = (active: boolean) =>
		`rounded px-3 py-1 ${active ? 'bg-slate-900 text-white' : 'border border-slate-300 hover:bg-slate-100'}`;

	return (
		<main className='flex min-h-screen flex-col gap-3 bg-white p-4 font-sans text-sm text-slate-800'>
			<header className='flex flex-col gap-2'>
				<div className='flex items-center justify-between'>
					<h1 className='text-base font-semibold'>Tawk Doctor</h1>
					<div className='flex gap-2'>
						<button
							type='button'
							onClick={runDiagnosis}
							disabled={tabId === null || running}
							className='rounded bg-slate-900 px-3 py-1 text-white hover:bg-slate-700 disabled:opacity-50'>
							{running ? 'Running…' : 'Run diagnosis'}
						</button>
						<button
							type='button'
							onClick={copyReport}
							disabled={!report}
							className='rounded border border-slate-300 px-3 py-1 hover:bg-slate-100 disabled:opacity-50'>
							{copied ? 'Copied' : 'Copy report'}
						</button>
					</div>
				</div>
				<div className='flex gap-2 text-xs'>
					<button
						type='button'
						onClick={reloadAndCapture}
						disabled={tabId === null}
						className='rounded border border-slate-300 px-2 py-1 hover:bg-slate-100 disabled:opacity-50'>
						Reload &amp; capture
					</button>
					<button
						type='button'
						onClick={clearTimeline}
						disabled={tabId === null}
						className='rounded border border-slate-300 px-2 py-1 hover:bg-slate-100 disabled:opacity-50'>
						Clear timeline
					</button>
				</div>
			</header>

			<nav
				className='flex gap-2 text-xs'
				aria-label='Views'>
				{VIEWS.map((item) => (
					<button
						key={item.id}
						type='button'
						aria-pressed={view === item.id}
						onClick={() => setView(item.id)}
						className={tabClass(view === item.id)}>
						{item.id === 'timeline' ? `${item.label} (${events.length})` : item.label}
					</button>
				))}
			</nav>

			{view === 'findings' &&
				(report ?
					<Findings report={report} />
				:	<p className='text-slate-500'>Press Run diagnosis to check this page.</p>)}
			{view === 'settings' && <Settings settings={report?.settings} />}
			{view === 'timeline' && <Timeline events={events} />}
		</main>
	);
}
