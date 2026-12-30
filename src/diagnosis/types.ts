import type { TimelineEvent } from '@/src/types';

/** Severity of a finding. */
export type Severity = 'error' | 'warn' | 'info';

/** Why a surface is not visible on the page. */
export type HideReason = 'display' | 'visibility' | 'opacity';

/** Visual state of one widget surface mount point. */
export interface SurfaceSnapshot {
	id: string;
	present: boolean;
	width: number;
	height: number;
	hiddenBy: { element: string; reason: HideReason; setByWidget: boolean } | null;
	coveredBy: string | null;
}

/** Page state captured in the host page's main world. */
export interface Snapshot {
	url: string;
	capturedAt: number;
	propertyId: string | null;
	widgetId: string | null;
	loaderPresent: boolean;
	apiPresent: boolean;
	autoStart: boolean | null;
	isMobile: boolean;
	agentStatus: string | null;
	prototypeVersion: string | null;
	arrayToJsonPatched: boolean;
	surfaces: SurfaceSnapshot[];
}

/** One weekly schedule slot, with start and end in minutes from midnight. */
export interface ScheduleSlot {
	day: number;
	start: number;
	end: number;
}

/** Visibility rule for one device class, from widget settings. */
export interface VisibilityRule {
	show?: boolean;
	showWhenOffline?: boolean;
	position?: string;
}

/** The subset of widget settings the rules read. */
export interface WidgetSettings {
	settingsVersion: string;
	visibility: {
		all: VisibilityRule;
		desktop: VisibilityRule;
		mobile: VisibilityRule;
	};
	scheduler: { enabled: boolean; slots: ScheduleSlot[] };
	consentConfigured: boolean;
}

/** Outcome of loading widget settings. */
export type SettingsResult =
	| { status: 'ok'; settings: WidgetSettings }
	| { status: 'error'; error: string; httpStatus?: number }
	| { status: 'skipped'; reason: string };

/** Input shared by every rule. */
export interface RuleContext {
	snapshot: Snapshot;
	events: TimelineEvent[];
	settings: SettingsResult;
}

/** One diagnosis result shown to support. */
export interface Finding {
	id: string;
	severity: Severity;
	title: string;
	why: string;
	evidence: string[];
	kbTags: string[];
}

/** A rule returns zero or more findings. */
export type Rule = (ctx: RuleContext) => Finding[];

/** A raw check shown so support can rule things out. */
export interface Check {
	label: string;
	ok: boolean;
	detail: string;
}

/** Full result of one diagnosis run. */
export interface DiagnosisReport {
	generatedAt: number;
	url: string;
	findings: Finding[];
	checks: Check[];
	snapshot?: Snapshot;
	settings?: SettingsResult;
	error?: string;
}
