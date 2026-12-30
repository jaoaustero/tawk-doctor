import type {
	EmbedSnippet,
	HideReason,
	PageIdentity,
	Snapshot,
	SurfaceSnapshot,
	WidgetState,
} from '@/src/diagnosis/types';
import { EMBED_URL_PATTERN, environmentOf, parseEmbedUrl } from '@/src/tawk-hosts';

/** What the page itself can tell about its widget, before the URLs are interpreted. */
interface RawIdentity {
	accountKey: string | null;
	widgetKey: string | null;
	embed: EmbedSnippet | null;
	loaderPresent: boolean;
	scriptUrls: string[];
}

/**
 * Finds the embed snippet and the ids the loader sets. Runs via chrome.scripting, so keep it self-contained.
 *
 * @param embedPattern - Pattern that matches an embed URL.
 * @returns Serializable ids, snippet and script URLs.
 */
function collectIdentity(embedPattern: string): RawIdentity {
	const page = window as unknown as Record<string, unknown>;
	const pattern = new RegExp(embedPattern);
	const scripts = Array.from(document.scripts);
	const isRunnable = ({ type }: HTMLScriptElement) => type === '' || type === 'module' || /javascript/i.test(type);
	const tag = scripts.find((script) => isRunnable(script) && pattern.test(script.src));
	// Consent and speed plugins change the type of the tag, or move the URL to an attribute such as data-src.
	const found = tag ?? scripts.find((script) => pattern.test(script.outerHTML));

	return {
		accountKey: typeof page.$_Tawk_AccountKey === 'string' ? page.$_Tawk_AccountKey : null,
		widgetKey: typeof page.$_Tawk_WidgetId === 'string' ? page.$_Tawk_WidgetId : null,
		embed:
			found ?
				{
					url: pattern.exec(tag?.src ?? found.outerHTML)?.[0] ?? '',
					requested: tag !== undefined,
					type: found.type,
				}
			:	null,
		loaderPresent: page.$_Tawk !== undefined,
		scriptUrls: scripts.map((script) => script.src).filter((src) => src !== ''),
	};
}

/**
 * Captures the widget's live state in the page. Runs via chrome.scripting, so keep it self-contained.
 *
 * @returns Serializable state of the widget, its iframes and the page around it.
 */
