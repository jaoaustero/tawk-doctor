const CONSENT_KEY = 'data-use-accepted';

/**
 * Checks whether the user agreed to what the extension reads. The Chrome Web Store requires this before any data is
 * collected, and Firefox users get the same notice.
 *
 * @returns True once the user agreed in this browser.
 */
export async function hasConsent(): Promise<boolean> {
	return (await chrome.storage.local.get(CONSENT_KEY))[CONSENT_KEY] === true;
}

/**
 * Remembers that the user agreed, until the extension is removed.
 *
 * @returns Promise that resolves once it is stored.
 */
export function giveConsent(): Promise<void> {
	return chrome.storage.local.set({ [CONSENT_KEY]: true });
}
