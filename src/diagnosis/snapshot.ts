import type { HideReason, Snapshot, SurfaceSnapshot } from '@/src/diagnosis/types';

/**
 * Captures widget state in the page. Runs via chrome.scripting, so keep it self-contained.
 *
 * @returns Serializable snapshot of the loader, mount points and their styles.
 */
export function collectSnapshot(): Snapshot {
	const SURFACE_IDS = ['min-widget', 'max-widget', 'chat-bubble', 'message-preview', 'branding-widget'];
	const tawk = (window as unknown as Record<string, unknown>).$_Tawk as Record<string, unknown> | undefined;
	const api = (window as unknown as Record<string, unknown>).Tawk_API as Record<string, unknown> | undefined;
	const accountKey = (window as unknown as Record<string, unknown>).$_Tawk_AccountKey;
	const widgetId = (window as unknown as Record<string, unknown>).$_Tawk_WidgetId;
	const prototype = (window as unknown as Record<string, unknown>).Prototype as { Version?: unknown } | undefined;

	/**
	 * Reads the agent status the widget reports through the public getStatus() API.
	 *
	 * @returns The status string, or null when the API is missing or returns nothing.
	 */
	const readAgentStatus = (): string | null => {
		const getStatus = api?.getStatus;
		const status = typeof getStatus === 'function' ? (getStatus as () => unknown)() : undefined;

		return typeof status === 'string' ? status : null;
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
	 * Finds the first element from `start` up to the root that hides it.
	 *
	 * @param start - Element to check.
	 * @returns The hiding element and the reason, or null.
	 */
	const findHidden = (start: Element): { element: string; reason: HideReason; setByWidget: boolean } | null => {
		let el: Element | null = start;

		while (el) {
			const style = window.getComputedStyle(el);
			const reason: HideReason | null =
				style.display === 'none' ? 'display'
				: style.visibility === 'hidden' ? 'visibility'
				: parseFloat(style.opacity) === 0 ? 'opacity'
				: null;

			if (reason) {
				const inline = (el as HTMLElement).style;
				const setByWidget = inline.getPropertyPriority('display') === 'important' && inline.display === 'none';

				return { element: describe(el), reason, setByWidget };
			}

			el = el.parentElement;
		}

		return null;
	};

	const surfaces: SurfaceSnapshot[] = SURFACE_IDS.map((id) => {
		const el = document.getElementById(id);

		if (!el) {
			return { id, present: false, width: 0, height: 0, hiddenBy: null, coveredBy: null };
		}

		const rect = el.getBoundingClientRect();
		const centerX = rect.left + rect.width / 2;
		const centerY = rect.top + rect.height / 2;
		const top = rect.width > 0 && rect.height > 0 ? document.elementFromPoint(centerX, centerY) : null;
		const covered = top !== null && top !== el && !el.contains(top);

		return {
			id,
			present: true,
			width: Math.round(rect.width),
			height: Math.round(rect.height),
			hiddenBy: findHidden(el),
			coveredBy: covered && top ? describe(top) : null,
		};
	});

	return {
		url: location.href,
		capturedAt: Date.now(),
		propertyId: typeof accountKey === 'string' ? accountKey : null,
		widgetId: typeof widgetId === 'string' ? widgetId : null,
		loaderPresent: tawk !== undefined,
		apiPresent: api !== undefined,
		autoStart: typeof api?.autoStart === 'boolean' ? api.autoStart : null,
		isMobile: /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent),
		agentStatus: readAgentStatus(),
		prototypeVersion: typeof prototype?.Version === 'string' ? prototype.Version : null,
		arrayToJsonPatched: (Array.prototype as unknown as Record<string, unknown>).toJSON !== undefined,
		surfaces,
	};
}
