import { CheckIcon, CopyIcon, CrossIcon } from '@/entrypoints/sidepanel/icons';
import { useCopy } from '@/entrypoints/sidepanel/hooks';

const ANNOUNCEMENTS = { idle: '', copied: 'Copied', failed: 'Copy failed' };

/**
 * Shows a value that is copied with one click.
 *
 * @param props.name - What the value is, for the tooltip and screen readers.
 * @param props.text - Text to copy.
 * @param props.children - What to show, the text itself by default.
 * @returns The button.
 */
export default function CopyButton({ name, text, children }: { name: string; text: string; children?: string }) {
	const [state, copy] = useCopy();

	return (
		<>
			<button
				type='button'
				title={`Copy ${name}`}
				onClick={() => copy(text)}
				className='inline-flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-muted hover:bg-wash hover:text-ink'>
				<span className={children ? 'text-xs font-medium' : 'truncate font-mono text-xs text-ink'}>
					{children ?? text}
				</span>
				{state === 'copied' ?
					<CheckIcon />
				: state === 'failed' ?
					<CrossIcon />
				:	<CopyIcon />}
			</button>
			<span
				role='status'
				className='sr-only'>
				{ANNOUNCEMENTS[state]}
			</span>
		</>
	);
}
