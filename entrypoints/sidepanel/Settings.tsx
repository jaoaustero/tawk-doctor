import type { SettingsResult, VisibilityRule } from '@/src/diagnosis/types';

/**
 * Formats one visibility rule as readable text.
 *
 * @param rule - Visibility rule from settings.
 * @returns Text such as "on" or "off, offline on".
 */
function describeRule(rule: VisibilityRule): string {
	const shown =
		rule.show === undefined ? 'not set'
		: rule.show ? 'on'
		: 'off';
	const offline = rule.showWhenOffline ? ', shown when offline' : '';

	return `${shown}${offline}`;
}

/**
 * Renders the widget settings that the rules read.
 *
 * @param props.settings - Result of loading settings for the tab.
 * @returns A summary table of visibility, schedule and consent.
 */
export default function Settings({ settings }: { settings: SettingsResult | undefined }) {
	if (!settings) {
		return <p className='text-slate-500'>Run diagnosis to load the widget settings.</p>;
	}

	if (settings.status !== 'ok') {
		return (
			<p className='text-slate-700'>
				{settings.status === 'error' ? `Could not load settings: ${settings.error}` : settings.reason}
			</p>
		);
	}

	const { visibility, scheduler, consentConfigured, settingsVersion } = settings.settings;
	const rows = [
		['Settings version', settingsVersion],
		['Visible on all devices', describeRule(visibility.all)],
		['Desktop', describeRule(visibility.desktop)],
		['Mobile', describeRule(visibility.mobile)],
		['Schedule', scheduler.enabled ? `on, ${scheduler.slots.length} slot(s)` : 'off'],
		['Consent form configured', consentConfigured ? 'yes' : 'no'],
	];

	return (
		<dl className='grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs'>
			{rows.map(([label, value]) => (
				<div
					key={label}
					className='contents'>
					<dt className='text-slate-500'>{label}</dt>
					<dd className='font-medium text-slate-800'>{value}</dd>
				</div>
			))}
		</dl>
	);
}
