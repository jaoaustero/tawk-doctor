import type { Rule } from '@/src/diagnosis/types';
import { consentRequired } from '@/src/diagnosis/rules/consent-required';
import { cspViolation } from '@/src/diagnosis/rules/csp-violation';
import { embedMissing } from '@/src/diagnosis/rules/embed-missing';
import { hiddenByHostCss } from '@/src/diagnosis/rules/hidden-by-host-css';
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

/** Every diagnosis rule. Findings are sorted by severity after running. */
export const RULES: Rule[] = [
	embedMissing,
	scriptBlocked,
	scriptHttpError,
	cspViolation,
	settingsRequestFailed,
	sessionStartFailed,
	socketFailed,
	hiddenOffline,
	hiddenByVisibility,
	outsideSchedule,
	consentRequired,
	prototypeConflict,
	hiddenByHostCss,
	tawkConsoleError,
];
