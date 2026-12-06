import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import App from './App';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { useAppStore } from './store/useAppStore';
import './styles/tokens.css';
import './styles/global.css';

function FontScaleSync() {
  const fontScale = useAppStore((state) => state.settings.fontScale);
  useEffect(() => {
    document.documentElement.style.fontSize = `${fontScale}%`;
  }, [fontScale]);
  return null;
}

const Router = import.meta.env.VITE_STATIC_DEMO === '1' ? HashRouter : BrowserRouter;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router>
      <FontScaleSync />
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </Router>
  </StrictMode>,
);
