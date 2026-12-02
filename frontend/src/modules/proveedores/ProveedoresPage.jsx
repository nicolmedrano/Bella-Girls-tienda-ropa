import { useCallback, useEffect, useState } from 'react';
import { Edit3, Eye, Plus, Power, Search, Truck, X } from 'lucide-react';
import api from '../../api/client';
import { extractApiError, formatDate, formatMoney } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Pagination from '../../components/ui/Pagination';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';

const FORM_INICIAL = {
  nombre_empresa: '',
  contacto: '',
  telefono: '',
  email: '',
  direccion: '',
};

export default function ProveedoresPage() {
  const toast = useToast();

  const [proveedores, setProveedores] = useState([]);
  const [meta, setMeta] = useState(null);
  const [buscar, setBuscar] = useState('');
  const [page, setPage] = useState(1);
  const [cargando, setCargando] = useState(true);

  const [modalForm, setModalForm] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(FORM_INICIAL);
  const [guardando, setGuardando] = useState(false);

  const [detalleProveedor, setDetalleProveedor] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await api.get('/proveedores', {
        params: { buscar: buscar.trim() || undefined, page },
      });
      setProveedores(res.data.proveedores.data || []);
      setMeta(res.data.proveedores);
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudieron cargar los proveedores.'));
    } finally {
      setCargando(false);
    }
  }, [buscar, page, toast]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const abrirCrear = () => {
    setEditando(null);
    setForm(FORM_INICIAL);
    setModalForm(true);
  };

  const abrirEditar = (p) => {
    setEditando(p);
    setForm({
      nombre_empresa: p.nombre_empresa || '',
      contacto: p.contacto || '',
      telefono: p.telefono || '',
      email: p.email || '',
      direccion: p.direccion || '',
    });
    setModalForm(true);
  };

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    try {
      const res = editando
        ? await api.put(`/proveedores/${editando.id_proveedor}`, form)
        : await api.post('/proveedores', form);
      toast.exito(res.data.message);
      setModalForm(false);
      cargar();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setGuardando(false);
    }
  };

  const toggleEstado = async (p) => {
    try {
      const res = await api.patch(`/proveedores/${p.id_proveedor}/estado`);
      toast.exito(res.data.message);
      cargar();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const verHistorial = async (p) => {
    try {
      const res = await api.get(`/proveedores/${p.id_proveedor}`);
      setDetalleProveedor(res.data.proveedor);
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-wine">Proveedores</h1>
          <p className="text-sm text-muted">Directorio de marcas y distribuidores de mercadería.</p>
        </div>
        <button type="button" onClick={abrirCrear} className="btn-boutique">
          <Plus className="w-4 h-4" /> Nuevo Proveedor
        </button>
      </div>

      {/* Buscador */}
      <div className="card-boutique p-4 flex gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={buscar}
            onChange={(e) => {
              setBuscar(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar empresa, contacto, teléfono o correo..."
            className="input-boutique pl-10"
          />
        </div>
        {buscar && (
          <button
            type="button"
            onClick={() => {
              setBuscar('');
              setPage(1);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-line px-3.5 py-2.5 text-xs font-bold text-wine hover:bg-peach-light"
          >
            <X className="w-4 h-4" /> Limpiar
          </button>
        )}
      </div>

      {/* Tabla */}
      <div className="card-boutique overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="thead-pink text-xs font-bold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="px-4 py-3.5">Empresa</th>
                <th className="px-4 py-3.5">Contacto</th>
                <th className="px-4 py-3.5">Teléfono / Email</th>
                <th className="px-4 py-3.5 text-center">Compras</th>
                <th className="px-4 py-3.5 text-center">Estado</th>
                <th className="px-4 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {cargando ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted">
                    Cargando proveedores...
                  </td>
                </tr>
              ) : proveedores.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState icono={Truck} titulo="Sin proveedores registrados" />
                  </td>
                </tr>
              ) : (
                proveedores.map((p) => (
                  <tr key={p.id_proveedor} className="hover:bg-peach-light/30 transition">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-wine">{p.nombre_empresa}</p>
                      {p.direccion && <p className="text-xs text-muted">{p.direccion}</p>}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-wine">{p.contacto}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-wine">{p.telefono}</p>
                      {p.email && <p className="text-xs text-muted">{p.email}</p>}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <Badge variante="primary">{p.compras_count ?? 0}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <Badge variante={p.estado ? 'success' : 'danger'}>
                        {p.estado ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => verHistorial(p)}
                          title="Ver compras del proveedor"
                          className="p-2 rounded-lg border border-line text-wine hover:bg-peach-light hover:text-primary"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => abrirEditar(p)}
                          title="Editar proveedor"
                          className="p-2 rounded-lg border border-line text-wine hover:bg-peach-light hover:text-primary"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleEstado(p)}
                          title={p.estado ? 'Desactivar' : 'Activar'}
                          className={`p-2 rounded-lg border border-line ${
                            p.estado ? 'text-warning hover:bg-warning-bg' : 'text-success hover:bg-success-bg'
                          }`}
                        >
                          <Power className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      {/* Modal Form */}
      <Modal
        abierto={modalForm}
        onClose={() => setModalForm(false)}
        titulo={editando ? `Editar: ${editando.nombre_empresa}` : 'Nuevo Proveedor'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalForm(false)}
              className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-wine hover:bg-peach-light"
            >
              Cancelar
            </button>
            <button type="submit" form="form-prov" disabled={guardando} className="btn-boutique">
              {guardando ? 'Guardando...' : 'Guardar'}
            </button>
          </>
        }
      >
        <form id="form-prov" onSubmit={guardar} className="space-y-4">
          <div>
            <label className="label-boutique">Nombre de la Empresa *</label>
            <input
              type="text"
              required
              value={form.nombre_empresa}
              onChange={(e) => setForm((f) => ({ ...f, nombre_empresa: e.target.value }))}
              className="input-boutique"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-boutique">Persona de Contacto *</label>
              <input
                type="text"
                required
                value={form.contacto}
                onChange={(e) => setForm((f) => ({ ...f, contacto: e.target.value }))}
                className="input-boutique"
              />
            </div>
            <div>
              <label className="label-boutique">Teléfono *</label>
              <input
                type="text"
                required
                value={form.telefono}
                onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))}
                className="input-boutique"
              />
            </div>
          </div>
          <div>
            <label className="label-boutique">Correo Electrónico</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="input-boutique"
            />
          </div>
          <div>
            <label className="label-boutique">Dirección</label>
            <input
              type="text"
              value={form.direccion}
              onChange={(e) => setForm((f) => ({ ...f, direccion: e.target.value }))}
              className="input-boutique"
            />
          </div>
        </form>
      </Modal>

      {/* Modal Compras del Proveedor */}
      <Modal
        abierto={Boolean(detalleProveedor)}
        onClose={() => setDetalleProveedor(null)}
        titulo={detalleProveedor?.nombre_empresa}
        subtitulo={`Contacto: ${detalleProveedor?.contacto} · ${detalleProveedor?.telefono}`}
        size="lg"
      >
        {(detalleProveedor?.compras || []).length === 0 ? (
          <p className="text-sm text-muted py-6 text-center">No hay compras registradas con este proveedor.</p>
        ) : (
          <div className="overflow-x-auto border border-line rounded-xl">
            <table className="w-full text-sm text-left">
              <thead className="thead-pink text-xs font-bold uppercase border-b border-line">
                <tr>
                  <th className="px-3.5 py-2.5">Comprobante</th>
                  <th className="px-3.5 py-2.5">Fecha</th>
                  <th className="px-3.5 py-2.5 text-right">Total</th>
                  <th className="px-3.5 py-2.5 text-center">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {detalleProveedor.compras.map((c) => (
                  <tr key={c.id_compra}>
                    <td className="px-3.5 py-2.5 font-mono font-bold text-wine">#{c.numero_comprobante}</td>
                    <td className="px-3.5 py-2.5 text-xs text-muted">{formatDate(c.fecha_compra, true)}</td>
                    <td className="px-3.5 py-2.5 text-right font-bold text-primary">
                      {formatMoney(c.total)}
                    </td>
                    <td className="px-3.5 py-2.5 text-center">
                      <Badge variante={c.estado === 'anulada' ? 'danger' : 'success'}>
                        {c.estado}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
}
