/** Tawk deployment a page loads its widget from. */
export type TawkEnvironment = 'staging' | 'production';

/** Hosts of each deployment, taken from the `.env.*` files of tawk-messenger. The first domain serves the embed. */
export const ENVIRONMENTS: Record<TawkEnvironment, { label: string; domains: string[]; visitorApi: string }> = {
	staging: { label: 'Staging', domains: ['talk.lv', 'tawkto.link'], visitorApi: 'https://va.talk.lv' },
	production: { label: 'Production', domains: ['tawk.to', 'tawk.link'], visitorApi: 'https://va.tawk.to' },
};

const EMBED_HOSTS = Object.values(ENVIRONMENTS)
	.map(({ domains }) => `embed.${domains[0]}`.replaceAll('.', '\\.'))
	.join('|');

/** Finds the snippet's script URL in text, capturing the property and widget ids. `/_s/` holds the widget build. */
export const EMBED_URL_PATTERN = `https?://(?:${EMBED_HOSTS})/(?!_s/)([\\w-]+)/([\\w-]+)`;

/** URL patterns covering every Tawk host, over HTTP and WebSocket. */
export const TAWK_URL_FILTERS = Object.values(ENVIRONMENTS)
	.flatMap(({ domains }) => domains)
	.flatMap((domain) => ['*', 'ws', 'wss'].map((scheme) => `${scheme}://*.${domain}/*`));

/**
 * Checks whether a value names a Tawk environment.
 *
 * @param value - Value to check.
 * @returns True for `staging` and `production`.
 */
export function isTawkEnvironment(value: unknown): value is TawkEnvironment {
	return value === 'staging' || value === 'production';
}

/**
 * Finds the Tawk environment that serves a URL.
 *
 * @param url - Absolute or relative URL to check.
 * @returns The environment, or null when the host is not a Tawk domain or one of its subdomains.
 */
export function environmentOf(url: string): TawkEnvironment | null {
	let hostname: string;

	try {
		hostname = new URL(url).hostname;
	} catch {
		return null;
	}

	for (const environment of ['staging', 'production'] as const) {
		const { domains } = ENVIRONMENTS[environment];

		if (domains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`))) return environment;
	}

	return null;
}

/**
 * Checks whether a URL points at a Tawk.to host, on staging or production.
 *
 * @param url - Absolute or relative URL to check.
 * @returns True when the hostname is a Tawk domain or one of its subdomains.
 */
export function isTawkUrl(url: string): boolean {
	return environmentOf(url) !== null;
}

/**
 * Reads the property and widget ids from the snippet's script URL.
 *
 * @param url - Script URL, such as `https://embed.tawk.to/<property>/<widget>`.
 * @returns The ids, or null when the URL is not an embed URL.
 */
export function parseEmbedUrl(url: string): { propertyId: string; widgetId: string } | null {
	const match = new RegExp(`^${EMBED_URL_PATTERN}`).exec(url);

	return match ? { propertyId: match[1], widgetId: match[2] } : null;
}

/**
 * Checks whether a URL is the file that starts the widget: `twk-main.js`, or `twk-app.js` in builds 3.5 to 3.7.
 *
 * @param url - URL to check.
 * @returns True for the widget's main script.
 */
export function isMainScript(url = ''): boolean {
	return /\/js\/twk-(main|app)\.js/.test(url);
}
