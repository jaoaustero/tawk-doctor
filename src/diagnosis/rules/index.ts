import type { Rule } from '@/src/diagnosis/types';
import { embedMissing } from '@/src/diagnosis/rules/embed-missing';
import { hiddenByHostCss } from '@/src/diagnosis/rules/hidden-by-host-css';
import { hiddenByVisibility } from '@/src/diagnosis/rules/hidden-by-visibility';
import { scriptBlocked } from '@/src/diagnosis/rules/script-blocked';
import { settingsRequestFailed } from '@/src/diagnosis/rules/settings-request-failed';
import { socketFailed } from '@/src/diagnosis/rules/socket-failed';

/** Every diagnosis rule, in the order they are reported. */
export const RULES: Rule[] = [
	embedMissing,
	scriptBlocked,
	settingsRequestFailed,
	socketFailed,
	hiddenByVisibility,
	hiddenByHostCss,
];
