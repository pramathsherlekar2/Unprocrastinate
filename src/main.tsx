import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerNotificationWorker } from './lib/notify';

createRoot(document.getElementById('root')!).render(<App />);

// Service worker used only for showing notifications on phones / installed app.
if (typeof window !== 'undefined') {
  window.addEventListener('load', () => void registerNotificationWorker());
}
