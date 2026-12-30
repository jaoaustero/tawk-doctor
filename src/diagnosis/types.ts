import type { FindingId, StageId } from '@/src/diagnosis/load-path';
import type { TawkEnvironment } from '@/src/tawk-hosts';
import type { TimelineEvent } from '@/src/types';

/** Severity of a finding. */
export type Severity = 'error' | 'warn' | 'info';

/** Why a surface is not visible on the page. */
export type HideReason = 'display' | 'visibility' | 'opacity' | 'size' | 'offscreen';

/** Visual state of the launcher (`min-widget`) or the chat window (`max-widget`). */
export interface SurfaceSnapshot {
	id: 'min-widget' | 'max-widget';
	/** Whether the widget rendered this surface's iframe. */
	present: boolean;
	hiddenBy: { element: string; reason: HideReason; setByWidget: boolean } | null;
	coveredBy: string | null;
}

/** The embed snippet as found in the page. */
export interface EmbedSnippet {
	url: string;
	/** Whether the snippet ran and added its script tag. */
	requested: boolean;
	/** `type` of the script tag. Consent managers set it to `text/plain` to hold a script back. */
	type: string;
}

/** Which widget a page carries. */
export interface PageIdentity {
	propertyId: string | null;
	widgetId: string | null;
	/** Deployment the page loads Tawk from, or null when it loads none, or a local build. */
	environment: TawkEnvironment | null;
	embed: EmbedSnippet | null;
	/** Whether the loader ran and defined `window.$_Tawk`. */
	loaderPresent: boolean;
}

/** Live state of the widget and of the things on the page that affect it. */
export interface WidgetState {
	autoStart: boolean | null;
	isMobile: boolean;
	/** Status from `Tawk_API.getStatus()`, which already follows the schedule. */
	agentStatus: string | null;
	/** Result of `Tawk_API.isChatHidden()`. */
	chatHidden: boolean | null;
	connected: boolean;
	cookies: 'allowed' | 'blocked-by-browser' | 'blocked-by-page';
	prototypeVersion: string | null;
	arrayToJsonPatched: boolean;
	userAgent: string;
	/** Width and height of the page in CSS pixels, such as `1280x800`. */
	viewport: string;
	surfaces: SurfaceSnapshot[];
}

/** Page state captured in the host page's main world. */
export type Snapshot = PageIdentity & WidgetState;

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
	| {
			status: 'ok';
			settings: WidgetSettings;
			/** The whole response, without the online, offline, away and prechat states. */
			response: Record<string, unknown>;
	  }
	| {
			status: 'error';
			reason: string;
			/** True when Tawk answered and turned the ids down, false when it could not answer. */
			refused: boolean;
	  }
	| { status: 'skipped'; reason: string };

/** Input shared by every rule. */
export interface RuleContext {
	/** Environment under test. */
	environment: TawkEnvironment;
	snapshot: Snapshot;
	events: TimelineEvent[];
	settings: SettingsResult;
}

/** One diagnosis result shown to support. */
export interface Finding {
	id: FindingId;
	severity: Severity;
	title: string;
	why: string;
	evidence: string[];
}

/** A rule returns zero or more findings. */
export type Rule = (ctx: RuleContext) => Finding[];

/** Result of one step. `unknown` means nothing was captured, which is normal once an earlier step fails. */
export interface Outcome {
	status: 'pass' | 'fail' | 'unknown';
	detail: string;
}

/** Outcome of a named step of the load path. */
export interface StageCheck extends Outcome {
	stage: StageId;
}

/** Fields every report has, whether or not the page could be inspected. */
interface ReportBase {
	generatedAt: number;
	url: string;
	environment: TawkEnvironment;
}

/** Report for a page Chrome did not let the extension read. */
export interface FailedReport extends ReportBase {
	error: string;
}

/** Full result of one diagnosis run. */
export interface CompleteReport extends ReportBase {
	findings: Finding[];
	path: StageCheck[];
	snapshot: Snapshot;
	settings: SettingsResult;
}

/** Outcome of one diagnosis run. */
export type DiagnosisReport = FailedReport | CompleteReport;