function collectState(): WidgetState {
	/** Surfaces, with the class of what the widget renders inside their iframe. */
	const SURFACES = [
		['min-widget', 'tawk-min-container'],
		['max-widget', 'tawk-max-container'],
	] as const;
	const page = window as unknown as Record<string, unknown>;
	const loader = page.$_Tawk as Record<string, unknown> | undefined;
	const api = page.Tawk_API as Record<string, unknown> | undefined;
	const prototype = page.Prototype as { Version?: unknown } | undefined;

	/**
	 * Calls a getter of the widget's public API.
	 *
	 * @param name - Method name, such as `getStatus`.
	 * @returns The result, or undefined when the API is missing or not ready.
	 */
	const callApi = (name: string): unknown => {
		const method = api?.[name];

		try {
			return typeof method === 'function' ? (method as () => unknown)() : undefined;
		} catch {
			return undefined;
		}
	};

	/**
	 * Tries to store a cookie the way the widget does.
	 *
	 * @returns Whether the cookie was kept, and what stopped it otherwise.
	 */
	const readCookies = (): WidgetState['cookies'] => {
		// The widget uses localStorage on file pages, where Chrome never keeps cookies.
		if (location.protocol === 'file:') return 'allowed';

		// A browser that blocks cookies for a site denies localStorage too. Chrome still reports cookieEnabled then.
		try {
			void window.localStorage;
		} catch {
			return 'blocked-by-browser';
		}

		if (!navigator.cookieEnabled) return 'blocked-by-browser';

		try {
			document.cookie = 'tawk_doctor=1; path=/';

			const isKept = document.cookie.includes('tawk_doctor=1');

			document.cookie = 'tawk_doctor=; path=/; max-age=0';

			return isKept ? 'allowed' : 'blocked-by-page';
		} catch {
			return 'blocked-by-page';
		}
	};

	/**
	 * Describes an element for evidence output.
	 *
	 * @param el - Element to describe.
	 * @returns Tag, id and first class name.
	 */
	const describe = (el: Element): string => {
		const cls = typeof el.className === 'string' && el.className ? `.${el.className.split(' ')[0]}` : '';

		return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${cls}`;
	};

	/**
	 * Finds what hides an iframe: a style on it or an ancestor, a zero size, or a position outside the window.
	 *
	 * @param frame - Iframe to check.
	 * @param root - Element the widget renders all its surfaces in.
	 * @returns The hiding element and the reason, or null when the iframe can be seen.
	 */
	const findHidden = (frame: Element, root: Element | null): SurfaceSnapshot['hiddenBy'] => {
		for (let el: Element | null = frame; el; el = el.parentElement) {
			const style = window.getComputedStyle(el);
			const reason: HideReason | null =
				style.display === 'none' ? 'display'
				: style.visibility === 'hidden' ? 'visibility'
				: parseFloat(style.opacity) === 0 ? 'opacity'
				: null;

			if (reason) {
				const inline = (el as HTMLElement).style;
				const isInline = inline.display === 'none' && inline.getPropertyPriority('display') === 'important';
				// A widget that starts hidden has it in its own style tag. The site cannot know the id, which is random.
				const isInOwnStyle =
					el === root &&
					reason === 'display' &&
					Array.from(document.querySelectorAll('style')).some(({ textContent }) => {
						return textContent.trim().startsWith(`#${el.id} `) && /display:\s*none/.test(textContent);
					});

				// Older builds hide with a class instead of an inline style.
				return {
					element: describe(el),
					reason,
					setByWidget: isInline || isInOwnStyle || el.classList.contains('widget-hidden'),
				};
			}
		}

		const { width, height, top, right, bottom, left } = frame.getBoundingClientRect();
		const isOffscreen = right <= 0 || bottom <= 0 || left >= innerWidth || top >= innerHeight;

		if (width === 0 || height === 0) return { element: describe(frame), reason: 'size', setByWidget: false };
		if (isOffscreen) return { element: describe(frame), reason: 'offscreen', setByWidget: false };

		return null;
	};

	const surfaces = SURFACES.map(([id, content]): SurfaceSnapshot => {
		// The widget renders each surface as a fixed iframe inside this element, which has no size of its own.
		const mount = document.getElementById(id);
		const frame =
			mount?.querySelector('iframe') ??
			// Vue 2 builds, up to 3.4, put the iframe in place of the element, so only its content identifies it.
			Array.from(document.querySelectorAll('iframe')).find((item) => {
				return item.contentDocument?.querySelector(`.${content}`);
			});

		if (!frame) return { id, present: false, hiddenBy: null, coveredBy: null };

		const owner = mount ?? frame;
		const hiddenBy = findHidden(frame, owner.parentElement);
		const rect = frame.getBoundingClientRect();
		const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
		// Tawk's own bubble and preview may overlap the launcher.
		// Directly in the body, the parent would hold everything on the page.
		const root = owner.parentElement === document.body ? owner : owner.parentElement;
		const isCovered = hiddenBy === null && top !== null && !root?.contains(top);

		return { id, present: true, hiddenBy, coveredBy: isCovered ? describe(top) : null };
	});

	const agentStatus = callApi('getStatus');
	const chatHidden = callApi('isChatHidden');

	return {
		autoStart: typeof api?.autoStart === 'boolean' ? api.autoStart : null,
		isMobile: /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent),
		agentStatus: typeof agentStatus === 'string' ? agentStatus : null,
		chatHidden: typeof chatHidden === 'boolean' ? chatHidden : null,
		connected: loader?.connected === true,
		cookies: readCookies(),
		prototypeVersion: typeof prototype?.Version === 'string' ? prototype.Version : null,
		arrayToJsonPatched: (Array.prototype as unknown as Record<string, unknown>).toJSON !== undefined,
		userAgent: navigator.userAgent,
		viewport: `${innerWidth}x${innerHeight}`,
		surfaces,
	};
}

/**
 * Works out the ids and environment from what the page holds. The snippet's URL stands in for ids that the loader
 * never got to set.
 *
 * @param raw - Values read in the page.
 * @returns The page's identity.
 */
export function toIdentity({ accountKey, widgetKey, embed, loaderPresent, scriptUrls }: RawIdentity): PageIdentity {
	const ids = embed ? parseEmbedUrl(embed.url) : null;
	const environments = [embed?.url ?? '', ...scriptUrls].map(environmentOf);

	return {
		propertyId: accountKey ?? ids?.propertyId ?? null,
		widgetId: widgetKey ?? ids?.widgetId ?? null,
		environment: environments.find((environment) => environment !== null) ?? null,
		embed,
		loaderPresent,
	};
}

/**
 * Reads which widget a tab carries, without changing anything in the page.
 *
 * @param tabId - Chrome tab to read.
 * @param documentId - Page to read, by default the one the tab shows.
 * @returns The page's identity. Rejects when Chrome does not allow access to the page, or the page is gone.
 */
export async function readIdentity(tabId: number, documentId?: string): Promise<PageIdentity> {
	const [injection] = await chrome.scripting.executeScript({
		target: { tabId, documentIds: documentId === undefined ? undefined : [documentId] },
		world: 'MAIN',
		func: collectIdentity,
		args: [EMBED_URL_PATTERN],
	});

	return toIdentity(injection.result as RawIdentity);
}

/**
 * Reads the full widget state of a tab. Stores and removes a test cookie to see whether the page keeps cookies.
 *
 * @param tabId - Chrome tab to read.
 * @param documentId - Page to read.
 * @returns The snapshot. Rejects when Chrome does not allow access to the page, or the page is gone.
 */
export async function readSnapshot(tabId: number, documentId: string): Promise<Snapshot> {
	const identity = await readIdentity(tabId, documentId);
	const [{ result }] = await chrome.scripting.executeScript({
		target: { tabId, documentIds: [documentId] },
		world: 'MAIN',
		func: collectState,
	});

	return { ...identity, ...(result as WidgetState) };
}
