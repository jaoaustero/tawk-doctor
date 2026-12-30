import type { Outcome, SettingsResult, Severity, Snapshot, StageCheck } from '@/src/diagnosis/types';
import { failedRequests, isCancelled, isFailedRequest, isSocketEvent } from '@/src/event-log';
import { latestSessionFlags } from '@/src/session-flags';
import { ENVIRONMENTS, isMainScript, parseEmbedUrl, type TawkEnvironment } from '@/src/tawk-hosts';
import type { TimelineEvent } from '@/src/types';

/** Steps the widget goes through before a visitor can see it, in order. */
export const STAGES = {
	embed: 'Embed code',
	script: 'Widget script',
	settings: 'Widget settings',
	session: 'Visitor session',
	connection: 'Live connection',
	launcher: 'Visible on the page',
} as const;

/** One step of the load path. */
export type StageId = keyof typeof STAGES;

/** Every problem the rules can report, with the step it belongs to. */
export const FINDING_STAGES = {
	'embed-missing': 'embed',
	'environment-mismatch': 'embed',
	'embed-not-started': 'script',
	'widget-not-found': 'script',
	'script-blocked': 'script',
	'script-http-error': 'script',
	'csp-violation': 'script',
	'prototype-conflict': 'script',
	'tawk-console-error': 'script',
	'settings-request-failed': 'settings',
	'property-rejected': 'session',
	'session-start-failed': 'session',
	'cookies-blocked': 'session',
	'consent-required': 'session',
	'socket-failed': 'connection',
	'visitor-banned': 'connection',
	'property-disabled': 'connection',
	'widget-removed': 'launcher',
	'hidden-offline': 'launcher',
	'hidden-by-visibility': 'launcher',
	'outside-schedule': 'launcher',
	'auto-start-off': 'launcher',
	'hidden-by-page-script': 'launcher',
	'hidden-by-host-css': 'launcher',
	'covered-by-element': 'launcher',
} as const satisfies Record<string, StageId>;

/** Id of a problem the rules can report. */
export type FindingId = keyof typeof FINDING_STAGES;

/** What is known about a page. The snapshot and settings are missing while the page is still loading. */
export interface LoadPathInput {
	events: TimelineEvent[];
	/** Environment under test. */
	environment?: TawkEnvironment;
	snapshot?: Snapshot;
	settings?: SettingsResult;
}

const UNKNOWN: Outcome = { status: 'unknown', detail: '' };
const BLOCKED_BY_CSP: Outcome = { status: 'fail', detail: 'Blocked by CSP' };

/** API path of the settings request. */
export const SETTINGS_PATH = '/v1/widget-settings';

/** API path of the request that starts a visitor session. */
export const SESSION_PATH = '/v1/session/start';

/** What Tawk answered, as read by the page hook. Counts more than the HTTP status, since an error can come with a 200. */
const ANSWER_KINDS = ['settings-loaded', 'session-start', 'server-error', 'request-refused'];

/**
 * Checks whether the widget put its launcher or chat window in the page, visible or not.
 *
 * @param snapshot - Page state.
 * @returns True when a widget surface exists.
 */
export function isWidgetMounted(snapshot: Snapshot): boolean {
	return snapshot.surfaces.some((surface) => surface.present);
}

/**
 * Checks whether a visitor can see the launcher or the chat window.
 *
 * @param snapshot - Page state.
 * @returns True when a widget surface is shown.
 */
export function isWidgetVisible(snapshot: Snapshot): boolean {
	return snapshot.surfaces.some((surface) => surface.present && surface.hiddenBy === null);
}

/**
 * Rates a failure that does not always stop the widget, such as a blocked file.
 *
 * @param snapshot - Page state.
 * @returns `warn` when the widget shows anyway, otherwise `error`.
 */
export function severityOf(snapshot: Snapshot): Severity {
	return isWidgetVisible(snapshot) ? 'warn' : 'error';
}

/**
 * Finds the event that tells how the last request to a path went, since the widget retries failed ones.
 *
 * @param events - Captured events, oldest first.
 * @param path - Path to look for.
 * @returns The event, or undefined when no request was captured or the page cancelled them all.
 */
export function lastCall(events: TimelineEvent[], path: string): TimelineEvent | undefined {
	const calls = events.filter((event) => event.url?.includes(path) && !isCancelled(event));

	return calls.findLast((event) => ANSWER_KINDS.includes(event.kind)) ?? calls.at(-1);
}

/**
 * Reads the outcome of the last request to a path.
 *
 * @param events - Captured events, oldest first.
 * @param path - Path to look for.
 * @returns Pass or fail with its reason, or unknown when no request was captured.
 */
function requestOutcome(events: TimelineEvent[], path: string): Outcome {
	const last = lastCall(events, path);

	if (!last) return UNKNOWN;
	if (last.kind === 'server-error' || last.kind === 'request-refused') {
		return { status: 'fail', detail: last.detail ?? 'Refused' };
	}
	if (last.kind === 'csp-violation') return BLOCKED_BY_CSP;
	if (isFailedRequest(last)) return { status: 'fail', detail: last.detail ?? `HTTP ${last.status}` };

	return { status: 'pass', detail: 'Loaded' };
}

/**
 * Tells whether the widget got its settings.
 *
 * @param input - Captured events and the settings found in them.
 * @returns The outcome of the settings step.
 */
