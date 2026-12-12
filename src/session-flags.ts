import type { SessionFlags, TimelineEvent } from '@/src/types';

/**
 * Keeps only the non-identifying fields the rules need from a session start response.
 *
 * @param body - Parsed JSON body of /v1/session/start.
 * @returns The flags, or null when the body has no data object.
 */
export function pickSessionFlags(body: unknown): SessionFlags | null {
	if (typeof body !== 'object' || body === null) return null;

	const data = (body as { data?: unknown }).data;

	if (typeof data !== 'object' || data === null) return null;

	const record = data as Record<string, unknown>;
	const wstz = record.wstz as Record<string, unknown> | undefined;
	const tzo =
		typeof wstz?.tzo === 'number' ? wstz.tzo
		: typeof wstz?.offset === 'number' ? wstz.offset
		: undefined;
	const utc = typeof wstz?.utc === 'number' ? wstz.utc : undefined;

	return {
		agentStatus: typeof record.ast === 'string' ? record.ast : undefined,
		consentRequired: typeof record.rcf === 'boolean' ? record.rcf : undefined,
		timezone: tzo !== undefined && utc !== undefined ? { tzo, utc } : undefined,
	};
}

/**
 * Finds the most recent session flags captured for a tab.
 *
 * @param events - Tab timeline, oldest first.
 * @returns The latest flags, or null when no session start was captured.
 */
export function latestSessionFlags(events: TimelineEvent[]): SessionFlags | null {
	for (let i = events.length - 1; i >= 0; i--) {
		if (events[i].kind === 'session-start' && events[i].flags) return events[i].flags ?? null;
	}

	return null;
}
