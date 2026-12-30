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
		permissions: ['sidePanel', 'webRequest', 'storage', 'tabs', 'scripting', 'webNavigation'],
		// Chrome only reports a request when it may access the page that made it, which is any customer site.
		host_permissions: ['<all_urls>'],
	},
});
