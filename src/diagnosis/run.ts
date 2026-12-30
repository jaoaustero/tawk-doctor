import { RULES } from '@/src/diagnosis/rules';
import type { Check, Finding, RuleContext } from '@/src/diagnosis/types';

/**
 * Runs every rule and returns the findings, errors first.
 *
 * @param ctx - Rule context.
 * @returns Findings sorted by severity.
 */
export function runRules(ctx: RuleContext): Finding[] {
	const order: Record<Finding['severity'], number> = { error: 0, warn: 1, info: 2 };

	return RULES.flatMap((rule) => rule(ctx)).sort((a, b) => order[a.severity] - order[b.severity]);
}

/**
 * Builds the raw checks shown next to the findings, so support can rule things out.
 *
 * @param ctx - Rule context.
 * @returns One check per observed fact.
 */
export function buildChecks(ctx: RuleContext): Check[] {
	const { snapshot, events, settings } = ctx;
	const launcher = snapshot.surfaces.find((surface) => surface.id === 'min-widget');
	const socketOpened = events.some((event) => event.kind === 'socket-open');

	return [
		{
			label: 'Tawk loader on page',
			ok: snapshot.loaderPresent,
			detail: snapshot.loaderPresent ? 'window.$_Tawk found' : 'window.$_Tawk missing',
		},
		{
			label: 'Property and widget ids',
			ok: snapshot.propertyId !== null && snapshot.widgetId !== null,
			detail: `${snapshot.propertyId ?? 'missing'} / ${snapshot.widgetId ?? 'missing'}`,
		},
		{
			label: 'Widget settings',
			ok: settings.status === 'ok',
			detail:
				settings.status === 'ok' ? `version ${settings.settings.settingsVersion}`
				: settings.status === 'error' ? settings.error
				: settings.reason,
		},
		{
			label: 'Launcher mounted',
			ok: launcher?.present ?? false,
			detail: launcher?.present ? `${launcher.width}×${launcher.height}px` : '#min-widget not in the page',
		},
		{
			label: 'Live connection opened',
			ok: socketOpened,
			detail: socketOpened ? 'socket opened in this tab' : 'no socket open event captured',
		},
		{
			label: 'Device',
			ok: true,
			detail: snapshot.isMobile ? 'mobile user agent' : 'desktop user agent',
		},
	];
}
