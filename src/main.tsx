import React, { Suspense, lazy, useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { esRutaMapa } from './utilidades/navegacion';
import './index.css';

const AplicacionMapaSistema = lazy(() => import('./mapa/AplicacionMapaSistema'));

function EnrutadorCruda() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);

  useEffect(() => {
    const actualizarRuta = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', actualizarRuta);
    return () => window.removeEventListener('popstate', actualizarRuta);
  }, []);

  if (esRutaMapa(pathname)) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#0E1010] text-[#B6A17E] font-mono text-xs flex items-center justify-center uppercase tracking-[0.2em]">
            Cargando Mapa del Ecosistema CRUDA...
          </div>
        }
      >
        <AplicacionMapaSistema />
      </Suspense>
    );
  }

  return <App />;
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <EnrutadorCruda />
  </React.StrictMode>
);
