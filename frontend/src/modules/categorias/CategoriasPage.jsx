import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Edit3,
  FolderTree,
  Plus,
  Power,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import api from '../../api/client';
import { extractApiError } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import Pagination from '../../components/ui/Pagination';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';

const FORM_INICIAL = {
  nombre: '',
  prefijo: '',
  descripcion: '',
  usa_talla: true,
  estado: true,
};

function sugerirPrefijo(nombre, existentes, ignorarId = null) {
  const sinTildes = String(nombre || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');

  if (!sinTildes) return '';

  const usados = new Set(
    (existentes || [])
      .filter((item) => !ignorarId || item.id_categoria !== ignorarId)
      .map((item) => String(item.prefijo || '').toUpperCase())
      .filter(Boolean)
  );

  const base = sinTildes.padEnd(3, 'X');
  const directo = base.slice(0, 3);
  if (!usados.has(directo)) return directo;

  for (let i = 0; i < base.length; i++) {
    for (let j = i + 1; j < base.length; j++) {
      for (let k = j + 1; k < base.length; k++) {
        const tri = base[i] + base[j] + base[k];
        if (!usados.has(tri)) return tri;
      }
    }
  }

  const base2 = base.slice(0, 2);
  for (let c = 65; c <= 90; c++) {
    const tri = base2 + String.fromCharCode(c);
    if (!usados.has(tri)) return tri;
  }

  return directo;
}

export default function CategoriasPage() {
  const toast = useToast();

  const [categorias, setCategorias] = useState([]);
  const [meta, setMeta] = useState(null);
  const [nombresExistentes, setNombresExistentes] = useState([]);
  const [cargando, setCargando] = useState(true);

  // Filtros y orden
  const [buscar, setBuscar] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState('');
  const [sort, setSort] = useState('nombre');
  const [dir, setDir] = useState('asc');
  const [page, setPage] = useState(1);

  // Modal crear/editar
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(FORM_INICIAL);
  const [formSnapshot, setFormSnapshot] = useState(JSON.stringify(FORM_INICIAL));
  const [prefijoManual, setPrefijoManual] = useState(false);
  const [guardando, setGuardando] = useState(false);

  // Confirmaciones
  const [confirmDescartar, setConfirmDescartar] = useState(false);
  const [confirmEstado, setConfirmEstado] = useState(null);
  const [confirmEliminar, setConfirmEliminar] = useState(null);
  const [procesandoAccion, setProcesandoAccion] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await api.get('/categorias', {
        params: {
          buscar: buscar.trim() || undefined,
          estado: estadoFiltro !== '' ? estadoFiltro : undefined,
          sort,
          dir,
          page,
        },
      });
      setCategorias(res.data.categorias.data || []);
      setMeta(res.data.categorias);
      setNombresExistentes(res.data.nombresExistentes || []);
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudieron cargar las categorías.'));
    } finally {
      setCargando(false);
    }
  }, [buscar, estadoFiltro, sort, dir, page, toast]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const nombreDuplicado = useMemo(() => {
    const norm = form.nombre.trim().toLowerCase();
    if (!norm) return false;
    return nombresExistentes.some(
      (item) =>
        item.nombre.trim().toLowerCase() === norm &&
        (!editando || item.id_categoria !== editando.id_categoria)
    );
  }, [form.nombre, nombresExistentes, editando]);

  const prefijoLimpio = form.prefijo.trim().toUpperCase();
  const prefijoInvalido = prefijoLimpio.length > 0 && !/^[A-Z]{3}$/.test(prefijoLimpio);
  const prefijoDuplicado = useMemo(() => {
    if (!/^[A-Z]{3}$/.test(prefijoLimpio)) return false;
    return nombresExistentes.some(
      (item) =>
        String(item.prefijo || '').toUpperCase() === prefijoLimpio &&
        (!editando || item.id_categoria !== editando.id_categoria)
    );
  }, [prefijoLimpio, nombresExistentes, editando]);

  const formularioSucio = useMemo(
    () => JSON.stringify(form) !== formSnapshot,
    [form, formSnapshot]
  );

  const abrirCrear = () => {
    setEditando(null);
    setPrefijoManual(false);
    setForm(FORM_INICIAL);
    setFormSnapshot(JSON.stringify(FORM_INICIAL));
    setModalAbierto(true);
  };

  const abrirEditar = (cat) => {
    const payload = {
      nombre: cat.nombre || '',
      prefijo: cat.prefijo || '',
      descripcion: cat.descripcion || '',
      usa_talla: Boolean(cat.usa_talla),
      estado: Boolean(cat.estado),
    };
    setEditando(cat);
    setPrefijoManual(true);
    setForm(payload);
    setFormSnapshot(JSON.stringify(payload));
    setModalAbierto(true);
  };

  const intentarCerrarModal = () => {
    if (formularioSucio && !guardando) {
      setConfirmDescartar(true);
    } else {
      setModalAbierto(false);
    }
  };

  const guardar = async (e) => {
    e.preventDefault();
    if (!form.nombre.trim()) {
      toast.error('El nombre de la categoría es obligatorio.');
      return;
    }
    if (nombreDuplicado) {
      toast.error('Ya existe una categoría registrada con ese nombre.');
      return;
    }
    if (!/^[A-Z]{3}$/.test(prefijoLimpio)) {
      toast.error('El prefijo debe tener exactamente 3 letras mayúsculas (ej: VES).');
      return;
    }
    if (prefijoDuplicado) {
      toast.error('Ya existe otra categoría registrada con ese prefijo.');
      return;
    }

    setGuardando(true);
    try {
      const payload = {
        nombre: form.nombre.trim(),
        prefijo: prefijoLimpio,
        descripcion: form.descripcion.trim() || null,
        usa_talla: form.usa_talla,
        estado: form.estado,
      };
      const res = editando
        ? await api.put(`/categorias/${editando.id_categoria}`, payload)
        : await api.post('/categorias', payload);

      toast.exito(res.data.message);
      setModalAbierto(false);
      cargar();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo guardar la categoría.'));
    } finally {
      setGuardando(false);
    }
  };

  const manejarToggleEstado = async (cat) => {
    if (cat.estado && cat.productos_count > 0) {
      setConfirmEstado(cat);
      return;
    }
    await ejecutarToggleEstado(cat);
  };

  const ejecutarToggleEstado = async (cat) => {
    setProcesandoAccion(true);
    try {
      const res = await api.patch(`/categorias/${cat.id_categoria}/estado`);
      toast.exito(res.data.message);
      setConfirmEstado(null);
      cargar();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setProcesandoAccion(false);
    }
  };

  const ejecutarEliminar = async () => {
    if (!confirmEliminar) return;
    setProcesandoAccion(true);
    try {
      const res = await api.delete(`/categorias/${confirmEliminar.id_categoria}`);
      toast.exito(res.data.message);
      setConfirmEliminar(null);
      cargar();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setProcesandoAccion(false);
    }
  };

  const alternarOrden = (campo) => {
    setPage(1);
    if (sort === campo) {
      setDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSort(campo);
      setDir('asc');
    }
  };

  const IconoOrden = ({ campo }) => {
    if (sort !== campo) return <ArrowUpDown className="w-3.5 h-3.5 opacity-60" />;
    return dir === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />;
  };

  return (
    <div className="space-y-5">
      {/* Header módulo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-muted mb-0.5">
            <Link to="/productos" className="text-primary hover:underline">
              Catálogo
            </Link>{' '}
            / Categorías
          </p>
          <h1 className="font-serif text-2xl font-bold text-wine">Categorías de Prendas</h1>
          <p className="text-sm text-muted">Administra las familias del catálogo y su orden.</p>
        </div>
        <button type="button" onClick={abrirCrear} className="btn-boutique">
          <Plus className="w-4 h-4" />
          Nueva Categoría
        </button>
      </div>

      {/* Filtros */}
      <div className="card-boutique p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={buscar}
            onChange={(e) => {
              setBuscar(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar por nombre o descripción..."
            className="input-boutique pl-10"
          />
        </div>

        <select
          value={estadoFiltro}
          onChange={(e) => {
            setEstadoFiltro(e.target.value);
            setPage(1);
          }}
          className="input-boutique sm:w-44"
        >
          <option value="">Todos los estados</option>
          <option value="1">Solo activas</option>
          <option value="0">Solo inactivas</option>
        </select>

        {(buscar || estadoFiltro !== '') && (
          <button
            type="button"
            onClick={() => {
              setBuscar('');
              setEstadoFiltro('');
              setPage(1);
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line px-3.5 py-2.5 text-xs font-bold text-wine hover:bg-peach-light transition"
          >
            <X className="w-3.5 h-3.5" />
            Limpiar
          </button>
        )}
      </div>

      {/* Tabla (sin columna Tipo/Tallas y con encabezado rosa) */}
      <div className="card-boutique overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="thead-pink text-xs font-bold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="px-4 py-3.5 w-14 text-center">N°</th>
                <th className="px-4 py-3.5">
                  <button
                    type="button"
                    onClick={() => alternarOrden('nombre')}
                    className="inline-flex items-center gap-1.5 font-bold uppercase hover:text-primary transition"
                  >
                    Nombre <IconoOrden campo="nombre" />
                  </button>
                </th>
                <th className="px-4 py-3.5">Descripción</th>
                <th className="px-4 py-3.5 text-center">
                  <button
                    type="button"
                    onClick={() => alternarOrden('productos')}
                    className="inline-flex items-center gap-1.5 font-bold uppercase hover:text-primary transition"
                  >
                    Productos <IconoOrden campo="productos" />
                  </button>
                </th>
                <th className="px-4 py-3.5 text-center">Estado</th>
                <th className="px-4 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {cargando ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted">
                    Cargando categorías...
                  </td>
                </tr>
              ) : categorias.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState
                      icono={FolderTree}
                      titulo="Sin categorías encontradas"
                      descripcion="Crea la primera categoría o cambia los criterios de búsqueda."
                    />
                  </td>
                </tr>
              ) : (
                categorias.map((cat, index) => {
                  const numeroFila = ((meta?.current_page || 1) - 1) * (meta?.per_page || 10) + index + 1;
                  const tieneProductos = (cat.productos_count ?? 0) > 0;

                  return (
                    <tr key={cat.id_categoria} className="hover:bg-peach-light/30 transition">
                      <td className="px-4 py-3.5 text-center font-semibold text-muted">
                        {numeroFila}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-wine">
                        <div className="flex items-center gap-2">
                          <span>{cat.nombre}</span>
                          {cat.prefijo && (
                            <span className="rounded-md border border-line bg-peach-light/60 px-2 py-0.5 font-mono text-[11px] font-bold text-primary">
                              {cat.prefijo}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-muted max-w-md">
                        <p className="line-clamp-2">{cat.descripcion || 'Sin descripción'}</p>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <Badge variante={tieneProductos ? 'primary' : 'neutral'}>
                          {cat.productos_count ?? 0} prendas
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <Badge variante={cat.estado ? 'success' : 'danger'}>
                          {cat.estado ? 'Activa' : 'Inactiva'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => abrirEditar(cat)}
                            title="Editar categoría"
                            className="p-2 rounded-lg border border-line text-wine hover:bg-peach-light hover:text-primary transition"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => manejarToggleEstado(cat)}
                            title={cat.estado ? 'Desactivar categoría' : 'Activar categoría'}
                            className={`p-2 rounded-lg border border-line transition ${
                              cat.estado
                                ? 'text-warning hover:bg-warning-bg'
                                : 'text-success hover:bg-success-bg'
                            }`}
                          >
                            <Power className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={tieneProductos}
                            onClick={() => setConfirmEliminar(cat)}
                            title={
                              tieneProductos
                                ? `No se puede eliminar: tiene ${cat.productos_count} producto(s) asociado(s)`
                                : 'Eliminar permanentemente'
                            }
                            className="p-2 rounded-lg border border-line text-danger hover:bg-danger-bg disabled:opacity-35 disabled:cursor-not-allowed transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      {/* Modal Crear / Editar */}
      <Modal
        abierto={modalAbierto}
        onClose={intentarCerrarModal}
        titulo={editando ? `Editar Categoría: ${editando.nombre}` : 'Nueva Categoría'}
        subtitulo="Define el nombre y descripción de la línea de prendas"
        footer={
          <>
            <button
              type="button"
              onClick={intentarCerrarModal}
              className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-wine hover:bg-peach-light transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-categoria"
              disabled={guardando || nombreDuplicado || prefijoInvalido || prefijoDuplicado || prefijoLimpio.length !== 3}
              className="btn-boutique"
            >
              {guardando ? 'Guardando...' : editando ? 'Guardar Cambios' : 'Crear Categoría'}
            </button>
          </>
        }
      >
        <form id="form-categoria" onSubmit={guardar} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8">
              <label className="label-boutique">Nombre de la categoría *</label>
              <input
                type="text"
                maxLength={100}
                required
                value={form.nombre}
                onChange={(e) => {
                  const nombreVal = e.target.value;
                  setForm((f) => ({
                    ...f,
                    nombre: nombreVal,
                    prefijo: !prefijoManual
                      ? sugerirPrefijo(nombreVal, nombresExistentes, editando?.id_categoria)
                      : f.prefijo,
                  }));
                }}
                placeholder="Ej: Vestidos de Fiesta"
                className={`input-boutique ${nombreDuplicado ? 'border-danger focus:ring-danger/20' : ''}`}
              />
              {nombreDuplicado && (
                <p className="text-xs font-semibold text-danger mt-1">
                  Ya existe una categoría registrada con este nombre.
                </p>
              )}
            </div>

            <div className="sm:col-span-4">
              <label className="label-boutique">Prefijo SKU *</label>
              <input
                type="text"
                maxLength={3}
                required
                value={form.prefijo}
                onChange={(e) => {
                  const limpio = e.target.value
                    .normalize('NFD')
                    .replace(/[\u0300-\u036f]/g, '')
                    .toUpperCase()
                    .replace(/[^A-Z]/g, '')
                    .slice(0, 3);
                  setPrefijoManual(limpio !== '');
                  setForm((f) => ({ ...f, prefijo: limpio }));
                }}
                placeholder="Ej: VES"
                className={`input-boutique font-mono font-bold uppercase tracking-widest text-center ${
                  prefijoInvalido || prefijoDuplicado ? 'border-danger focus:ring-danger/20' : ''
                }`}
              />
              {prefijoDuplicado ? (
                <p className="text-[11px] font-semibold text-danger mt-1">Prefijo ya en uso.</p>
              ) : prefijoInvalido ? (
                <p className="text-[11px] font-semibold text-danger mt-1">Usa 3 letras (A-Z).</p>
              ) : (
                <p className="text-[11px] text-muted mt-1">3 letras únicas</p>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="label-boutique mb-0">Descripción</label>
              <span className="text-xs text-muted">{form.descripcion.length} / 500</span>
            </div>
            <textarea
              rows={3}
              maxLength={500}
              value={form.descripcion}
              onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
              placeholder="Breve descripción de los artículos incluidos..."
              className="input-boutique resize-none"
            />
          </div>

          <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-appBg px-4 py-3 cursor-pointer">
            <div>
              <p className="text-sm font-bold text-wine">¿Las prendas usan tallas?</p>
              <p className="text-xs text-muted">
                Actívalo para ropa (S, M, L). Desactívalo para accesorios de talla única.
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.usa_talla}
              onChange={(e) => setForm((f) => ({ ...f, usa_talla: e.target.checked }))}
              className="h-5 w-5 accent-primary rounded"
            />
          </label>

          {editando && (
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-appBg px-4 py-3 cursor-pointer">
              <div>
                <p className="text-sm font-bold text-wine">Categoría activa</p>
                <p className="text-xs text-muted">Visible en formularios y filtros del catálogo.</p>
              </div>
              <input
                type="checkbox"
                checked={form.estado}
                onChange={(e) => setForm((f) => ({ ...f, estado: e.target.checked }))}
                className="h-5 w-5 accent-primary rounded"
              />
            </label>
          )}
        </form>
      </Modal>

      {/* Confirmar descartar cambios */}
      <ConfirmDialog
        abierto={confirmDescartar}
        onClose={() => setConfirmDescartar(false)}
        onConfirm={() => {
          setConfirmDescartar(false);
          setModalAbierto(false);
        }}
        titulo="Cambios sin guardar"
        mensaje="Tienes cambios pendientes en el formulario. ¿Seguro que deseas cerrar y descartarlos?"
        textoConfirmar="Descartar cambios"
      />

      {/* Confirmar desactivar con productos */}
      <ConfirmDialog
        abierto={Boolean(confirmEstado)}
        onClose={() => setConfirmEstado(null)}
        onConfirm={() => ejecutarToggleEstado(confirmEstado)}
        cargando={procesandoAccion}
        titulo="Desactivar categoría con productos"
        mensaje={`La categoría "${confirmEstado?.nombre}" tiene ${confirmEstado?.productos_count} producto(s) asociado(s). ¿Deseas desactivarla igualmente?`}
        textoConfirmar="Sí, desactivar"
      />

      {/* Confirmar eliminar */}
      <ConfirmDialog
        abierto={Boolean(confirmEliminar)}
        onClose={() => setConfirmEliminar(null)}
        onConfirm={ejecutarEliminar}
        cargando={procesandoAccion}
        titulo="Eliminar categoría"
        mensaje={`¿Deseas eliminar permanentemente la categoría "${confirmEliminar?.nombre}"? Esta acción no se puede deshacer.`}
        textoConfirmar="Eliminar"
      />
    </div>
  );
}
