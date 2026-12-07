import { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import api from '../../api/client';
import { extractApiError } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Modal from '../../components/ui/Modal';

const TABS = [
  { id: 'personales', label: '1. Datos Personales' },
  { id: 'contacto', label: '2. Contacto (+591)' },
  { id: 'comercial', label: '3. Comercial y Notas' },
];

const ETIQUETAS_SUGERIDAS = ['VIP', 'Frecuente', 'Mayorista', 'Nuevo'];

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

export default function ClienteModal({ abierto, onClose, clienteEditar, onGuardado }) {
  const toast = useToast();
  const [tab, setTab] = useState('personales');
  const [form, setForm] = useState(FORM_BASE);
  const [duplicadoAviso, setDuplicadoAviso] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    setTab('personales');
    setDuplicadoAviso('');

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
    } else {
      setForm(FORM_BASE);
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

  return (
    <Modal
      abierto={abierto}
      onClose={onClose}
      size="lg"
      titulo={clienteEditar ? `Editar Clienta: ${clienteEditar.nombre_completo}` : 'Registrar Nueva Clienta'}
      subtitulo="Ficha integral con teléfonos de Bolivia y preferencias comerciales"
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
