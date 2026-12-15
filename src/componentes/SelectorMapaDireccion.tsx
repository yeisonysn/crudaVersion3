import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { CheckCircle2, LocateFixed, MapPin, Search } from 'lucide-react';

export interface SeleccionDireccionMapa {
  address: string;
  addressReference?: string;
  lat?: number;
  lng?: number;
  locationConfirmed?: boolean;
}

interface PropiedadesSelectorMapaDireccion {
  ciudad: string;
  direccion: string;
  referencia?: string;
  lat?: number;
  lng?: number;
  ubicacionConfirmada?: boolean;
  alCambiar: (datos: SeleccionDireccionMapa) => void;
}

interface SugerenciaDireccion {
  id: string;
  titulo: string;
  detalle: string;
  lat?: number;
  lng?: number;
  placeId?: string;
}

interface LeafletMinimo {
  map: (el: HTMLElement, opts?: Record<string, unknown>) => {
    setView: (coords: [number, number], zoom: number) => void;
    on: (ev: string, cb: (e: { latlng: { lat: number; lng: number } }) => void) => void;
    invalidateSize: () => void;
    remove: () => void;
  };
  tileLayer: (url: string, opts?: Record<string, unknown>) => { addTo: (m: unknown) => void };
  marker: (coords: [number, number], opts?: Record<string, unknown>) => {
    addTo: (m: unknown) => unknown;
    setLatLng: (coords: [number, number]) => void;
    getLatLng: () => { lat: number; lng: number };
    on: (ev: string, cb: () => void) => void;
  };
  divIcon: (opts: Record<string, unknown>) => unknown;
}

declare global {
  interface Window {
    L?: LeafletMinimo;
    google?: {
      maps?: {
        Map: new (el: HTMLElement, opts: Record<string, unknown>) => {
          setCenter: (pos: { lat: number; lng: number }) => void;
          setZoom: (z: number) => void;
          addListener: (ev: string, cb: (e: { latLng?: { lat: () => number; lng: () => number } }) => void) => void;
        };
        Marker: new (opts: Record<string, unknown>) => {
          setPosition: (pos: { lat: number; lng: number }) => void;
          getPosition: () => { lat: () => number; lng: () => number } | null;
          addListener: (ev: string, cb: () => void) => void;
        };
        Geocoder: new () => {
          geocode: (
            req: Record<string, unknown>,
            cb: (
              results: Array<{
                formatted_address?: string;
                geometry?: { location?: { lat: () => number; lng: () => number } };
              }> | null,
              status: string
            ) => void
          ) => void;
        };
        places?: {
          AutocompleteService: new () => {
            getPlacePredictions: (
              req: Record<string, unknown>,
              cb: (
                preds: Array<{
                  place_id: string;
                  description: string;
                  structured_formatting?: { main_text?: string; secondary_text?: string };
                }> | null,
                status: string
              ) => void
            ) => void;
          };
        };
      };
    };
  }
}

const GOOGLE_MAPS_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
let promesaLeaflet: Promise<LeafletMinimo> | null = null;
let promesaGoogleMaps: Promise<NonNullable<NonNullable<Window['google']>['maps']>> | null = null;

function centroPorCiudad(ciudad: string): [number, number] {
  const c = ciudad.trim().toLowerCase();
  if (c.includes('medell')) return [6.2442, -75.5812];
  if (c.includes('cali')) return [3.4516, -76.532];
  if (c.includes('barranquilla')) return [10.9685, -74.7813];
  if (c.includes('cartagena')) return [10.391, -75.4794];
  if (c.includes('bucaramanga')) return [7.1193, -73.1227];
  if (c.includes('pereira')) return [4.8087, -75.6906];
  return [4.6533, -74.0836];
}

function cargarLeaflet(): Promise<LeafletMinimo> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Solo disponible en navegador'));
  if (window.L) return Promise.resolve(window.L);
  if (promesaLeaflet) return promesaLeaflet;

  promesaLeaflet = new Promise<LeafletMinimo>((resolve, reject) => {
    if (!document.querySelector('link[data-cruda-leaflet="1"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      link.integrity = 'sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H';
      link.crossOrigin = 'anonymous';
      link.setAttribute('data-cruda-leaflet', '1');
      document.head.appendChild(link);
    }

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.integrity = 'sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH';
    script.crossOrigin = 'anonymous';
    script.async = true;
    script.onload = () => {
      if (window.L) {
        resolve(window.L);
      } else {
        promesaLeaflet = null;
        reject(new Error('Leaflet no quedó disponible.'));
      }
    };
    script.onerror = () => {
      promesaLeaflet = null;
      reject(new Error('No se pudo cargar el mapa interactivo.'));
    };
    document.head.appendChild(script);
  });

  return promesaLeaflet;
}

