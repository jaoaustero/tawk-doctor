import type { Rule } from '@/src/diagnosis/types';
import { isOutsideSchedule } from '@/src/diagnosis/schedule';
import { latestSessionFlags } from '@/src/session-flags';

/**
 * Reports an enabled schedule that is closed right now, or has no hours set.
 *
 * @param ctx - Rule context.
 * @returns A finding when the schedule keeps the widget offline.
 */
export const outsideSchedule: Rule = ({ events, settings }) => {
	if (settings.status !== 'ok' || !settings.settings.scheduler.enabled) return [];

	const { slots } = settings.settings.scheduler;
	const timezone = latestSessionFlags(events)?.timezone;

	if (slots.length === 0) {
		return [
			{
				id: 'outside-schedule',
				severity: 'warn',
				title: 'The schedule is on but has no hours',
				why: 'Without hours, the schedule keeps the page offline all the time.',
				evidence: ['scheduler.enabled: true', 'slots: 0'],
			},
		];
	}

	if (!isOutsideSchedule(slots, new Date(), timezone)) return [];

	return [
		{
			id: 'outside-schedule',
			severity: 'warn',
			title: 'The schedule has the widget offline right now',
			why: 'The current time is outside the hours set in the Widget Scheduler.',
			evidence: [`slots: ${slots.length}`, `clock: ${timezone ? 'account timezone' : 'browser timezone'}`],
		},
	];
};
