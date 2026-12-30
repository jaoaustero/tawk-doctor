import { type ReactNode, useEffect, useState } from 'react';
import { giveConsent, hasConsent } from '@/src/consent';

const FACTS = [
	{
		title: 'What it reads',
		text: 'On the pages you open: the page address, requests and the live connection to Tawk.to and how they end, the widget’s IDs, settings and position, and console errors that mention Tawk.',
	},
	{
		title: 'What it is for',
		text: 'Only to find out why the chat widget is missing or hidden, and to show it to you in this panel.',
	},
	{
		title: 'Where it goes',
		text: 'Nowhere. It stays in this browser until the page changes, you press Clear or the browser closes. A report leaves only when you copy and paste it yourself.',
	},
];

/**
 * Explains what the extension reads and waits for the user to agree before the panel opens.
 *
 * @param props - Component props.
 * @param props.children - Panel to show once the user agreed.
 * @returns The explanation or the panel, and nothing until the stored answer is known.
 */
export default function ConsentGate({ children }: { children: ReactNode }) {
	const [isAccepted, setAccepted] = useState<boolean>();

	useEffect(() => {
		void hasConsent().then(setAccepted);
	}, []);

	if (isAccepted === undefined) return null;
	if (isAccepted) return children;

	return (
		<main className='flex flex-col gap-4 bg-white p-4 font-sans text-sm text-ink'>
			<h1 className='text-base font-semibold'>Before Tawk Doctor starts</h1>
			<dl className='flex flex-col gap-3 rounded-xl border border-line px-3 py-3'>
				{FACTS.map(({ title, text }) => (
					<div key={title}>
						<dt className='font-semibold'>{title}</dt>
						<dd className='mt-0.5 text-muted'>{text}</dd>
					</div>
				))}
			</dl>
			<p className='text-muted'>Nothing is recorded until you agree. To stop later, remove the extension.</p>
			<button
				type='button'
				onClick={() => void giveConsent().then(() => setAccepted(true))}
				className='rounded-lg bg-action px-4 py-2 text-base font-semibold text-white hover:bg-action-strong'>
				Agree and continue
			</button>
		</main>
	);
}
