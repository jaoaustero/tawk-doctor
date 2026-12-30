import type { RuleContext, Snapshot, SettingsResult, SurfaceSnapshot, WidgetSettings } from '@/src/diagnosis/types';
import type { TimelineEvent } from '@/src/types';

/**
 * Builds a healthy snapshot, with overrides for one test.
 *
 * @param overrides - Fields to replace.
 * @returns A snapshot fixture.
 */
export function makeSnapshot(overrides: Partial<Snapshot> = {}): Snapshot {
	return {
		url: 'https://example.com/',
		capturedAt: 0,
		propertyId: 'property-1',
		widgetId: 'widget-1',
		loaderPresent: true,
		apiPresent: false,
		autoStart: null,
		isMobile: false,
		agentStatus: null,
		prototypeVersion: null,
		arrayToJsonPatched: false,
		surfaces: [],
		...overrides,
	};
}

/**
 * Builds widget settings with no schedule and no consent config, with overrides for one test.
 *
 * @param overrides - Fields to replace.
 * @returns A settings fixture.
 */
export function makeSettings(overrides: Partial<WidgetSettings> = {}): WidgetSettings {
	return {
		settingsVersion: '1',
		visibility: { all: {}, desktop: {}, mobile: {} },
		scheduler: { enabled: false, slots: [] },
		consentConfigured: false,
		...overrides,
	};
}

/**
 * Builds a visible surface, with overrides for one test.
 *
 * @param overrides - Fields to replace.
 * @returns A surface fixture.
 */
export function makeSurface(overrides: Partial<SurfaceSnapshot> = {}): SurfaceSnapshot {
	return { id: 'min-widget', present: true, width: 60, height: 60, hiddenBy: null, coveredBy: null, ...overrides };
}

/**
 * Builds a timeline event for a tab.
 *
 * @param overrides - Fields to replace.
 * @returns A timeline event fixture.
 */
export function makeEvent(overrides: Partial<TimelineEvent> = {}): TimelineEvent {
	return { id: 'e', time: 0, tabId: 1, source: 'network', kind: 'script', ...overrides };
}

/**
 * Builds a rule context with settings unavailable by default.
 *
 * @param overrides - Fields to replace.
 * @returns A rule context fixture.
 */
export function makeContext(overrides: Partial<RuleContext> = {}): RuleContext {
	const settings: SettingsResult = { status: 'skipped', reason: 'test' };

	return { snapshot: makeSnapshot(), events: [], settings, ...overrides };
}
