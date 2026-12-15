import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { TipoGeometria } from '../../compartido/catalogo';
import { crearGeometriaCatalogo, liberarMaterialesMalla, normalizarGeometriaStl } from './geometrias';

export interface PropiedadesVisorStl {
  url?: string;
  geometryType?: TipoGeometria;
  color?: string;
  className?: string;
  autoRotate?: boolean;
  interactive?: boolean;
  enableZoom?: boolean;
  enablePan?: boolean;
  lazyMount?: boolean;
  rootMargin?: string;
}

export const VisorStl: React.FC<PropiedadesVisorStl> = ({
  url,
  geometryType = 'stl',
  color = '#A7A7A2',
  className = '',
  autoRotate = true,
  interactive = true,
  enableZoom,
  enablePan,
  lazyMount = false,
  rootMargin = '150px',
}) => {
  const zoomHabilitado = enableZoom ?? interactive;
  const panHabilitado = enablePan ?? interactive;
  const touchActionActual = !interactive
    ? 'auto'
    : !zoomHabilitado && !panHabilitado
      ? 'pan-y'
      : 'none';

  const contenedorRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mallaRef = useRef<THREE.Mesh | null>(null);
  const controlesRef = useRef<OrbitControls | null>(null);
  const colorActualRef = useRef<string>(color);
  const autoRotarRef = useRef<boolean>(autoRotate);
  const interactiveRef = useRef<boolean>(interactive);
  const enableZoomRef = useRef<boolean>(zoomHabilitado);
  const enablePanRef = useRef<boolean>(panHabilitado);
  const touchActionRef = useRef<string>(touchActionActual);
  const visibleRef = useRef<boolean>(true);

  const [cercaViewport, setCercaViewport] = useState<boolean>(!lazyMount);
  const [cargando, setCargando] = useState<boolean>(Boolean(url && geometryType === 'stl'));
  const [errorWebgl, setErrorWebgl] = useState<string | null>(null);

  useEffect(() => {
    colorActualRef.current = color;
    if (!mallaRef.current) return;
    (mallaRef.current.material as THREE.MeshStandardMaterial).color.set(color);
  }, [color]);

  useEffect(() => {
    autoRotarRef.current = autoRotate;
    if (controlesRef.current) {
      controlesRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    interactiveRef.current = interactive;
    enableZoomRef.current = zoomHabilitado;
    enablePanRef.current = panHabilitado;
    touchActionRef.current = touchActionActual;
    if (controlesRef.current) {
      controlesRef.current.enabled = interactive;
      controlesRef.current.enableRotate = interactive;
      controlesRef.current.enableZoom = zoomHabilitado;
      controlesRef.current.enablePan = panHabilitado;
      controlesRef.current.autoRotateSpeed = interactive ? 1.6 : 1.8;
    }
    if (canvasRef.current) {
      canvasRef.current.style.touchAction = touchActionActual;
    }
  }, [interactive, zoomHabilitado, panHabilitado, touchActionActual]);

  useEffect(() => {
    if (!lazyMount) {
      setCercaViewport(true);
      return;
    }
    const contenedor = contenedorRef.current;
    if (!contenedor) return;

    const obs = new IntersectionObserver(
      ([entrada]) => {
        setCercaViewport(entrada.isIntersecting);
      },
      { rootMargin }
    );
    obs.observe(contenedor);
    return () => obs.disconnect();
  }, [lazyMount, rootMargin]);

  useEffect(() => {
    if (!cercaViewport) return;
    const canvas = canvasRef.current;
    const contenedor = contenedorRef.current;
    if (!canvas || !contenedor) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setErrorWebgl('Tu navegador o dispositivo no tiene soporte WebGL activo para renderizar 3D.');
      setCargando(false);
      return;
    }

    setErrorWebgl(null);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100);
    camera.position.set(0, 0.8, 2.4);

    scene.add(new THREE.AmbientLight(0xffffff, 1.3));
    const sol = new THREE.DirectionalLight(0xfff7ed, 2.2);
    sol.position.set(3, 4, 3);
    scene.add(sol);
    const relleno = new THREE.DirectionalLight(0xd5dbdb, 0.7);
    relleno.position.set(-2, -1, -2);
    scene.add(relleno);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enabled = interactiveRef.current;
    controls.enableRotate = interactiveRef.current;
    controls.enableZoom = enableZoomRef.current;
    controls.enablePan = enablePanRef.current;
    controls.autoRotate = autoRotarRef.current;
    controls.autoRotateSpeed = interactiveRef.current ? 1.6 : 1.8;
    controls.maxDistance = 5;
    controls.minDistance = 0.8;
    renderer.domElement.style.touchAction = touchActionRef.current;
    controlesRef.current = controls;

    let animId = 0;
    let desmontado = false;

    const redimensionar = () => {
      if (desmontado) return;
      const w = canvas.clientWidth || 300;
      const h = canvas.clientHeight || 300;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    redimensionar();

    const resizeObserver = new ResizeObserver(redimensionar);
    resizeObserver.observe(canvas);

    const intersectionObserver = new IntersectionObserver(
      ([entrada]) => {
        visibleRef.current = entrada.isIntersecting;
      },
      { threshold: 0.05 }
    );
    intersectionObserver.observe(contenedor);

    const liberarMallaActual = () => {
      if (!mallaRef.current) return;
      scene.remove(mallaRef.current);
      mallaRef.current.geometry.dispose();
      liberarMaterialesMalla(mallaRef.current);
      mallaRef.current = null;
    };

    const montarGeometria = (geo: THREE.BufferGeometry) => {
      if (desmontado) {
        geo.dispose();
        return;
      }
      liberarMallaActual();

      const dimMaxima = normalizarGeometriaStl(geo, 0);
      const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(colorActualRef.current),
        roughness: 0.82,
        metalness: 0.05,
      });

      const malla = new THREE.Mesh(geo, material);
      malla.scale.setScalar(1.0 / dimMaxima);
      malla.position.y = -0.4;

      scene.add(malla);
      mallaRef.current = malla;
      setCargando(false);
    };

    const MAX_TRIANGULOS_STL = 500_000;

    if (url && geometryType === 'stl') {
      setCargando(true);
      const loader = new STLLoader();
      loader.load(
        url,
        (geo) => {
          const vertices = geo.attributes.position?.count ?? 0;
          if (vertices / 3 > MAX_TRIANGULOS_STL) {
            geo.dispose();
            montarGeometria(new THREE.CylinderGeometry(0.35, 0.32, 0.7, 48));
            return;
          }
          montarGeometria(geo);
        },
        undefined,
        () => montarGeometria(new THREE.CylinderGeometry(0.35, 0.32, 0.7, 48))
      );
    } else {
      setCargando(false);
      montarGeometria(crearGeometriaCatalogo(geometryType));
    }

    const animar = () => {
      if (desmontado) return;
      animId = requestAnimationFrame(animar);
      if (!visibleRef.current) return;
      controls.update();
      renderer.render(scene, camera);
    };
    animar();

    return () => {
      desmontado = true;
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      controls.dispose();
      controlesRef.current = null;
      liberarMallaActual();
      scene.clear();
      renderer.dispose();
    };
  }, [url, geometryType, cercaViewport]);

  if (errorWebgl) {
    return (
      <div
        className={`relative w-full h-full flex items-center justify-center p-4 text-center font-mono text-xs text-[#8C8C87] bg-[#161818] ${className}`}
      >
        {errorWebgl}
      </div>
    );
  }

  return (
    <div ref={contenedorRef} className={`relative w-full h-full overflow-hidden ${className}`}>
      {!cercaViewport ? (
        <div className="w-full h-full flex items-center justify-center bg-[#161818]">
          <span className="font-mono text-[10px] uppercase tracking-widest text-[#B6A17E]/70">
            Modelo 3D STL
          </span>
        </div>
      ) : (
        <>
          {cargando && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#161818]/60 backdrop-blur-sm pointer-events-none">
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#B6A17E] px-3 py-1.5 bg-[#111313]/90 border border-[#B6A17E]/40">
                Cargando Geometría 3D...
              </span>
            </div>
          )}
          <canvas
            ref={canvasRef}
            className={`block w-full h-full select-none ${
              interactive ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'
            }`}
            style={{ touchAction: touchActionActual }}
          />
        </>
      )}
    </div>
  );
};
