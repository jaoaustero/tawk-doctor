/** Why Tawk told a connected widget to remove itself. */
export type RemovalReason = 'visitor-banned' | 'property-disabled';

/**
 * Looks for the two socket messages that make the widget remove itself. Nothing else in a frame is read or kept,
 * because frames carry chat messages.
 *
 * @param frame - Text of one incoming socket frame.
 * @returns The reason, or null for every other frame.
 */
export function removalReason(frame: string): RemovalReason | null {
	if (frame.includes('pageDisable')) return 'property-disabled';
	if (frame.includes('remoteDisconnect') && frame.includes('BANNED')) return 'visitor-banned';

	return null;
}
