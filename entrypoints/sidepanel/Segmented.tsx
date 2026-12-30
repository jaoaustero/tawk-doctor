import { useId } from 'react';

/** One choice of a segmented control. */
export interface SegmentedOption<T extends string> {
	value: T;
	label: string;
}

/**
 * Lets the user pick one of a few options. Built on radio buttons, so arrow keys and screen readers work.
 *
 * @param props.legend - Name of the choice, for screen readers.
 * @param props.options - Options, in order.
 * @param props.value - Selected option.
 * @param props.onChange - Called with the option the user picks.
 * @param props.disabled - Whether the choice is locked.
 * @returns The control.
 */
export default function Segmented<T extends string>({
	legend,
	options,
	value,
	onChange,
	disabled = false,
}: {
	legend: string;
	options: SegmentedOption<T>[];
	value: T;
	onChange: (value: T) => void;
	disabled?: boolean;
}) {
	const name = useId();

	return (
		<fieldset
			disabled={disabled}
			className='flex rounded-lg bg-wash p-0.5 ring-1 ring-line ring-inset disabled:opacity-60'>
			<legend className='sr-only'>{legend}</legend>
			{options.map((option) => (
				<label
					key={option.value}
					className='flex-1 cursor-pointer rounded-md px-2.5 py-1 text-center text-xs font-medium whitespace-nowrap text-muted has-checked:bg-white has-checked:text-ink has-checked:shadow-sm has-checked:ring-1 has-checked:ring-line has-focus-visible:outline-2 has-focus-visible:outline-action'>
					<input
						type='radio'
						name={name}
						value={option.value}
						checked={option.value === value}
						onChange={() => onChange(option.value)}
						className='sr-only'
					/>
					{option.label}
				</label>
			))}
		</fieldset>
	);
}
