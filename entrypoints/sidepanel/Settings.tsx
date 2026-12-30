import { useState } from 'react';
import CopyButton from '@/entrypoints/sidepanel/CopyButton';
import { describeSettings, groupSettings } from '@/src/diagnosis/settings';
import type { SettingsResult } from '@/src/diagnosis/types';

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/**
 * Turns a settings key into words, such as `maximized` or `agentDrivenStatus`.
 *
 * @param name - Key from the response.
 * @returns The name with spaces and a capital.
 */
function toWords(name: string): string {
	const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

	return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * Shows the widget-settings response: first what decides whether the widget shows, then every block.
 *
 * @param props.settings - Result of loading settings, or undefined before the first run.
 * @returns The settings view.
 */
export default function Settings({ settings }: { settings: SettingsResult | undefined }) {
	const [query, setQuery] = useState('');

	if (!settings) return <p className='text-muted'>Run diagnosis to load the settings of this widget.</p>;
	if (settings.status !== 'ok') return <p className='text-muted'>Settings were not loaded. {settings.reason}.</p>;

	const needle = query.trim().toLowerCase();
	const groups = groupSettings(settings.response)
		.map((group) => ({
			...group,
			rows: group.rows.filter((row) => `${group.name}.${row.join(' ')}`.toLowerCase().includes(needle)),
		}))
		.filter((group) => group.rows.length > 0);

	return (
		<div className='flex flex-col gap-4'>
			<dl className='grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 rounded-xl bg-wash px-4 py-3.5'>
				{describeSettings(settings.settings).map(([label, value]) => (
					<div
						key={label}
						className='contents'>
						<dt className='text-muted'>{label}</dt>
						<dd className='font-semibold wrap-anywhere'>{value}</dd>
					</div>
				))}
			</dl>

			<div className='flex items-center gap-2'>
				<input
					type='search'
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					placeholder='Find a setting'
					aria-label='Find a setting'
					className='min-w-0 flex-1 rounded-md border border-line px-2.5 py-1.5 placeholder:text-muted'
				/>
				<CopyButton
					name='all settings'
					text={JSON.stringify(settings.response, null, 2)}>
					Copy JSON
				</CopyButton>
			</div>

			<div className='divide-y divide-line border-y border-line'>
				{groups.map((group) => (
					<details
						key={group.name}
						open={needle !== '' || undefined}>
						<summary className='flex items-center justify-between py-2 font-semibold hover:text-action'>
							{toWords(group.name)}
							<span className='text-xs font-normal text-muted'>{group.rows.length}</span>
						</summary>
						<dl className='flex flex-col gap-1.5 pb-3 font-mono text-xs'>
							{group.rows.map(([path, value]) => (
								<div
									key={path}
									className='flex flex-wrap justify-between gap-x-4'>
									<dt className='text-muted wrap-anywhere'>{path}</dt>
									<dd className='flex items-center gap-1.5 wrap-anywhere'>
										{HEX_COLOR.test(value) && (
											<span
												aria-hidden='true'
												className='size-3 rounded-sm ring-1 ring-line'
												style={{ background: value }}
											/>
										)}
										{value}
									</dd>
								</div>
							))}
						</dl>
					</details>
				))}
				{groups.length === 0 && <p className='py-3 text-muted'>No setting matches “{query}”.</p>}
			</div>

			<p className='text-xs text-muted'>The online, offline, away and prechat states are left out.</p>
		</div>
	);
}
