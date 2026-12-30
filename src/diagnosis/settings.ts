import type { ScheduleSlot, SettingsResult, VisibilityRule, WidgetSettings } from '@/src/diagnosis/types';
import { NO_ANSWER } from '@/src/event-log';
import { pickServerError } from '@/src/server-error';
import { ENVIRONMENTS, type TawkEnvironment } from '@/src/tawk-hosts';

/** Longest wait for the settings, so a network that drops the request does not stall the check. */
const TIMEOUT_MS = 8_000;

/** Per-state widget content. Long, and never the reason a widget is missing, so it is left out. */
const EXCLUDED_STATES = ['online', 'offline', 'away', 'prechat'];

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
 * Reads the weekly schedule the same way the widget's scheduler store does.
 *
 * @param scheduler - Raw scheduler object from settings.
 * @returns Whether the schedule is enabled and its slots in minutes from midnight.
 */
function toSchedule(scheduler: unknown): { enabled: boolean; slots: ScheduleSlot[] } {
	if (!isRecord(scheduler)) return { enabled: false, slots: [] };

	const enabled = scheduler.enabled === true;
	const config = isRecord(scheduler.config) ? scheduler.config : undefined;
	const raw = config?.schedule;

	if (Array.isArray(raw)) {
		const slots = raw.filter(isRecord).map((slot) => ({
			day: Number(slot.day),
			start: Number(slot.start),
			end: Number(slot.end),
		}));

		return { enabled, slots };
	}

	if (!isRecord(raw)) return { enabled, slots: [] };

	const slots: ScheduleSlot[] = [];

	for (const [key, slot] of Object.entries(raw)) {
		if (!isRecord(slot) || (slot.start === 0 && slot.end === 0)) continue;

		slots.push({
			day: parseInt(key, 10),
			start: Math.floor(Number(slot.start) / 60000),
			end: Math.floor(Number(slot.end) / 60000),
		});
	}

	return { enabled, slots };
}

/** One top-level block of the settings response, flattened for display. */
export interface SettingsGroup {
	name: string;
	/** Dotted path and value of every field, empty for a block with no fields. */
	rows: [path: string, value: string][];
}

/**
 * Parses the widget-settings response body.
 *
 * @param body - Parsed JSON body, with the version in `data` and the widget's own settings in `data.widget`.
 * @returns Settings the rules need, or null when the body has an unexpected shape.
 */
export function parseSettings(body: unknown): WidgetSettings | null {
	if (!isRecord(body) || !isRecord(body.data) || !isRecord(body.data.widget)) return null;

	const { settingsVersion, widget } = body.data;
	const { visibility, scheduler, consent } = widget;

	if (!isRecord(visibility) || (typeof settingsVersion !== 'string' && typeof settingsVersion !== 'number')) {
		return null;
	}

	return {
		settingsVersion: String(settingsVersion),
		visibility: {
			all: toVisibilityRule(visibility.all),
			desktop: toVisibilityRule(visibility.desktop),
			mobile: toVisibilityRule(visibility.mobile),
		},
		scheduler: toSchedule(scheduler),
		consentConfigured: isRecord(consent) && Object.keys(consent).length > 0,
	};
}

/**
 * Puts the settings that decide whether the widget shows into words.
 *
 * @param settings - Parsed settings.
 * @returns Label and value of each setting.
 */
export function describeSettings(settings: WidgetSettings): [label: string, value: string][] {
	const { visibility, scheduler, consentConfigured, settingsVersion } = settings;
	const describeShow = ({ show }: VisibilityRule) =>
		show === undefined ? 'Not set'
		: show ? 'Shown'
		: 'Hidden';
	const slots = `${scheduler.slots.length} time slot${scheduler.slots.length === 1 ? '' : 's'}`;

	return [
		['On desktop', describeShow(visibility.desktop)],
		['On mobile', describeShow(visibility.mobile)],
		['While offline', visibility.all.showWhenOffline ? 'Shown' : 'Hidden'],
		['Schedule', scheduler.enabled ? `On, ${slots}` : 'Off'],
		['Consent form', consentConfigured ? 'Set up' : 'Not set up'],
		['Settings version', settingsVersion],
	];
}

