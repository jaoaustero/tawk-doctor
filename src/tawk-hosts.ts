const TAWK_DOMAINS = ['tawk.to', 'tawk.link', 'tawkto.link'];

/**
 * Checks whether a URL points at a Tawk.to host.
 *
 * @param url - Absolute or relative URL to check.
 * @returns True when the hostname is a Tawk domain or one of its subdomains.
 */
export function isTawkUrl(url: string): boolean {
	try {
		const { hostname } = new URL(url);

		return TAWK_DOMAINS.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
	} catch {
		return false;
	}
}
