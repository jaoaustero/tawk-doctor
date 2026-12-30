/** Query parameters that carry session or visitor identifiers, such as `k`, `tkn`, `$_tawk_sk` and `visitorSessionId`. */
const SECRET_PARAMS = /(^|_)(k|sk|tk|tkn|uid|vid)$|session|token|uuid|visitor/i;

/**
 * Removes identifiers from a URL, including those embedded in free text.
 *
 * @param text - URL or text that may contain one.
 * @returns The text with secret query values replaced.
 */
export function redact(text: string): string {
	return text.replace(/([?&])([^=&\s]+)=([^&\s]*)/g, (match, sep: string, key: string) =>
		SECRET_PARAMS.test(key) ? `${sep}${key}=[redacted]` : match,
	);
}
