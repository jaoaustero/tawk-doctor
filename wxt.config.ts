import { defineConfig } from 'wxt';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
	vite: () => ({
		plugins: [react(), tailwindcss()],
	}),
	manifest: {
		name: 'Tawk Doctor',
		description: 'Diagnose why the Tawk.to chat widget is not showing or is hidden.',
		// The newest API in use is URL.canParse.
		minimum_chrome_version: '120',
		permissions: ['sidePanel', 'webRequest', 'storage', 'scripting', 'webNavigation'],
		// Chrome only reports a request when it may access the page that made it, which is any customer site.
		// This access also covers tab addresses, so the tabs permission is not needed.
		host_permissions: ['<all_urls>'],
	},
});
