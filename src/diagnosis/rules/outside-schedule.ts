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
				title: 'Schedule is on but has no hours set',
				why: 'With no slots the scheduler keeps the page offline at all times.',
				evidence: ['scheduler.enabled: true', 'slots: 0'],
				kbTags: ['schedule'],
			},
		];
	}

	if (!isOutsideSchedule(slots, new Date(), timezone)) return [];

	return [
		{
			id: 'outside-schedule',
			severity: 'warn',
			title: 'Outside scheduled hours, so the widget shows as offline',
			why: 'The schedule is enabled and the current time is not inside any slot.',
			evidence: [`slots: ${slots.length}`, `clock: ${timezone ? 'account timezone' : 'browser timezone'}`],
			kbTags: ['schedule'],
		},
	];
};
