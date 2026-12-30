/** Codes Firefox gives a request that the page, or the user, cancelled. Its navigation events give the number instead. */
const FIREFOX_ABORTED = ['NS_BINDING_ABORTED', 'Error code 2152398850'];

/** Firefox's tracking protection, which each kind of tracker has its own code for. */
const FIREFOX_TRACKING = /^NS_ERROR_(TRACKING|FINGERPRINTING|CRYPTOMINING|SOCIALTRACKING|EMAILTRACKING)_URI$/;

/** Codes Firefox gives a request that an extension or a policy stopped. */
const FIREFOX_BLOCKED = ['NS_ERROR_ABORT', 'NS_ERROR_BLOCKED_BY_POLICY', 'NS_ERROR_CONTENT_BLOCKED'];

/**
 * Checks whether a text is a network error. Chrome writes `net::ERR_FAILED`, Firefox `NS_ERROR_FAILURE`.
 *
 * @param text - Detail of a captured event.
 * @returns True for the error codes of either browser.
 */
export function isNetworkError(text = ''): boolean {
	return /^(net::|NS_)/.test(text);
}

/**
 * Checks whether a request was cancelled by the page or the user, which tells nothing about Tawk.
 *
 * @param text - Error code.
 * @returns True for cancelled requests.
 */
export function isAbortError(text = ''): boolean {
	return text === 'net::ERR_ABORTED' || FIREFOX_ABORTED.includes(text);
}

/**
 * Checks whether Firefox's tracking protection stopped a request.
 *
 * @param text - Error code.
 * @returns True for the codes of tracking protection.
 */
export function isTrackingError(text = ''): boolean {
	return FIREFOX_TRACKING.test(text);
}

/**
 * Checks whether the browser, an extension or a policy stopped a request.
 *
 * @param text - Error code.
 * @returns True for blocked requests.
 */
export function isBlockError(text = ''): boolean {
	return /^net::.*BLOCKED/.test(text) || FIREFOX_BLOCKED.includes(text) || isTrackingError(text);
}
