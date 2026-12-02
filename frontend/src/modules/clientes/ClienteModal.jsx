import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { AlertCircle, MapPin, Plus, Star, Trash2 } from 'lucide-react';
import api from '../../api/client';
import { extractApiError } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Modal from '../../components/ui/Modal';

const TABS = [
  { id: 'personales', label: '1. Datos Personales' },
  { id: 'contacto', label: '2. Contacto (+591)' },
  { id: 'direcciones', label: '3. Entrega y Mapa' },
  { id: 'comercial', label: '4. Comercial y Notas' },
];

const CIUDADES_BOLIVIA = {
  'Santa Cruz': [-17.7833, -63.1821],
  'La Paz': [-16.5, -68.15],
  Cochabamba: [-17.3935, -66.157],
  Tarija: [-21.5355, -64.7296],
  Sucre: [-19.0196, -65.262],
  Oruro: [-17.9833, -67.15],
  Potosí: [-19.5836, -65.7531],
  Trinidad: [-14.8333, -64.9],
  Cobija: [-11.0267, -68.7692],
};

const ETIQUETAS_SUGERIDAS = ['VIP', 'Frecuente', 'Mayorista', 'Envío Express', 'Nuevo'];

const FORM_BASE = {
  tipo_cliente: 'persona',
  nombre: '',
  apellido: '',
  ci_nit: '',
  fecha_nacimiento: '',
  telefono: '',
  telefono_alternativo: '',
  email: '',
  canal_preferido: 'whatsapp',
  origen: 'whatsapp',
  etiquetas: [],
  notas: '',
  estado: true,
};

function LeafletPicker({ latitud, longitud, ciudad, onSelect }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const fallback = CIUDADES_BOLIVIA[ciudad] || [-17.7833, -63.1821];
    const startLat = latitud ?? fallback[0];
    const startLng = longitud ?? fallback[1];

    const map = L.map(containerRef.current).setView([startLat, startLng], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
    }).addTo(map);

    const marker = L.circleMarker([startLat, startLng], {
      radius: 9,
      color: '#9B1B56',
      fillColor: '#C82471',
      fillOpacity: 0.9,
      weight: 3,
    }).addTo(map);

    map.on('click', (e) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      marker.setLatLng([lat, lng]);
      onSelect(lat, lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    setTimeout(() => map.invalidateSize(), 200);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    if (latitud && longitud) {
      markerRef.current.setLatLng([latitud, longitud]);
      mapRef.current.setView([latitud, longitud], 14);
    } else if (CIUDADES_BOLIVIA[ciudad]) {
      const [cLat, cLng] = CIUDADES_BOLIVIA[ciudad];
      markerRef.current.setLatLng([cLat, cLng]);
      mapRef.current.setView([cLat, cLng], 12);
    }
  }, [latitud, longitud, ciudad]);

  return (
    <div className="space-y-1.5">
      <div
        ref={containerRef}
        className="w-full h-56 rounded-xl border border-line z-0 overflow-hidden"
      />
      <p className="text-[11px] text-muted flex items-center gap-1">
        <MapPin className="w-3.5 h-3.5 text-primary" />
        Haz clic en el mapa para fijar el punto exacto de entrega en Bolivia.
      </p>
    </div>
  );
}

