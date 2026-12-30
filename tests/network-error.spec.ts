import { isAbortError, isBlockError, isNetworkError, isTrackingError } from '@/src/network-error';

describe('isNetworkError', () => {
	it('Should know the codes of Chrome and Firefox', () => {
		expect(isNetworkError('net::ERR_FAILED')).toBe(true);
		expect(isNetworkError('NS_ERROR_UNKNOWN_HOST')).toBe(true);
		expect(isNetworkError('connect-src')).toBe(false);
		expect(isNetworkError(undefined)).toBe(false);
	});
});

describe('isAbortError', () => {
	it('Should tell a cancelled request from a blocked one', () => {
		expect(isAbortError('net::ERR_ABORTED')).toBe(true);
		expect(isAbortError('NS_BINDING_ABORTED')).toBe(true);
		expect(isAbortError('Error code 2152398850')).toBe(true);
		expect(isAbortError('NS_ERROR_ABORT')).toBe(false);
	});
});

describe('isBlockError', () => {
	it('Should count what an extension, a policy or the browser stopped', () => {
		expect(isBlockError('net::ERR_BLOCKED_BY_CLIENT')).toBe(true);
		expect(isBlockError('NS_ERROR_ABORT')).toBe(true);
		expect(isBlockError('NS_ERROR_TRACKING_URI')).toBe(true);
		expect(isBlockError('NS_ERROR_NET_RESET')).toBe(false);
		expect(isBlockError('NS_ERROR_MALFORMED_URI')).toBe(false);
	});
});

describe('isTrackingError', () => {
	it('Should count only tracking protection', () => {
		expect(isTrackingError('NS_ERROR_SOCIALTRACKING_URI')).toBe(true);
		expect(isTrackingError('NS_ERROR_ABORT')).toBe(false);
	});
});
