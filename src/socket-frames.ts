/** Why Tawk told a connected widget to remove itself. */
export type RemovalReason = 'visitor-banned' | 'property-disabled';

/** Characters in which a frame names its event. Chat text comes later, and may contain the same words. */
const EVENT_NAME_LENGTH = 24;

/**
 * Looks for the two socket messages that make the widget remove itself. Nothing else in a frame is read or kept,
 * because frames carry chat messages.
 *
 * @param frame - Text of one incoming socket frame.
 * @returns The reason, or null for every other frame.
 */
export function removalReason(frame: string): RemovalReason | null {
	const start = frame.slice(0, EVENT_NAME_LENGTH);

	if (start.includes('pageDisable')) return 'property-disabled';
	if (start.includes('remoteDisconnect') && frame.includes('BANNED')) return 'visitor-banned';

	return null;
}
