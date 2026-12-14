import { createRoot } from 'react-dom/client';
import AdminApp from './AdminApp.tsx';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  rootEl.setAttribute('data-mounted', '1');
  createRoot(rootEl).render(<AdminApp />);
}
