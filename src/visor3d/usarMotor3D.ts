import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { TallaProducto } from '../../compartido/catalogo';
import {
  obtenerConstructorTransformXR,
  obtenerSistemaXR,
  type XRAnchorLike,
  type XRFrameLike,
  type XRHitTestSourceLike,
  type XRSelectEventLike,
  type XRSessionLike,
} from '../tipos/webxr';
import { obtenerMensajeError } from '../utilidades/errores';
import {
  crearGeometriaLaboratorio,
  crearTexturaSombraContacto,
  crearTexturasConcreto,
  liberarGrupoThree,
  liberarMaterialesMalla,
  normalizarGeometriaStl,
  type ModoLaboratorio3D,
  type TexturasConcreto,
} from './geometrias';

interface EstadoThreeInterno {
  renderer?: THREE.WebGLRenderer;
  scene?: THREE.Scene;
  camera?: THREE.PerspectiveCamera;
  controls?: OrbitControls;
  previewGroup?: THREE.Group;
  arGroup?: THREE.Group;
  reticle?: THREE.Mesh;
  contactShadow?: THREE.Mesh;
  concreteTextures?: TexturasConcreto;
  hitTestSource?: XRHitTestSourceLike | null;
  xrSession?: XRSessionLike | null;
  placedAnchor?: THREE.Mesh | null;
  currentGeometry?: THREE.BufferGeometry;
  currentMesh?: THREE.Mesh;
}

interface OpcionesMotor3D {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  modoLab: ModoLaboratorio3D;
  urlStlSeleccionado: string;
  colorActivo: string;
  escalaSeleccionada: TallaProducto;
  rotacionAutomatica: boolean;
}

const GUIA_AR_INICIAL = 'Apunta al suelo para detectar superficies y toca para anclar la matera';

function factorEscalaPorTalla(talla: TallaProducto): number {
  const clave = (talla || '').trim().toUpperCase();
  if (clave === 'XXS' || clave === 'XS') return 0.74;
  if (clave === 'S') return 0.82;
  if (clave === 'L') return 1.22;
  if (clave === 'XL' || clave === 'XXL') return 1.35;
  return 1.0;
}