/**
 * Takes the settings out of the response body, without the online, offline, away and prechat states.
 *
 * @param body - Parsed JSON body.
 * @returns A copy of `data`, or an empty object when the body has an unexpected shape.
 */
export function omitStates(body: unknown): Record<string, unknown> {
	if (!isRecord(body) || !isRecord(body.data)) return {};

	const { data } = body;

	if (!isRecord(data.widget) || !isRecord(data.widget.states)) return data;

	const { states, ...widget } = data.widget;
	const kept = Object.entries(states).filter(([name]) => !EXCLUDED_STATES.includes(name));

	return { ...data, widget: kept.length > 0 ? { ...widget, states: Object.fromEntries(kept) } : widget };
}

/**
 * Lists every value below a settings value with its dotted path.
 *
 * @param value - Object, array or primitive to walk.
 * @param path - Path of the value inside its group.
 * @returns Path and text of each value. Empty objects and arrays have none.
 */
function flatten(value: unknown, path = ''): [string, string][] {
	if (typeof value !== 'object' || value === null) return [[path, String(value)]];

	return Object.entries(value).flatMap(([key, child]) => flatten(child, path ? `${path}.${key}` : key));
}

/**
 * Groups the settings by block for display. The widget's own blocks come first, beside the ones of the property.
 *
 * @param response - Settings returned by {@link omitStates}.
 * @returns One group per block, with single values collected under `general`.
 */
export function groupSettings(response: Record<string, unknown>): SettingsGroup[] {
	const { widget, ...rest } = response;
	const blocks = [...Object.entries(isRecord(widget) ? widget : {}), ...Object.entries(rest)];
	const isBlock = ([, value]: [string, unknown]) => typeof value === 'object' && value !== null;

	return [
		{ name: 'general', rows: flatten(Object.fromEntries(blocks.filter((block) => !isBlock(block)))) },
		...blocks.filter(isBlock).map(([name, value]) => ({ name, rows: flatten(value) })),
	];
}

/**
 * Loads widget settings the same way the widget does, without creating a visitor session.
 *
 * @param environment - Environment to ask.
 * @param propertyId - Tawk property (account) id.
 * @param widgetId - Tawk widget id.
 * @param fetchImpl - Fetch implementation, injectable for tests.
 * @returns Settings, or the error that stopped the request.
 */
export async function fetchWidgetSettings(
	environment: TawkEnvironment,
	propertyId: string,
	widgetId: string,
	fetchImpl: typeof fetch = fetch,
): Promise<SettingsResult> {
	const url = new URL('/v1/widget-settings', ENVIRONMENTS[environment].visitorApi);

	url.searchParams.set('propertyId', propertyId);
	url.searchParams.set('widgetId', widgetId);

	try {
		const response = await fetchImpl(url.toString(), { signal: AbortSignal.timeout(TIMEOUT_MS) });
		const body = (await response.json().catch(() => null)) as unknown;
		const serverError = pickServerError(body);

		if (!response.ok || serverError) {
			const reason = [response.ok ? null : `HTTP ${response.status}`, serverError?.text]
				.filter(Boolean)
				.join(', ');
			const isClientError = response.status >= 400 && response.status < 500;

			return { status: 'error', reason, refused: serverError ? serverError.reason === 'refused' : isClientError };
		}

		const settings = parseSettings(body);

		if (!settings) return { status: 'error', reason: 'Unexpected settings response', refused: false };

		return { status: 'ok', settings, response: omitStates(body) };
	} catch (error) {
		if (error instanceof DOMException && error.name === 'TimeoutError') {
			return { status: 'error', reason: NO_ANSWER, refused: false };
		}

		return { status: 'error', reason: error instanceof Error ? error.message : String(error), refused: false };
	}
}
