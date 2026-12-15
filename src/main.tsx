import React, { Suspense, lazy, useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { esRutaMapa, esRutaOficinaIa } from './utilidades/navegacion';
import './index.css';

const AplicacionMapaSistema = lazy(() => import('./mapa/AplicacionMapaSistema'));
const AplicacionOficinaIa = lazy(() => import('./oficina-ia/AplicacionOficinaIa'));

function EnrutadorCruda() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);

  useEffect(() => {
    const actualizarRuta = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', actualizarRuta);
    return () => window.removeEventListener('popstate', actualizarRuta);
  }, []);

  if (esRutaOficinaIa(pathname)) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#0D0E10] text-[#D2BC9B] font-mono text-xs flex items-center justify-center uppercase tracking-[0.2em]">
            Cargando Oficina IA 16-Bit CRUDA...
          </div>
        }
      >
        <AplicacionOficinaIa />
      </Suspense>
    );
  }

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