export default function ClienteModal({ abierto, onClose, clienteEditar, onGuardado }) {
  const toast = useToast();
  const [tab, setTab] = useState('personales');
  const [form, setForm] = useState(FORM_BASE);
  const [direcciones, setDirecciones] = useState([
    {
      alias: 'Casa',
      ciudad: 'Santa Cruz',
      zona: '',
      calle: '',
      referencia: '',
      latitud: -17.7833,
      longitud: -63.1821,
      es_principal: true,
    },
  ]);
  const [dirActivaIdx, setDirActivaIdx] = useState(0);
  const [duplicadoAviso, setDuplicadoAviso] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    setTab('personales');
    setDuplicadoAviso('');
    setDirActivaIdx(0);

    if (clienteEditar) {
      setForm({
        tipo_cliente: clienteEditar.tipo_cliente || 'persona',
        nombre: clienteEditar.nombre || '',
        apellido: clienteEditar.apellido || '',
        ci_nit: clienteEditar.ci_nit || '',
        fecha_nacimiento: clienteEditar.fecha_nacimiento
          ? String(clienteEditar.fecha_nacimiento).slice(0, 10)
          : '',
        telefono: (clienteEditar.telefono || '').replace(/^\+591\s*/, ''),
        telefono_alternativo: (clienteEditar.telefono_alternativo || '').replace(/^\+591\s*/, ''),
        email: clienteEditar.email || '',
        canal_preferido: clienteEditar.canal_preferido || 'whatsapp',
        origen: clienteEditar.origen || 'whatsapp',
        etiquetas: Array.isArray(clienteEditar.etiquetas) ? clienteEditar.etiquetas : [],
        notas: clienteEditar.notas || '',
        estado: Boolean(clienteEditar.estado),
      });

      if (clienteEditar.direcciones && clienteEditar.direcciones.length > 0) {
        setDirecciones(
          clienteEditar.direcciones.map((d) => ({
            id_direccion: d.id_direccion,
            alias: d.alias || 'Casa',
            ciudad: d.ciudad || 'Santa Cruz',
            zona: d.zona || '',
            calle: d.calle || '',
            referencia: d.referencia || '',
            latitud: d.latitud ?? -17.7833,
            longitud: d.longitud ?? -63.1821,
            es_principal: Boolean(d.es_principal),
          }))
        );
      } else {
        setDirecciones([
          {
            alias: 'Casa',
            ciudad: 'Santa Cruz',
            zona: '',
            calle: clienteEditar.direccion || '',
            referencia: '',
            latitud: -17.7833,
            longitud: -63.1821,
            es_principal: true,
          },
        ]);
      }
    } else {
      setForm(FORM_BASE);
      setDirecciones([
        {
          alias: 'Casa',
          ciudad: 'Santa Cruz',
          zona: '',
          calle: '',
          referencia: '',
          latitud: -17.7833,
          longitud: -63.1821,
          es_principal: true,
        },
      ]);
    }
  }, [abierto, clienteEditar]);

  const verificarDuplicado = async (campo, valor) => {
    if (!valor || valor.trim().length < 5) {
      setDuplicadoAviso('');
      return;
    }
    try {
      const res = await api.post('/clientes/verificar-duplicado', {
        id_cliente: clienteEditar?.id_cliente || undefined,
        [campo]: valor.trim(),
      });
      if (res.data.duplicado) {
        setDuplicadoAviso(res.data.mensaje);
      } else {
        setDuplicadoAviso('');
      }
    } catch {
      // Silencioso en validación auxiliar
    }
  };

  const toggleEtiqueta = (etq) => {
    setForm((prev) => ({
      ...prev,
      etiquetas: prev.etiquetas.includes(etq)
        ? prev.etiquetas.filter((e) => e !== etq)
        : [...prev.etiquetas, etq],
    }));
  };

  const agregarDireccion = () => {
    setDirecciones((prev) => {
      const next = [
        ...prev,
        {
          alias: `Dirección ${prev.length + 1}`,
          ciudad: 'Santa Cruz',
          zona: '',
          calle: '',
          referencia: '',
          latitud: -17.7833,
          longitud: -63.1821,
          es_principal: prev.length === 0,
        },
      ];
      setDirActivaIdx(next.length - 1);
      return next;
    });
  };

  const eliminarDireccion = (idx) => {
    setDirecciones((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (next.length > 0 && !next.some((d) => d.es_principal)) {
        next[0].es_principal = true;
      }
      setDirActivaIdx(Math.max(0, Math.min(idx, next.length - 1)));
      return next;
    });
  };

  const actualizarDir = (idx, campo, valor) => {
    setDirecciones((prev) =>
      prev.map((d, i) => {
        if (campo === 'es_principal') {
          return { ...d, es_principal: i === idx };
        }
        return i === idx ? { ...d, [campo]: valor } : d;
      })
    );
  };

  const guardar = async (e) => {
    e.preventDefault();
    if (!form.nombre.trim() || !form.apellido.trim() || !form.telefono.trim()) {
      toast.error('Nombre, apellido y teléfono móvil son obligatorios.');
      return;
    }

    setGuardando(true);
    try {
      const payload = {
        ...form,
        fecha_nacimiento: form.fecha_nacimiento || null,
        ci_nit: form.ci_nit.trim() || null,
        email: form.email.trim() || null,
        telefono_alternativo: form.telefono_alternativo.trim() || null,
        direcciones: direcciones.filter((d) => d.calle.trim() || d.zona.trim()),
      };

      const res = clienteEditar
        ? await api.put(`/clientes/${clienteEditar.id_cliente}`, payload)
        : await api.post('/clientes', payload);

      toast.exito(res.data.message);
      onGuardado?.(res.data.cliente);
      onClose();
    } catch (err) {
      toast.error(extractApiError(err, 'Verifica los datos del cliente.'));
    } finally {
      setGuardando(false);
    }
  };

  const dirActual = direcciones[dirActivaIdx] || direcciones[0];

  return (
    <Modal
      abierto={abierto}
      onClose={onClose}
      size="lg"
      titulo={clienteEditar ? `Editar Clienta: ${clienteEditar.nombre_completo}` : 'Registrar Nueva Clienta'}
      subtitulo="Ficha integral con teléfonos de Bolivia y ubicaciones de entrega"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-wine hover:bg-peach-light transition"
          >
            Cancelar
          </button>
          <button type="submit" form="form-cliente" disabled={guardando} className="btn-boutique">
            {guardando ? 'Guardando...' : clienteEditar ? 'Guardar Cambios' : 'Registrar Clienta'}
          </button>
        </>
      }
    >
      <form id="form-cliente" onSubmit={guardar} className="space-y-4">
        {/* Pestañas */}
        <div className="flex flex-wrap gap-1.5 border-b border-line pb-3">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-grad-accent text-white shadow-xs'
                  : 'bg-appBg text-wine hover:bg-peach-light'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {duplicadoAviso && (
          <div className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning-bg px-3.5 py-2.5 text-xs font-semibold text-warning">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{duplicadoAviso}</span>
          </div>
        )}

        {/* TAB 1 */}
        {tab === 'personales' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-boutique">Tipo de Cliente</label>
              <select
                value={form.tipo_cliente}
                onChange={(e) => setForm((f) => ({ ...f, tipo_cliente: e.target.value }))}
                className="input-boutique"
              >
                <option value="persona">Persona Natural</option>
                <option value="empresa">Empresa / Boutique Mayorista</option>
              </select>
            </div>
            <div>
              <label className="label-boutique">CI / NIT</label>
              <input
                type="text"
                value={form.ci_nit}
                onChange={(e) => setForm((f) => ({ ...f, ci_nit: e.target.value }))}
                placeholder="Ej: 8945123 SC"
                className="input-boutique"
              />
            </div>
            <div>
              <label className="label-boutique">Nombre *</label>
              <input
                type="text"
                required
                value={form.nombre}
                onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                className="input-boutique"
              />
            </div>
            <div>
              <label className="label-boutique">Apellido *</label>
              <input
                type="text"
                required
                value={form.apellido}
                onChange={(e) => setForm((f) => ({ ...f, apellido: e.target.value }))}
                className="input-boutique"
              />
            </div>
            <div>
              <label className="label-boutique">Fecha de Nacimiento</label>
              <input
                type="date"
                value={form.fecha_nacimiento}
                onChange={(e) => setForm((f) => ({ ...f, fecha_nacimiento: e.target.value }))}
                className="input-boutique"
              />
            </div>
            {clienteEditar && (
              <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-appBg px-4 py-2.5 self-end cursor-pointer">
                <span className="text-sm font-bold text-wine">Clienta Activa</span>
                <input
                  type="checkbox"
                  checked={form.estado}
                  onChange={(e) => setForm((f) => ({ ...f, estado: e.target.checked }))}
                  className="h-5 w-5 accent-primary rounded"
                />
              </label>
            )}
          </div>
        )}

        {/* TAB 2 */}
        {tab === 'contacto' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-boutique">Celular Bolivia (+591) *</label>
              <div className="flex">
                <span className="inline-flex items-center rounded-l-xl border border-r-0 border-line bg-peach-light px-3 text-xs font-bold text-wine">
                  +591
                </span>
                <input
                  type="text"
                  required
                  value={form.telefono}
                  onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))}
                  onBlur={() => verificarDuplicado('telefono', form.telefono)}
                  placeholder="71234567"
                  className="input-boutique rounded-l-none"
                />
              </div>
              <p className="text-[11px] text-muted mt-1">8 dígitos iniciando con 6 o 7.</p>
            </div>

            <div>
              <label className="label-boutique">Teléfono Alternativo</label>
              <input
                type="text"
                value={form.telefono_alternativo}
                onChange={(e) => setForm((f) => ({ ...f, telefono_alternativo: e.target.value }))}
                placeholder="Opcional (7 u 8 dígitos)"
                className="input-boutique"
              />
            </div>

            <div>
              <label className="label-boutique">Correo Electrónico</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                onBlur={() => verificarDuplicado('email', form.email)}
                placeholder="clienta@correo.com"
                className="input-boutique"
              />
            </div>

            <div>
              <label className="label-boutique">Canal Preferido</label>
              <select
                value={form.canal_preferido}
                onChange={(e) => setForm((f) => ({ ...f, canal_preferido: e.target.value }))}
                className="input-boutique"
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="llamada">Llamada Telefónica</option>
                <option value="correo">Correo Electrónico</option>
              </select>
            </div>
          </div>
        )}

        {/* TAB 3 */}
        {tab === 'direcciones' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {direcciones.map((d, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setDirActivaIdx(idx)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                      idx === dirActivaIdx
                        ? 'border-primary bg-peach-light text-primary'
                        : 'border-line bg-white text-wine'
                    }`}
                  >
                    {d.es_principal && <Star className="w-3 h-3 fill-primary text-primary" />}
                    {d.alias || `Dir ${idx + 1}`}
                  </button>
                ))}
              </div>
              <button type="button" onClick={agregarDireccion} className="btn-outline-boutique py-1.5 px-3 text-xs">
                <Plus className="w-3.5 h-3.5" /> Nueva Dirección
              </button>
            </div>

            {dirActual && (
              <div className="rounded-xl border border-line bg-appBg/50 p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="label-boutique">Alias</label>
                    <input
                      type="text"
                      value={dirActual.alias}
                      onChange={(e) => actualizarDir(dirActivaIdx, 'alias', e.target.value)}
                      placeholder="Casa, Oficina..."
                      className="input-boutique"
                    />
                  </div>
                  <div>
                    <label className="label-boutique">Ciudad</label>
                    <select
                      value={dirActual.ciudad}
                      onChange={(e) => {
                        const c = e.target.value;
                        actualizarDir(dirActivaIdx, 'ciudad', c);
                        if (CIUDADES_BOLIVIA[c]) {
                          actualizarDir(dirActivaIdx, 'latitud', CIUDADES_BOLIVIA[c][0]);
                          actualizarDir(dirActivaIdx, 'longitud', CIUDADES_BOLIVIA[c][1]);
                        }
                      }}
                      className="input-boutique"
                    >
                      {Object.keys(CIUDADES_BOLIVIA).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label-boutique">Zona / Barrio</label>
                    <input
                      type="text"
                      value={dirActual.zona}
                      onChange={(e) => actualizarDir(dirActivaIdx, 'zona', e.target.value)}
                      placeholder="Ej: Equipetrol, Sopocachi"
                      className="input-boutique"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="label-boutique">Calle / Avenida y N°</label>
                    <input
                      type="text"
                      value={dirActual.calle}
                      onChange={(e) => actualizarDir(dirActivaIdx, 'calle', e.target.value)}
                      placeholder="Av. San Martín #450"
                      className="input-boutique"
                    />
                  </div>
                  <div>
                    <label className="label-boutique">Referencia</label>
                    <input
                      type="text"
                      value={dirActual.referencia}
                      onChange={(e) => actualizarDir(dirActivaIdx, 'referencia', e.target.value)}
                      placeholder="Portón blanco, frente a plaza"
                      className="input-boutique"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-wine cursor-pointer">
                    <input
                      type="checkbox"
                      checked={dirActual.es_principal}
                      onChange={() => actualizarDir(dirActivaIdx, 'es_principal', true)}
                      className="h-4 w-4 accent-primary"
                    />
                    Marcar como dirección principal
                  </label>
                  {direcciones.length > 1 && (
                    <button
                      type="button"
                      onClick={() => eliminarDireccion(dirActivaIdx)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-danger hover:underline"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Quitar esta dirección
                    </button>
                  )}
                </div>

                <LeafletPicker
                  latitud={dirActual.latitud}
                  longitud={dirActual.longitud}
                  ciudad={dirActual.ciudad}
                  onSelect={(lat, lng) => {
                    actualizarDir(dirActivaIdx, 'latitud', lat);
                    actualizarDir(dirActivaIdx, 'longitud', lng);
                  }}
                />
              </div>
            )}
          </div>
        )}

        {/* TAB 4 */}
        {tab === 'comercial' && (
          <div className="space-y-4">
            <div>
              <label className="label-boutique">Canal de Captación / Origen</label>
              <select
                value={form.origen}
                onChange={(e) => setForm((f) => ({ ...f, origen: e.target.value }))}
                className="input-boutique"
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="instagram">Instagram</option>
                <option value="facebook">Facebook</option>
                <option value="tiktok">TikTok</option>
                <option value="tienda_fisica">Tienda Física</option>
                <option value="referido">Referido</option>
                <option value="otro">Otro</option>
              </select>
            </div>

            <div>
              <label className="label-boutique">Etiquetas</label>
              <div className="flex flex-wrap gap-2">
                {ETIQUETAS_SUGERIDAS.map((etq) => {
                  const activa = form.etiquetas.includes(etq);
                  return (
                    <button
                      key={etq}
                      type="button"
                      onClick={() => toggleEtiqueta(etq)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition ${
                        activa
                          ? 'bg-grad-accent text-white border-transparent'
                          : 'bg-white border-line text-wine hover:bg-peach-light'
                      }`}
                    >
                      {etq}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="label-boutique">Notas / Preferencias de Talla</label>
              <textarea
                rows={3}
                maxLength={1000}
                value={form.notas}
                onChange={(e) => setForm((f) => ({ ...f, notas: e.target.value }))}
                placeholder="Ej: Prefiere tallas M en blusas, colores pasteles..."
                className="input-boutique resize-none"
              />
            </div>
          </div>
        )}
      </form>
    </Modal>
  );
}