export function usarMotor3D({
  canvasRef,
  modoLab,
  urlStlSeleccionado,
  colorActivo,
  escalaSeleccionada,
  rotacionAutomatica,
}: OpcionesMotor3D) {
  const [cargandoStl, setCargandoStl] = useState<boolean>(false);
  const [arActivo, setArActivo] = useState<boolean>(false);
  const [guiaAr, setGuiaAr] = useState<string>(GUIA_AR_INICIAL);
  const [mensajeAr, setMensajeAr] = useState<string | null>(null);
  const [errorWebgl, setErrorWebgl] = useState<string | null>(null);

  const threeRef = useRef<EstadoThreeInterno>({});
  const arActivoRef = useRef<boolean>(false);
  const colorRef = useRef<string>(colorActivo);
  const escalaRef = useRef<TallaProducto>(escalaSeleccionada);
  const rotacionRef = useRef<boolean>(rotacionAutomatica);
  const solicitudCargaRef = useRef<number>(0);

  colorRef.current = colorActivo;
  escalaRef.current = escalaSeleccionada;
  rotacionRef.current = rotacionAutomatica;

  // Inicialización única del motor Three.js (sin destruir el renderer al entrar/salir de WebXR)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setErrorWebgl('Tu dispositivo no tiene WebGL activo para mostrar el estudio 3D.');
      return;
    }

    setErrorWebgl(null);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.xr.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 30);
    camera.position.set(0.32, 0.36, 0.78);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.65;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.maxDistance = 1.9;
    controls.minDistance = 0.42;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.minPolarAngle = 0.25;
    controls.target.set(0, 0.15, 0);
    controls.autoRotate = rotacionRef.current;
    controls.autoRotateSpeed = 1.05;

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.9);
    keyLight.position.set(1.8, 3.2, 2.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 8;
    const d = 0.6;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdce6ee, 0.95);
    rimLight.position.set(-2.2, 1.8, -1.8);
    scene.add(rimLight);

    const previewGroup = new THREE.Group();
    scene.add(previewGroup);

    const arGroup = new THREE.Group();
    arGroup.visible = false;
    scene.add(arGroup);

    const shadowPlaneGeo = new THREE.PlaneGeometry(2.5, 2.5);
    const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.24 });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.001;
    shadowPlane.receiveShadow = true;
    previewGroup.add(shadowPlane);

    const contactGeo = new THREE.PlaneGeometry(0.55, 0.55);
    const contactTex = crearTexturaSombraContacto();
    const contactMat = new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false });
    const contactShadow = new THREE.Mesh(contactGeo, contactMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = -0.0005;
    previewGroup.add(contactShadow);

    const reticleGeo = new THREE.RingGeometry(0.09, 0.11, 32).rotateX(-Math.PI / 2);
    const reticleMat = new THREE.MeshBasicMaterial({ color: 0xb6a17e, side: THREE.DoubleSide });
    const reticle = new THREE.Mesh(reticleGeo, reticleMat);
    reticle.matrixAutoUpdate = false;
    reticle.visible = false;
    scene.add(reticle);

    const concreteTextures = crearTexturasConcreto();

    threeRef.current = {
      renderer,
      scene,
      camera,
      controls,
      previewGroup,
      arGroup,
      reticle,
      contactShadow,
      concreteTextures,
    };

    const redimensionar = () => {
      if (arActivoRef.current) return;
      const w = canvas.clientWidth || 600;
      const h = canvas.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    redimensionar();

    const resizeObserver = new ResizeObserver(redimensionar);
    resizeObserver.observe(canvas);

    renderer.setAnimationLoop((_timestamp: number, frame?: unknown) => {
      const xrFrame = frame as XRFrameLike | undefined;
      if (arActivoRef.current && xrFrame) {
        const refSpace = renderer.xr.getReferenceSpace();
        const hitSource = threeRef.current.hitTestSource;
        if (hitSource) {
          const hits = xrFrame.getHitTestResults(hitSource);
          if (hits.length > 0) {
            const pose = hits[0].getPose(refSpace);
            if (pose) {
              reticle.visible = true;
              reticle.matrix.fromArray(pose.transform.matrix);
            }
          } else {
            reticle.visible = false;
          }
        }
        const anclaColocada = threeRef.current.placedAnchor;
        const xrAnchor = anclaColocada?.userData?.anchor as XRAnchorLike | undefined;
        if (anclaColocada && xrAnchor) {
          const anchorPose = xrFrame.getPose(xrAnchor.anchorSpace, refSpace);
          if (anchorPose) {
            anclaColocada.matrixAutoUpdate = false;
            anclaColocada.matrix.fromArray(anchorPose.transform.matrix);
          }
        }
      } else {
        controls.update();
      }
      renderer.render(scene, camera);
    });

    return () => {
      solicitudCargaRef.current += 1;
      resizeObserver.disconnect();
      renderer.setAnimationLoop(null);
      if (threeRef.current.xrSession) {
        threeRef.current.xrSession.end().catch(() => {});
      }
      controls.dispose();
      // En AR la geometría es compartida con previewGroup: solo liberamos materiales en arGroup
      liberarGrupoThree(arGroup, false);
      liberarGrupoThree(previewGroup, true);
      reticleGeo.dispose();
      reticleMat.dispose();
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      contactGeo.dispose();
      contactMat.dispose();
      contactTex.dispose();
      concreteTextures.bumpMap.dispose();
      concreteTextures.roughnessMap.dispose();
      envTarget.dispose();
      roomEnv.dispose();
      pmremGenerator.dispose();
      scene.clear();
      renderer.dispose();
      threeRef.current = {};
    };
  }, [canvasRef]);

  // Sincronización de rotación automática
  useEffect(() => {
    if (threeRef.current.controls) {
      threeRef.current.controls.autoRotate = rotacionAutomatica;
    }
  }, [rotacionAutomatica]);

  // Carga de geometría STL o procedural con guarda contra race conditions
  useEffect(() => {
    const { previewGroup, concreteTextures, contactShadow } = threeRef.current;
    if (!previewGroup) return;

    const idSolicitud = ++solicitudCargaRef.current;

    const montarGeometria = (geometria: THREE.BufferGeometry) => {
      if (idSolicitud !== solicitudCargaRef.current || !threeRef.current.previewGroup) {
        geometria.dispose();
        return;
      }

      const mallasAnteriores = previewGroup.children.filter(
        (child) => child.type === 'Mesh' && child.userData?.isPlanterMesh
      );
      for (const obj of mallasAnteriores) {
        const malla = obj as THREE.Mesh;
        malla.geometry?.dispose();
        liberarMaterialesMalla(malla);
        previewGroup.remove(malla);
      }

      const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(colorRef.current),
        roughness: 0.88,
        metalness: 0.04,
        bumpMap: concreteTextures?.bumpMap ?? null,
        bumpScale: 0.0022,
        roughnessMap: concreteTextures?.roughnessMap ?? null,
      });

      const malla = new THREE.Mesh(geometria, material);
      malla.userData.isPlanterMesh = true;
      malla.castShadow = true;
      malla.receiveShadow = true;

      const factor = factorEscalaPorTalla(escalaRef.current);
      malla.scale.setScalar(factor);

      geometria.computeBoundingBox();
      if (contactShadow && geometria.boundingBox) {
        const tamano = new THREE.Vector3();
        geometria.boundingBox.getSize(tamano);
        const huella = Math.max(tamano.x, tamano.z, 0.2) * 1.45 * factor;
        contactShadow.scale.set(huella / 0.55, huella / 0.55, 1);
      }

      previewGroup.add(malla);
      threeRef.current.currentGeometry = geometria;
      threeRef.current.currentMesh = malla;
      setCargandoStl(false);
    };

    const MAX_TRIANGULOS_STL = 500_000;

    if (modoLab === 'stl-model' && urlStlSeleccionado) {
      setCargandoStl(true);
      const loader = new STLLoader();
      loader.load(
        urlStlSeleccionado,
        (geometria) => {
          const vertices = geometria.attributes.position?.count ?? 0;
          if (vertices / 3 > MAX_TRIANGULOS_STL) {
            geometria.dispose();
            montarGeometria(crearGeometriaLaboratorio('procedural-cylinder'));
            return;
          }
          normalizarGeometriaStl(geometria, 0.32);
          montarGeometria(geometria);
        },
        undefined,
        () => {
          montarGeometria(crearGeometriaLaboratorio('procedural-cylinder'));
        }
      );
    } else {
      montarGeometria(crearGeometriaLaboratorio(modoLab));
    }
  }, [modoLab, urlStlSeleccionado]);

  // Actualización reactiva de color y escala sin recargar geometría
  useEffect(() => {
    const malla = threeRef.current.currentMesh;
    const contactShadow = threeRef.current.contactShadow;
    if (!malla) return;

    (malla.material as THREE.MeshStandardMaterial).color.set(colorActivo);
    const factor = factorEscalaPorTalla(escalaSeleccionada);
    malla.scale.setScalar(factor);

    if (contactShadow && threeRef.current.currentGeometry?.boundingBox) {
      const tamano = new THREE.Vector3();
      threeRef.current.currentGeometry.boundingBox.getSize(tamano);
      const huella = Math.max(tamano.x, tamano.z, 0.2) * 1.45 * factor;
      contactShadow.scale.set(huella / 0.55, huella / 0.55, 1);
    }
  }, [colorActivo, escalaSeleccionada]);

  const restablecerCamara = useCallback(() => {
    const { camera, controls } = threeRef.current;
    if (camera && controls) {
      camera.position.set(0.32, 0.36, 0.78);
      controls.target.set(0, 0.15, 0);
      controls.update();
    }
  }, []);

  const iniciarWebXR = useCallback(async () => {
    setMensajeAr(null);
    const sistemaXr = obtenerSistemaXR();
    if (!sistemaXr) {
      setMensajeAr(
        'La Realidad Aumentada requiere Google Chrome en Android (con soporte ARCore) bajo conexión HTTPS. En este dispositivo puedes rotar e inspeccionar libremente el modelo 3D.'
      );
      return;
    }

    try {
      const sesion = await sistemaXr.requestSession('immersive-ar', {
        requiredFeatures: ['hit-test'],
        optionalFeatures: ['anchors', 'local-floor', 'dom-overlay'],
        domOverlay: { root: document.getElementById('cruda-ar-dom-overlay') },
      });

      const { renderer, previewGroup, arGroup, reticle, concreteTextures } = threeRef.current;
      if (!renderer) return;

      renderer.xr.setReferenceSpaceType('local');
      await renderer.xr.setSession(sesion as unknown as XRSession);
      threeRef.current.xrSession = sesion;

      if (previewGroup) previewGroup.visible = false;
      if (arGroup) {
        liberarGrupoThree(arGroup, false);
        arGroup.clear();
        arGroup.visible = true;
      }

      const viewerSpace = await sesion.requestReferenceSpace('viewer');
      threeRef.current.hitTestSource = await sesion.requestHitTestSource({ space: viewerSpace });

      sesion.addEventListener('select', async (evento: XRSelectEventLike) => {
        if (!reticle || !reticle.visible || !threeRef.current.currentGeometry) return;

        const frame = evento.frame;
        const refSpace = renderer.xr.getReferenceSpace();

        const material = new THREE.MeshStandardMaterial({
          color: new THREE.Color(colorRef.current),
          roughness: 0.88,
          metalness: 0.04,
          bumpMap: concreteTextures?.bumpMap ?? null,
          bumpScale: 0.0022,
        });
        const modelo = new THREE.Mesh(threeRef.current.currentGeometry, material);

        const pos = new THREE.Vector3();
        const quat = new THREE.Quaternion();
        const sc = new THREE.Vector3();
        reticle.matrix.decompose(pos, quat, sc);

        modelo.position.copy(pos);
        modelo.quaternion.copy(quat);
        modelo.scale.setScalar(factorEscalaPorTalla(escalaRef.current));

        const XRRigidTransformCtor = obtenerConstructorTransformXR();
        if (frame?.createAnchor && XRRigidTransformCtor) {
          try {
            const transform = new XRRigidTransformCtor(
              { x: pos.x, y: pos.y, z: pos.z },
              { x: quat.x, y: quat.y, z: quat.z, w: quat.w }
            );
            const anchor = await frame.createAnchor(transform, refSpace);
            modelo.userData.anchor = anchor;
          } catch (e) {
            console.warn('createAnchor omitido:', e);
          }
        }

        if (arGroup) {
          liberarGrupoThree(arGroup, false);
          arGroup.clear();
          arGroup.add(modelo);
          threeRef.current.placedAnchor = modelo;
        }

        reticle.visible = false;
        setGuiaAr('Matera anclada en el espacio. Camina a su alrededor o toca nuevamente para reubicarla.');
      });

      sesion.addEventListener('end', () => {
        arActivoRef.current = false;
        setArActivo(false);
        threeRef.current.xrSession = null;
        threeRef.current.hitTestSource = null;
        threeRef.current.placedAnchor = null;
        if (arGroup) {
          liberarGrupoThree(arGroup, false);
          arGroup.clear();
          arGroup.visible = false;
        }
        if (previewGroup) previewGroup.visible = true;
        if (reticle) reticle.visible = false;
        setGuiaAr(GUIA_AR_INICIAL);
      });

      arActivoRef.current = true;
      setArActivo(true);
    } catch (err: unknown) {
      setMensajeAr(`No fue posible iniciar la sesión AR: ${obtenerMensajeError(err, 'Dispositivo no compatible')}`);
    }
  }, []);

  const salirWebXR = useCallback(() => {
    if (threeRef.current.xrSession) {
      threeRef.current.xrSession.end().catch(() => {});
    }
  }, []);

  return {
    cargandoStl,
    arActivo,
    guiaAr,
    mensajeAr,
    errorWebgl,
    restablecerCamara,
    iniciarWebXR,
    salirWebXR,
  };
}
