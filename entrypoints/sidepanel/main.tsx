import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import ConsentGate from './ConsentGate';
import './style.css';

createRoot(document.getElementById('root')!).render(
	<StrictMode>
		<ConsentGate>
			<App />
		</ConsentGate>
	</StrictMode>,
);
