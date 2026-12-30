import { removalReason } from '@/src/socket-frames';

describe('removalReason', () => {
	it('Should recognize the messages that remove the widget', () => {
		expect(removalReason('42["remoteDisconnect",{"msg":"BANNED"}]')).toBe('visitor-banned');
		expect(removalReason('42["pageDisable"]')).toBe('property-disabled');
	});

	it('Should ignore other disconnects and chat messages', () => {
		expect(removalReason('42["remoteDisconnect",{"msg":"RECONNECT"}]')).toBeNull();
		expect(removalReason('42["visitorChatMessage",{"m":"Am I BANNED?"}]')).toBeNull();
		expect(removalReason('42["visitorChatMessage",{"m":"What is pageDisable?"}]')).toBeNull();
	});
});
