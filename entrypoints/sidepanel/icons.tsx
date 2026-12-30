import type { ReactNode } from 'react';

/**
 * Draws a decorative 16 px line icon in the current text color.
 *
 * @param props.children - Icon paths.
 * @returns The icon, hidden from screen readers.
 */
function Icon({ children }: { children: ReactNode }) {
	return (
		<svg
			viewBox='0 0 16 16'
			className='size-4 shrink-0 fill-none stroke-current'
			strokeWidth='1.75'
			strokeLinecap='round'
			strokeLinejoin='round'
			aria-hidden='true'>
			{children}
		</svg>
	);
}

/** Check mark, for a step that passed or text that was copied. */
export const CheckIcon = () => (
	<Icon>
		<path d='m3.5 8.5 3 3 6-7' />
	</Icon>
);

/** Cross, for a step that failed. */
export const CrossIcon = () => (
	<Icon>
		<path d='m4.5 4.5 7 7m0-7-7 7' />
	</Icon>
);

/** Exclamation mark, for a step that passed with a warning. */
export const AlertIcon = () => (
	<Icon>
		<path d='M8 3.5v5.25M8 12.4v.1' />
	</Icon>
);

/** Two sheets, for copying. */
export const CopyIcon = () => (
	<Icon>
		<rect
			x='5.5'
			y='5.5'
			width='8'
			height='8'
			rx='1.5'
		/>
		<path d='M10.5 5.5v-2a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2' />
	</Icon>
);

/** Open book, for a Help Center article. */
export const ArticleIcon = () => (
	<Icon>
		<path d='M8 4.2C6.6 3.2 4.6 3 2.5 3v9.2c2.1 0 4.1.2 5.5 1.2 1.4-1 3.4-1.2 5.5-1.2V3c-2.1 0-4.1.2-5.5 1.2Zm0 0v9.2' />
	</Icon>
);
