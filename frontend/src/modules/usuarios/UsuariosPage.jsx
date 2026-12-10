import { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, Power, Search, ShieldCheck, UserCog, X } from 'lucide-react';
import api from '../../api/client';
import { extractApiError } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Pagination from '../../components/ui/Pagination';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';

const FORM_INICIAL = {
  nombre: '',
  apellido: '',
  usuario: '',
  password: '',
  rol: 'vendedor',
};

export default function UsuariosPage() {
  const toast = useToast();

  const [usuarios, setUsuarios] = useState([]);
  const [meta, setMeta] = useState(null);
  const [buscar, setBuscar] = useState('');
  const [page, setPage] = useState(1);
  const [cargando, setCargando] = useState(true);

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(FORM_INICIAL);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await api.get('/usuarios', {
        params: { buscar: buscar.trim() || undefined, page },
      });
      setUsuarios(res.data.usuarios.data || []);
      setMeta(res.data.usuarios);
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudieron cargar los usuarios.'));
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
    setModalAbierto(true);
  };

  const abrirEditar = (u) => {
    setEditando(u);
    setForm({
      nombre: u.nombre || '',
      apellido: u.apellido || '',
      usuario: u.usuario || '',
      password: '',
      rol: u.rol || 'vendedor',
    });
    setModalAbierto(true);
  };

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    try {
      const payload = { ...form };
      if (editando && !payload.password) {
        delete payload.password;
      }

      const res = editando
        ? await api.put(`/usuarios/${editando.id_usuario}`, payload)
        : await api.post('/usuarios', payload);

      toast.exito(res.data.message);
      setModalAbierto(false);
      cargar();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setGuardando(false);
    }
  };

  const toggleEstado = async (u) => {
    try {
      const res = await api.patch(`/usuarios/${u.id_usuario}/estado`);
      toast.exito(res.data.message);
      cargar();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-muted mb-0.5">Administración / Usuarios y Roles</p>
          <h1 className="font-serif text-2xl font-bold text-wine">Usuarios y Roles</h1>
          <p className="text-sm text-muted">Control de accesos para administradores y vendedoras.</p>
        </div>
        <button type="button" onClick={abrirCrear} className="btn-boutique">
          <Plus className="w-4 h-4" /> Nuevo Usuario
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
            placeholder="Buscar por nombre, apellido o usuario..."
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
                <th className="px-4 py-3.5">Nombre Completo</th>
                <th className="px-4 py-3.5">Usuario</th>
                <th className="px-4 py-3.5 text-center">Rol</th>
                <th className="px-4 py-3.5 text-center">Estado</th>
                <th className="px-4 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {cargando ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-muted">
                    Cargando usuarios...
                  </td>
                </tr>
              ) : usuarios.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <EmptyState icono={UserCog} titulo="Sin usuarios encontrados" />
                  </td>
                </tr>
              ) : (
                usuarios.map((u) => (
                  <tr key={u.id_usuario} className="hover:bg-peach-light/30 transition">
                    <td className="px-4 py-3.5 font-bold text-wine">
                      {u.nombre} {u.apellido}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-wine">
                      @{u.usuario}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <Badge variante={u.rol === 'administrador' ? 'primary' : 'neutral'}>
                        {u.rol === 'administrador' && <ShieldCheck className="w-3.5 h-3.5" />}
                        {u.rol === 'administrador' ? 'Administrador' : 'Vendedor'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <Badge variante={u.estado ? 'success' : 'danger'}>
                        {u.estado ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => abrirEditar(u)}
                          title="Editar usuario"
                          className="p-2 rounded-lg border border-line text-wine hover:bg-peach-light hover:text-primary"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={u.id_usuario === 1}
                          onClick={() => toggleEstado(u)}
                          title={
                            u.id_usuario === 1
                              ? 'Administrador principal protegido'
                              : u.estado
                                ? 'Desactivar usuario'
                                : 'Activar usuario'
                          }
                          className={`p-2 rounded-lg border border-line disabled:opacity-35 disabled:cursor-not-allowed ${
                            u.estado ? 'text-warning hover:bg-warning-bg' : 'text-success hover:bg-success-bg'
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

      {/* Modal Crear / Editar */}
      <Modal
        abierto={modalAbierto}
        onClose={() => setModalAbierto(false)}
        titulo={editando ? `Editar Usuario: @${editando.usuario}` : 'Nuevo Usuario'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalAbierto(false)}
              className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-wine hover:bg-peach-light"
            >
              Cancelar
            </button>
            <button type="submit" form="form-usuario" disabled={guardando} className="btn-boutique">
              {guardando ? 'Guardando...' : 'Guardar'}
            </button>
          </>
        }
      >
        <form id="form-usuario" onSubmit={guardar} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-boutique">Nombre de Usuario *</label>
              <input
                type="text"
                required
                value={form.usuario}
                onChange={(e) => setForm((f) => ({ ...f, usuario: e.target.value }))}
                className="input-boutique"
              />
            </div>
            <div>
              <label className="label-boutique">Rol *</label>
              <select
                value={form.rol}
                onChange={(e) => setForm((f) => ({ ...f, rol: e.target.value }))}
                className="input-boutique"
              >
                <option value="vendedor">Vendedor</option>
                <option value="administrador">Administrador</option>
              </select>
            </div>
          </div>

          <div>
            <label className="label-boutique">
              Contraseña {editando ? '(dejar vacío para mantener la actual)' : '*'}
            </label>
            <input
              type="password"
              required={!editando}
              minLength={6}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              placeholder="Mínimo 6 caracteres"
              className="input-boutique"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
