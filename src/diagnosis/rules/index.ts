import { consentRequired } from '@/src/diagnosis/rules/consent-required';
import { cookiesBlocked } from '@/src/diagnosis/rules/cookies-blocked';
import { cspViolation } from '@/src/diagnosis/rules/csp-violation';
import { embedMissing } from '@/src/diagnosis/rules/embed-missing';
import { embedNotStarted } from '@/src/diagnosis/rules/embed-not-started';
import { environmentMismatch } from '@/src/diagnosis/rules/environment-mismatch';
import { hiddenByHostCss } from '@/src/diagnosis/rules/hidden-by-host-css';
import { hiddenByPageScript } from '@/src/diagnosis/rules/hidden-by-page-script';
import { hiddenByVisibility } from '@/src/diagnosis/rules/hidden-by-visibility';
import { hiddenOffline } from '@/src/diagnosis/rules/hidden-offline';
import { outsideSchedule } from '@/src/diagnosis/rules/outside-schedule';
import { prototypeConflict } from '@/src/diagnosis/rules/prototype-conflict';
import { scriptBlocked } from '@/src/diagnosis/rules/script-blocked';
import { scriptHttpError } from '@/src/diagnosis/rules/script-http-error';
import { sessionStartFailed } from '@/src/diagnosis/rules/session-start-failed';
import { settingsRequestFailed } from '@/src/diagnosis/rules/settings-request-failed';
import { socketFailed } from '@/src/diagnosis/rules/socket-failed';
import { tawkConsoleError } from '@/src/diagnosis/rules/tawk-console-error';
import { widgetRemoved } from '@/src/diagnosis/rules/widget-removed';
import type { Rule } from '@/src/diagnosis/types';

/** Every rule, in the order they are evaluated. */
export const RULES: Rule[] = [
	embedMissing,
	environmentMismatch,
	embedNotStarted,
	scriptBlocked,
	cspViolation,
	scriptHttpError,
	settingsRequestFailed,
	sessionStartFailed,
	cookiesBlocked,
	socketFailed,
	widgetRemoved,
	hiddenOffline,
	hiddenByVisibility,
	hiddenByPageScript,
	outsideSchedule,
	consentRequired,
	hiddenByHostCss,
	prototypeConflict,
	tawkConsoleError,
];