function cargarGoogleMaps(apiKey: string): Promise<NonNullable<NonNullable<Window['google']>['maps']>> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Solo disponible en navegador'));
  if (window.google?.maps?.places) return Promise.resolve(window.google.maps);
  if (promesaGoogleMaps) return promesaGoogleMaps;

  promesaGoogleMaps = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&language=es&region=CO`;
    script.async = true;
    script.onload = () => {
      if (window.google?.maps) {
        resolve(window.google.maps);
      } else {
        promesaGoogleMaps = null;
        reject(new Error('Google Maps no quedó disponible.'));
      }
    };
    script.onerror = () => {
      promesaGoogleMaps = null;
      reject(new Error('No se pudo cargar Google Maps.'));
    };
    document.head.appendChild(script);
  });

  return promesaGoogleMaps;
}

export const SelectorMapaDireccion: React.FC<PropiedadesSelectorMapaDireccion> = ({
  ciudad,
  direccion,
  referencia = '',
  lat,
  lng,
  ubicacionConfirmada = false,
  alCambiar,
}) => {
  const inputDirId = useId();
  const inputRefId = useId();
  const contenedorMapaRef = useRef<HTMLDivElement>(null);

  const motorGoogleRef = useRef<{
    map: InstanceType<NonNullable<NonNullable<Window['google']>['maps']>['Map']>;
    marker: InstanceType<NonNullable<NonNullable<Window['google']>['maps']>['Marker']>;
    geocoder: InstanceType<NonNullable<NonNullable<Window['google']>['maps']>['Geocoder']>;
    autocomplete: InstanceType<NonNullable<NonNullable<NonNullable<Window['google']>['maps']>['places']>['AutocompleteService']>;
  } | null>(null);

  const motorLeafletRef = useRef<{
    map: ReturnType<LeafletMinimo['map']>;
    marker: ReturnType<LeafletMinimo['marker']>;
  } | null>(null);

  const [usandoGoogle, setUsandoGoogle] = useState<boolean>(Boolean(GOOGLE_MAPS_KEY));
  const [mapaListo, setMapaListo] = useState<boolean>(false);
  const [errorMapa, setErrorMapa] = useState<string | null>(null);
  const [buscando, setBuscando] = useState<boolean>(false);
  const [ubicandoGps, setUbicandoGps] = useState<boolean>(false);
  const [sugerencias, setSugerencias] = useState<SugerenciaDireccion[]>([]);
  const [mensajeBusqueda, setMensajeBusqueda] = useState<string | null>(null);

  const direccionRef = useRef(direccion);
  const referenciaRef = useRef(referencia);
  direccionRef.current = direccion;
  referenciaRef.current = referencia;

  const moverMarcador = useCallback((nuevaLat: number, nuevaLng: number, zoom = 16) => {
    if (motorGoogleRef.current) {
      const pos = { lat: nuevaLat, lng: nuevaLng };
      motorGoogleRef.current.marker.setPosition(pos);
      motorGoogleRef.current.map.setCenter(pos);
      motorGoogleRef.current.map.setZoom(zoom);
    }
    if (motorLeafletRef.current) {
      motorLeafletRef.current.marker.setLatLng([nuevaLat, nuevaLng]);
      motorLeafletRef.current.map.setView([nuevaLat, nuevaLng], zoom);
    }
  }, []);

  const confirmarCoordenadas = useCallback(
    (nuevaLat: number, nuevaLng: number, nuevaDireccion?: string) => {
      alCambiar({
        address: nuevaDireccion ?? direccionRef.current,
        addressReference: referenciaRef.current,
        lat: Number(nuevaLat.toFixed(6)),
        lng: Number(nuevaLng.toFixed(6)),
        locationConfirmed: true,
      });
    },
    [alCambiar]
  );

  useEffect(() => {
    let cancelado = false;
    const contenedor = contenedorMapaRef.current;
    if (!contenedor) return;

    const [latDef, lngDef] =
      typeof lat === 'number' && typeof lng === 'number' ? [lat, lng] : centroPorCiudad(ciudad);
    const zoomInicial = typeof lat === 'number' && typeof lng === 'number' ? 16 : 12;

    const inicializarLeaflet = async () => {
      try {
        const L = await cargarLeaflet();
        if (cancelado || !contenedor) return;

        const map = L.map(contenedor, { zoomControl: true, attributionControl: false });
        map.setView([latDef, lngDef], zoomInicial);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
        }).addTo(map);

        const iconoPin = L.divIcon({
          className: 'cruda-map-pin',
          html: '<div style="width:18px;height:18px;border-radius:9999px;background:#D95D24;border:3px solid #FDFCFA;box-shadow:0 2px 8px rgba(0,0,0,0.45);"></div>',
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        });

        const marker = L.marker([latDef, lngDef], { draggable: true, icon: iconoPin });
        marker.addTo(map);

        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          confirmarCoordenadas(pos.lat, pos.lng);
          setMensajeBusqueda('Pin ajustado manualmente. Ubicación confirmada.');
        });

        map.on('click', (ev) => {
          marker.setLatLng([ev.latlng.lat, ev.latlng.lng]);
          confirmarCoordenadas(ev.latlng.lat, ev.latlng.lng);
          setMensajeBusqueda('Pin fijado en el mapa. Ubicación confirmada.');
        });

        motorLeafletRef.current = { map, marker };
        setUsandoGoogle(false);
        setMapaListo(true);
        setErrorMapa(null);
        window.setTimeout(() => {
          if (!cancelado) map.invalidateSize();
        }, 160);
      } catch (err: unknown) {
        if (!cancelado) {
          setErrorMapa(err instanceof Error ? err.message : 'No se pudo inicializar el mapa.');
        }
      }
    };

    const inicializar = async () => {
      if (GOOGLE_MAPS_KEY) {
        try {
          const gmaps = await cargarGoogleMaps(GOOGLE_MAPS_KEY);
          if (cancelado || !contenedor) return;

          const map = new gmaps.Map(contenedor, {
            center: { lat: latDef, lng: lngDef },
            zoom: zoomInicial,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: false,
          });
          const marker = new gmaps.Marker({
            position: { lat: latDef, lng: lngDef },
            map,
            draggable: true,
          });
          const geocoder = new gmaps.Geocoder();
          const autocomplete = gmaps.places ? new gmaps.places.AutocompleteService() : null;

          marker.addListener('dragend', () => {
            const pos = marker.getPosition();
            if (pos) {
              confirmarCoordenadas(pos.lat(), pos.lng());
              setMensajeBusqueda('Pin ajustado en Google Maps. Ubicación confirmada.');
            }
          });

          map.addListener('click', (ev) => {
            if (!ev.latLng) return;
            const nLat = ev.latLng.lat();
            const nLng = ev.latLng.lng();
            marker.setPosition({ lat: nLat, lng: nLng });
            confirmarCoordenadas(nLat, nLng);
            setMensajeBusqueda('Pin fijado en Google Maps. Ubicación confirmada.');
          });

          if (autocomplete) {
            motorGoogleRef.current = { map, marker, geocoder, autocomplete };
            setUsandoGoogle(true);
            setMapaListo(true);
            setErrorMapa(null);
            return;
          }
        } catch {
          // Respaldo automático a OpenStreetMap/Leaflet si Google falla
        }
      }
      await inicializarLeaflet();
    };

    inicializar();

    return () => {
      cancelado = true;
      motorLeafletRef.current?.map.remove();
      motorLeafletRef.current = null;
      motorGoogleRef.current = null;
    };
    // Solo inicializar una vez al montar el paso de envío
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (typeof lat === 'number' && typeof lng === 'number') return;
    const [cLat, cLng] = centroPorCiudad(ciudad);
    moverMarcador(cLat, cLng, 12);
  }, [ciudad, lat, lng, moverMarcador]);

  const buscarDireccion = async () => {
    const consulta = direccion.trim();
    if (!consulta) {
      setMensajeBusqueda('Escribe primero una dirección para ubicarla en el mapa.');
      return;
    }

    setBuscando(true);
    setMensajeBusqueda(null);
    setSugerencias([]);

    const textoCompleto = ciudad.trim() && !consulta.toLowerCase().includes(ciudad.trim().toLowerCase())
      ? `${consulta}, ${ciudad.trim()}, Colombia`
      : `${consulta}, Colombia`;

    try {
      if (usandoGoogle && motorGoogleRef.current) {
        const g = motorGoogleRef.current;
        const preds = await new Promise<SugerenciaDireccion[]>((resolve) => {
          g.autocomplete.getPlacePredictions(
            {
              input: textoCompleto,
              componentRestrictions: { country: 'co' },
            },
            (res, status) => {
              if (status !== 'OK' || !res) {
                resolve([]);
                return;
              }
              resolve(
                res.slice(0, 5).map((p) => ({
                  id: p.place_id,
                  placeId: p.place_id,
                  titulo: p.structured_formatting?.main_text || p.description,
                  detalle: p.structured_formatting?.secondary_text || '',
                }))
              );
            }
          );
        });

        if (preds.length > 0) {
          setSugerencias(preds);
          setMensajeBusqueda('Elige la dirección sugerida o mueve el pin si es necesario.');
          return;
        }
      }

      const resp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=co&limit=5&accept-language=es&q=${encodeURIComponent(textoCompleto)}`
      );
      if (!resp.ok) throw new Error('Error consultando mapa');
      const lista = (await resp.json()) as Array<{
        place_id: number;
        display_name: string;
        lat: string;
        lon: string;
      }>;

      if (!Array.isArray(lista) || lista.length === 0) {
        setMensajeBusqueda(
          'No encontramos esa dirección exacta; puedes mover el pin directo en el mapa hasta tu cuadra.'
        );
        return;
      }

      const items: SugerenciaDireccion[] = lista.map((item) => {
        const partes = item.display_name.split(',').map((s) => s.trim());
        return {
          id: String(item.place_id),
          titulo: partes.slice(0, 2).join(', ') || item.display_name,
          detalle: partes.slice(2, 5).join(', '),
          lat: Number(item.lat),
          lng: Number(item.lon),
        };
      });

      setSugerencias(items);
      const primero = items[0];
      if (typeof primero.lat === 'number' && typeof primero.lng === 'number') {
        moverMarcador(primero.lat, primero.lng, 16);
        confirmarCoordenadas(primero.lat, primero.lng);
        setMensajeBusqueda('Ubicación aproximada marcada. Verifica el pin o elige otra sugerencia.');
      }
    } catch {
      setMensajeBusqueda('No se pudo consultar el buscador; puedes fijar el pin haciendo clic en el mapa.');
    } finally {
      setBuscando(false);
    }
  };

  const seleccionarSugerencia = (item: SugerenciaDireccion) => {
    setSugerencias([]);
    if (item.placeId && motorGoogleRef.current) {
      motorGoogleRef.current.geocoder.geocode({ placeId: item.placeId }, (results, status) => {
        const loc = status === 'OK' && results?.[0]?.geometry?.location;
        if (loc) {
          const nLat = loc.lat();
          const nLng = loc.lng();
          moverMarcador(nLat, nLng, 17);
          confirmarCoordenadas(nLat, nLng, item.titulo);
          setMensajeBusqueda('Dirección confirmada en Google Maps.');
        }
      });
      return;
    }

    if (typeof item.lat === 'number' && typeof item.lng === 'number') {
      moverMarcador(item.lat, item.lng, 17);
      confirmarCoordenadas(item.lat, item.lng, direccion.trim() || item.titulo);
      setMensajeBusqueda('Ubicación marcada. Mueve el pin si deseas ajustar la puerta.');
    }
  };

  const usarMiUbicacion = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setMensajeBusqueda('Tu navegador no soporta geolocalización.');
      return;
    }
    setUbicandoGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUbicandoGps(false);
        const nLat = pos.coords.latitude;
        const nLng = pos.coords.longitude;
        moverMarcador(nLat, nLng, 17);
        confirmarCoordenadas(nLat, nLng);
        setMensajeBusqueda('Ubicación GPS fijada en el mapa.');
      },
      () => {
        setUbicandoGps(false);
        setMensajeBusqueda('No se pudo obtener tu GPS. Busca la dirección o mueve el pin.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="space-y-2.5">
      <div>
        <label htmlFor={inputDirId} className="block font-mono text-[11px] font-semibold uppercase tracking-wide text-[#2A2D2E] mb-1">
          Dirección de Entrega *
        </label>
        <div className="flex gap-1.5">
          <input
            id={inputDirId}
            name="address-line1"
            type="text"
            autoComplete="street-address"
            required
            value={direccion}
            onChange={(e) =>
              alCambiar({
                address: e.target.value,
                addressReference: referencia,
                lat,
                lng,
                locationConfirmed: false,
              })
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                buscarDireccion();
              }
            }}
            placeholder="Ej. Calle 85 # 14-20 o Carrera 11 # 93-40"
            className="flex-1 bg-[#FAF8F5] border border-[#D4CFC5] p-2.5 text-[13px] text-[#111313] placeholder:text-[#8C8C87] focus:border-[#111313] outline-none"
          />
          <button
            type="button"
            disabled={buscando}
            onClick={buscarDireccion}
            className="px-3.5 py-2.5 bg-[#111313] hover:bg-[#2B2D2D] disabled:opacity-50 text-[#FDFCFA] font-mono text-[11px] uppercase tracking-wider inline-flex items-center gap-1.5 shrink-0 transition-colors"
            title="Buscar dirección en el mapa"
          >
            <Search className="w-3.5 h-3.5 text-[#B6A17E]" aria-hidden="true" />
            <span>{buscando ? 'Buscando...' : 'Buscar'}</span>
          </button>
        </div>

        {sugerencias.length > 0 && (
          <ul
            role="listbox"
            aria-label="Sugerencias de dirección"
            className="mt-1 border border-[#111313] bg-[#FDFCFA] divide-y divide-[#EAE5DC] max-h-40 overflow-y-auto shadow-lg"
          >
            {sugerencias.map((sug) => (
              <li key={sug.id}>
                <button
                  type="button"
                  onClick={() => seleccionarSugerencia(sug)}
                  className="w-full px-2.5 py-2 text-left hover:bg-[#FAF8F5] flex items-start gap-2 text-xs"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#D95D24] shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block font-medium text-[#111313] truncate">{sug.titulo}</span>
                    {sug.detalle && (
                      <span className="block font-mono text-[11px] text-[#454748] truncate">
                        {sug.detalle}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border border-[#D4CFC5] bg-[#FAF8F5] p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-mono text-[11px]">
            {ubicacionConfirmada && typeof lat === 'number' && typeof lng === 'number' ? (
              <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Ubicación confirmada ({lat.toFixed(4)}, {lng.toFixed(4)})</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[#4A4031] font-medium">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-[#D95D24]" aria-hidden="true" />
                <span>Busca o toca el mapa para confirmar el punto exacto</span>
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={ubicandoGps}
            onClick={usarMiUbicacion}
            className="px-2.5 py-1 border border-[#D4CFC5] bg-[#FDFCFA] hover:border-[#111313] font-mono text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1 text-[#191B1B]"
          >
            <LocateFixed className="w-3.5 h-3.5 text-[#4A4031]" aria-hidden="true" />
            <span>{ubicandoGps ? 'Ubicando...' : 'Mi ubicación'}</span>
          </button>
        </div>

        <div className="relative w-full h-44 border border-[#D4CFC5] bg-[#EAE8E1] overflow-hidden">
          <div ref={contenedorMapaRef} className="w-full h-full" />
          {!mapaListo && !errorMapa && (
            <div className="absolute inset-0 flex items-center justify-center font-mono text-[11px] text-[#2A2D2E] bg-[#FAF8F5]/80">
              Cargando mapa interactivo...
            </div>
          )}
          {errorMapa && (
            <div className="absolute inset-0 flex items-center justify-center p-3 text-center font-mono text-[11px] text-red-700 bg-red-50">
              {errorMapa}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#454748]">
          <span>
            {mensajeBusqueda ||
              'Arrastra el pin naranja o haz clic en el mapa si la dirección cayó media cuadra corrida.'}
          </span>
          <span className="shrink-0 uppercase font-semibold text-[#2A2D2E]">
            {usandoGoogle ? 'Google Maps' : 'OpenStreetMap'}
          </span>
        </div>
      </div>

      <div>
        <label htmlFor={inputRefId} className="block font-mono text-[11px] font-semibold uppercase tracking-wide text-[#2A2D2E] mb-1">
          Apto / Torre / Portería / Referencia (Opcional)
        </label>
        <input
          id={inputRefId}
          name="address-line2"
          type="text"
          autoComplete="address-line2"
          value={referencia}
          onChange={(e) =>
            alCambiar({
              address: direccion,
              addressReference: e.target.value,
              lat,
              lng,
              locationConfirmed: ubicacionConfirmada,
            })
          }
          placeholder="Ej. Torre 2 Apto 405, dejar en portería o casa esquinera gris"
          className="w-full bg-[#FAF8F5] border border-[#D4CFC5] p-2.5 text-[13px] text-[#111313] placeholder:text-[#8C8C87] focus:border-[#111313] outline-none"
        />
      </div>
    </div>
  );
};
