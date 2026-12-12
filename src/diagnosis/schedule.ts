import type { ScheduleSlot } from '@/src/diagnosis/types';

/** Timezone offset of the account, in milliseconds east of UTC. */
export interface AccountTimezone {
	tzo: number;
}

/**
 * Returns weekday and minute of day in the account timezone, or the browser timezone.
 *
 * @param now - Current time.
 * @param timezone - Account timezone from the session, if captured.
 * @returns The day of week (0 = Sunday) and minutes from midnight.
 */
export function clockAt(now: Date, timezone?: AccountTimezone): { day: number; minutes: number } {
	const offset = timezone ? timezone.tzo : -now.getTimezoneOffset() * 60000;
	const shifted = new Date(now.getTime() + offset);

	return { day: shifted.getUTCDay(), minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes() };
}

/**
 * Checks whether the current time is outside the schedule. No slots means always outside.
 *
 * @param slots - Weekly schedule slots.
 * @param now - Current time.
 * @param timezone - Account timezone, if known.
 * @returns True when the current time is not inside any slot.
 */
export function isOutsideSchedule(slots: ScheduleSlot[], now: Date, timezone?: AccountTimezone): boolean {
	if (slots.length === 0) return true;

	const { day, minutes } = clockAt(now, timezone);

	return !slots.some((slot) => slot.day === day && minutes >= slot.start && minutes < slot.end);
}
