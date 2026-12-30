import { defineConfig } from 'wxt';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const PERMISSIONS = ['webRequest', 'storage', 'scripting', 'webNavigation'];

const CHROME_MANIFEST = {
	// The newest API in use is URL.canParse.
	minimum_chrome_version: '120',
	permissions: ['sidePanel', ...PERMISSIONS],
};

const FIREFOX_MANIFEST = {
	permissions: PERMISSIONS,
	// Without a popup, a click on the button reaches the background script, which opens the sidebar.
	action: {},
	browser_specific_settings: {
		gecko: {
			// Mozilla ties updates to this id, so it must never change.
			id: 'tawk-doctor@tawk.to',
			// The first version that tells which document an event or injected script belongs to.
			strict_min_version: '153.0',
			// Nothing leaves the browser. Mozilla requires new extensions to say so.
			data_collection_permissions: { required: ['none'] },
		},
	},
};

export default defineConfig({
	vite: () => ({
		plugins: [react(), tailwindcss()],
	}),
	// WXT builds Manifest V2 for Firefox by default, where the chrome.* calls return no promises.
	manifestVersion: 3,
	manifest: ({ browser }) => ({
		name: 'Tawk Doctor',
		description: 'Diagnose why the Tawk.to chat widget is not showing or is hidden.',
		...(browser === 'firefox' ? FIREFOX_MANIFEST : CHROME_MANIFEST),
		// Chrome only reports a request when it may access the page that made it, which is any customer site.
		// This access also covers tab addresses, so the tabs permission is not needed.
		host_permissions: ['<all_urls>'],
	}),
	zip: {
		// Mozilla rebuilds the extension from this archive. WXT leaves out hidden files, and npm needs this one.
		includeSources: ['.npmrc', '.nvmrc'],
		excludeSources: ['PLAN.md'],
	},
});
