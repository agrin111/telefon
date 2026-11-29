import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'vazirmatn/Vazirmatn-font-face.css';
import { App } from './App';
import './styles.css';

const container = document.getElementById('root');
if (!container) throw new Error('ریشه برنامه پیدا نشد.');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
