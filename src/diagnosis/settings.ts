import type { SettingsResult, VisibilityRule, WidgetSettings } from '@/src/diagnosis/types';

const VISITOR_API_BASE = 'https://va.tawk.to';

/**
 * Checks whether a value is a plain object.
 *
 * @param value - Value to check.
 * @returns True for non-null objects that are not arrays.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Reads a visibility rule, keeping only the fields the rules use.
 *
 * @param value - Raw visibility object from settings.
 * @returns The rule, or an empty rule when the value is not an object.
 */
function toVisibilityRule(value: unknown): VisibilityRule {
	if (!isRecord(value)) return {};

	return {
		show: typeof value.show === 'boolean' ? value.show : undefined,
		showWhenOffline: typeof value.showWhenOffline === 'boolean' ? value.showWhenOffline : undefined,
		position: typeof value.position === 'string' ? value.position : undefined,
	};
}

/**
 * Parses the widget-settings response body.
 *
 * @param body - Parsed JSON body, which wraps the settings in `data`.
 * @returns Settings the rules need, or null when the body has an unexpected shape.
 */
export function parseSettings(body: unknown): WidgetSettings | null {
	if (!isRecord(body) || !isRecord(body.data)) return null;

	const data = body.data;
	const visibility = data.visibility;

	if (
		!isRecord(visibility) ||
		(typeof data.settingsVersion !== 'string' && typeof data.settingsVersion !== 'number')
	) {
		return null;
	}

	return {
		settingsVersion: String(data.settingsVersion),
		visibility: {
			all: toVisibilityRule(visibility.all),
			desktop: toVisibilityRule(visibility.desktop),
			mobile: toVisibilityRule(visibility.mobile),
		},
	};
}

/**
 * Loads widget settings the same way the widget does, without creating a visitor session.
 *
 * @param propertyId - Tawk property (account) id.
 * @param widgetId - Tawk widget id.
 * @param fetchImpl - Fetch implementation, injectable for tests.
 * @returns Settings, or the error that stopped the request.
 */
export async function fetchWidgetSettings(
	propertyId: string,
	widgetId: string,
	fetchImpl: typeof fetch = fetch,
): Promise<SettingsResult> {
	const url = new URL('/v1/widget-settings', VISITOR_API_BASE);

	url.searchParams.set('propertyId', propertyId);
	url.searchParams.set('widgetId', widgetId);

	try {
		const response = await fetchImpl(url.toString());

		if (!response.ok) {
			return { status: 'error', error: `HTTP ${response.status}`, httpStatus: response.status };
		}

		const settings = parseSettings((await response.json()) as unknown);

		if (!settings) return { status: 'error', error: 'Unexpected settings response' };

		return { status: 'ok', settings };
	} catch (error) {
		return { status: 'error', error: error instanceof Error ? error.message : String(error) };
	}
}
