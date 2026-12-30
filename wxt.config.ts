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
		permissions: ['sidePanel', 'webRequest', 'storage', 'tabs', 'activeTab', 'scripting'],
		host_permissions: ['*://*.tawk.to/*', '*://*.tawk.link/*', '*://*.tawkto.link/*'],
	},
});
