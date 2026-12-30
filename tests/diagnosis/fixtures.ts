import type {
	CompleteReport,
	RuleContext,
	SettingsResult,
	Snapshot,
	SurfaceSnapshot,
	WidgetSettings,
} from '@/src/diagnosis/types';
import type { TimelineEvent } from '@/src/types';

/**
 * Builds a visible launcher, with overrides for one test.
 *
 * @param overrides - Fields to replace.
 * @returns A surface fixture.
 */
export function makeSurface(overrides: Partial<SurfaceSnapshot> = {}): SurfaceSnapshot {
	return { id: 'min-widget', present: true, hiddenBy: null, coveredBy: null, ...overrides };
}

/** A launcher that the widget keeps hidden, as it does while offline or after `hideWidget()`. */
export const HIDDEN_BY_WIDGET = makeSurface({
	hiddenBy: { element: 'div#root', reason: 'display', setByWidget: true },
});

/**
 * Builds a snapshot of a production page whose widget never appeared, with overrides for one test.
 *
 * @param overrides - Fields to replace.
 * @returns A snapshot fixture.
 */
export function makeSnapshot(overrides: Partial<Snapshot> = {}): Snapshot {
	return {
		propertyId: 'property-1',
		widgetId: 'widget-1',
		environment: 'production',
		embed: { url: 'https://embed.tawk.to/property-1/widget-1', requested: true, type: '' },
		loaderPresent: true,
		autoStart: null,
		isMobile: false,
		agentStatus: null,
		chatHidden: null,
		connected: false,
		cookies: 'allowed',
		prototypeVersion: null,
		arrayToJsonPatched: false,
		userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36',
		viewport: '1280x800',
		surfaces: [],
		...overrides,
	};
}

/**
 * Builds loaded widget settings that show the widget everywhere, with overrides for one test.
 *
 * @param overrides - Fields to replace.
 * @returns A settings result fixture.
 */
export function makeSettings(overrides: Partial<WidgetSettings> = {}): SettingsResult {
	return {
		status: 'ok',
		settings: {
			settingsVersion: '1',
			visibility: { all: { showWhenOffline: true }, desktop: { show: true }, mobile: { show: true } },
			scheduler: { enabled: false, slots: [] },
			consentConfigured: false,
			...overrides,
		},
		response: {},
	};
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
	return {
		environment: 'production',
		snapshot: makeSnapshot(),
		events: [],
		settings: { status: 'missing', reason: 'test' },
		...overrides,
	};
}

/**
 * Builds the report of a page with a visible widget and no findings.
 *
 * @param overrides - Fields to replace.
 * @returns A report fixture.
 */
export function makeReport(overrides: Partial<CompleteReport> = {}): CompleteReport {
	return {
		generatedAt: 0,
		url: 'https://shop.example/cart',
		environment: 'production',
		findings: [],
		path: [{ stage: 'embed', status: 'pass', detail: 'Found' }],
		snapshot: makeSnapshot({ surfaces: [makeSurface()] }),
		settings: makeSettings(),
		...overrides,
	};
}
