/** Error code the widget retries on. It gives up at once on every other code. */
const RETRIED_CODE = 'InternalServerError';

/** Error that Tawk's API puts in a response body, as `{ ok: false, error: { code, message } }`. */
export interface ServerError {
	/** `failed` when Tawk's server broke, `refused` when it turned the property, widget or visitor down. */
	reason: 'failed' | 'refused';
	/** Code and message, as sent by the server. */
	text: string;
}

/**
 * Reads the error from a Tawk API response body.
 *
 * @param body - Parsed JSON body.
 * @returns The error, or null when the body reports none.
 */
export function pickServerError(body: unknown): ServerError | null {
	if (typeof body !== 'object' || body === null) return null;

	const error = (body as { error?: unknown }).error;

	if (typeof error !== 'object' || error === null) return null;

	const { code, message } = error as { code?: unknown; message?: unknown };
	const text = [code, message].filter((part) => typeof part === 'string' && part !== '').join(': ');

	return { reason: code === RETRIED_CODE ? 'failed' : 'refused', text: text || 'Unknown error' };
}