export function settingsOutcome({ events, settings }: LoadPathInput): Outcome {
	const request = requestOutcome(events, SETTINGS_PATH);

	if (request.status !== 'pass' || settings?.status !== 'ok') return request;

	return { status: 'pass', detail: `Version ${settings.settings.settingsVersion}` };
}

/**
 * Tells whether the widget is connected. The last thing that happened to its socket decides, because proxies can let a
 * connection open and cut it afterwards.
 *
 * @param input - Captured events and the page state.
 * @returns The outcome of the connection step.
 */
export function connectionOutcome({ events, snapshot }: LoadPathInput): Outcome {
	if (snapshot?.connected) return { status: 'pass', detail: 'Connected' };
	if (events.some((event) => event.kind === 'visitor-banned' || event.kind === 'property-disabled')) {
		return { status: 'fail', detail: 'Ended by Tawk' };
	}

	const attempts = events.filter((event) => isSocketEvent(event) && !isCancelled(event));
	const last = attempts.at(-1);

	if (!last) {
		const isBlocked = events.some(({ kind, url }) => kind === 'csp-violation' && url?.startsWith('wss:'));

		return isBlocked ? BLOCKED_BY_CSP : UNKNOWN;
	}
	if (last.kind === 'socket-open') return { status: 'pass', detail: snapshot ? 'Opened, not ready' : 'Connected' };
	if (last.kind === 'socket-close') return { status: 'fail', detail: `Closed, ${last.detail ?? 'no code'}` };

	const failures = attempts.filter((event) => event.kind === 'websocket').length;

	return { status: 'fail', detail: `Failed ${failures} time${failures === 1 ? '' : 's'}` };
}

const CHECKS: Record<StageId, (input: LoadPathInput) => Outcome> = {
	embed({ events, snapshot }) {
		const requested = events.some((event) => event.url !== undefined && parseEmbedUrl(event.url) !== null);

		if (requested || snapshot?.embed || snapshot?.loaderPresent) return { status: 'pass', detail: 'Found' };

		return snapshot ? { status: 'fail', detail: 'Not on this page' } : UNKNOWN;
	},

	script({ events, snapshot }) {
		if (snapshot?.connected || (snapshot && isWidgetMounted(snapshot))) {
			return { status: 'pass', detail: 'Loaded' };
		}

		const failed = failedRequests(events).find((event) => event.kind === 'script');

		if (failed) return { status: 'fail', detail: failed.detail ?? `HTTP ${failed.status}` };
		if (events.some((event) => isMainScript(event.url))) return { status: 'pass', detail: 'Loaded' };
		if (snapshot?.embed && !snapshot.loaderPresent) return { status: 'fail', detail: 'Did not start' };

		return UNKNOWN;
	},

	settings: settingsOutcome,

	session({ events, snapshot }) {
		const flags = latestSessionFlags(events);

		if (flags || snapshot?.connected) {
			const status = snapshot?.agentStatus ?? flags?.agentStatus;

			return { status: 'pass', detail: status ? `Started, page is ${status}` : 'Started' };
		}

		const request = requestOutcome(events, SESSION_PATH);

		if (request.status === 'pass') return { status: 'pass', detail: 'Started' };
		if (request.status === 'unknown' && snapshot?.autoStart === false) {
			return { status: 'unknown', detail: 'Waiting for the page to start it' };
		}

		return request;
	},

	connection: connectionOutcome,

	launcher({ snapshot }) {
		if (!snapshot) return UNKNOWN;

		if (isWidgetVisible(snapshot)) {
			const isChatOpen = snapshot.surfaces.some(({ id, present, hiddenBy }) => {
				return id === 'max-widget' && present && hiddenBy === null;
			});

			return { status: 'pass', detail: isChatOpen ? 'Chat is open' : 'Launcher is shown' };
		}

		const hidden = snapshot.surfaces.find((surface) => surface.present);

		if (!hidden) return { status: 'fail', detail: 'Not on the page' };

		return { status: 'fail', detail: hidden.hiddenBy?.setByWidget ? 'Hidden by the widget' : 'Hidden by the page' };
	},
};

/**
 * Works out how far the widget got. With events alone it shows progress while the page is still loading.
 *
 * @param input - Captured events, plus the page state and settings once they are read.
 * @returns One check per step, in load order.
 */
export function buildLoadPath(input: LoadPathInput): StageCheck[] {
	const { environment, snapshot } = input;
	let isBroken = false;

	return (Object.keys(STAGES) as StageId[]).map((stage) => {
		// The state of the page belongs to the other environment's widget, so it says nothing about this one.
		if (environment && snapshot?.environment && snapshot.environment !== environment) {
			const detail = `This page uses ${ENVIRONMENTS[snapshot.environment].label.toLowerCase()}`;

			return stage === 'embed' ?
					{ stage, status: 'fail', detail }
				:	{ stage, status: 'unknown', detail: 'Not checked' };
		}

		const outcome = CHECKS[stage](input);

		if (outcome.status === 'fail') isBroken = true;
		if (outcome.status !== 'unknown' || outcome.detail) return { stage, ...outcome };
		if (!snapshot) return { stage, status: 'unknown', detail: 'Waiting' };

		return { stage, status: 'unknown', detail: isBroken ? 'Not reached' : 'Nothing captured' };
	});
}
