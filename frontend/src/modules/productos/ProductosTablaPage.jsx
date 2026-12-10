import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Boxes, Edit3, Eye, LayoutGrid, Plus, Search, Shirt, Trash2, X } from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { extractApiError, formatMoney, imagenUrl } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Pagination from '../../components/ui/Pagination';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmDialog from '../../components/ui/ConfirmDialog';

function ThumbPrenda({ prod }) {
  const [err, setErr] = useState(false);
  const src = imagenUrl(prod.imagen_url || prod.imagen);

  useEffect(() => {
    setErr(false);
  }, [src]);

  if (!src || err) {
    return (
      <div className="w-11 h-11 rounded-xl bg-peach-light border border-line flex items-center justify-center text-muted/60 shrink-0">
        <Shirt className="w-5 h-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={prod.nombre}
      onError={() => setErr(true)}
      className="w-11 h-11 rounded-xl object-cover border border-line shrink-0"
    />
  );
}

export default function ProductosTablaPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const { esAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [buscar, setBuscar] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [stockFiltro, setStockFiltro] = useState(() => searchParams.get('stock') || '');
  const [page, setPage] = useState(1);

  const [productos, setProductos] = useState([]);
  const [meta, setMeta] = useState(null);
  const [categorias, setCategorias] = useState([]);
  const [cargando, setCargando] = useState(true);

  const [confirmEliminar, setConfirmEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);

  useEffect(() => {
    const stockParam = searchParams.get('stock') || '';
    if (stockParam !== stockFiltro) {
      setStockFiltro(stockParam);
      setPage(1);
    }
  }, [searchParams]);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await api.get('/productos', {
        params: {
          buscar: buscar.trim() || undefined,
          categoria: categoriaId || undefined,
          stock: stockFiltro || undefined,
          page,
        },
      });
      setProductos(res.data.productos.data || []);
      setMeta(res.data.productos);
      setCategorias(res.data.categorias || []);
    } catch (err) {
      toast.error(extractApiError(err, 'Error al cargar la tabla de productos.'));
    } finally {
      setCargando(false);
    }
  }, [buscar, categoriaId, stockFiltro, page, toast]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const confirmarEliminacion = async () => {
    if (!confirmEliminar || eliminando) return;
    setEliminando(true);
    try {
      const res = await api.delete(`/productos/${confirmEliminar.id_producto}`);
      toast.exito(res.data.message);
      setConfirmEliminar(null);
      navigate('/productos', { replace: true });
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo eliminar el producto.'));
    } finally {
      setEliminando(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-muted mb-0.5">
            Catálogo /{' '}
            <Link to="/productos" className="text-primary hover:underline">
              Productos
            </Link>{' '}
            / Vista de tabla
          </p>
          <h1 className="font-serif text-2xl font-bold text-wine">Productos · Vista de Tabla</h1>
          <p className="text-sm text-muted">Listado detallado de productos activos en el catálogo.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/productos" className="btn-outline-boutique bg-white">
            <LayoutGrid className="w-4 h-4" />
            Vista Catálogo
          </Link>
          <Link to="/productos/nuevo" className="btn-boutique">
            <Plus className="w-4 h-4" />
            Nueva Prenda
          </Link>
        </div>
      </div>

      {/* Filtros */}
      <div className="card-boutique p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={buscar}
            onChange={(e) => {
              setBuscar(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar por código o nombre..."
            className="input-boutique pl-10"
          />
        </div>

        <select
          value={categoriaId}
          onChange={(e) => {
            setCategoriaId(e.target.value);
            setPage(1);
          }}
          className="input-boutique sm:w-56"
        >
          <option value="">Todas las categorías</option>
          {categorias.map((c) => (
            <option key={c.id_categoria} value={c.id_categoria}>
              {c.nombre}
            </option>
          ))}
        </select>

        <select
          value={stockFiltro}
          onChange={(e) => {
            const val = e.target.value;
            setStockFiltro(val);
            setPage(1);
            if (val) {
              setSearchParams({ stock: val });
            } else {
              setSearchParams({});
            }
          }}
          className="input-boutique sm:w-56"
        >
          <option value="">Todo el stock</option>
          <option value="critico">Agotadas / stock bajo</option>
        </select>

        {(buscar || categoriaId || stockFiltro) && (
          <button
            type="button"
            onClick={() => {
              setBuscar('');
              setCategoriaId('');
              setStockFiltro('');
              setPage(1);
              setSearchParams({});
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line px-3.5 py-2.5 text-xs font-bold text-wine hover:bg-peach-light transition"
          >
            <X className="w-3.5 h-3.5" /> Limpiar
          </button>
        )}
      </div>

      {/* Tabla */}
      <div className="card-boutique overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="thead-pink text-xs font-bold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="px-4 py-3.5">Prenda</th>
                <th className="px-4 py-3.5">Código</th>
                <th className="px-4 py-3.5">Categoría</th>
                <th className="px-4 py-3.5 text-right">Costo</th>
                <th className="px-4 py-3.5 text-right">Precio Venta</th>
                <th className="px-4 py-3.5 text-center">Stock Total</th>
                <th className="px-4 py-3.5 text-center">Estado</th>
                <th className="px-4 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {cargando ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted">
                    Cargando productos...
                  </td>
                </tr>
              ) : productos.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState icono={Shirt} titulo="Sin productos registrados" />
                  </td>
                </tr>
              ) : (
                productos.map((prod) => {
                  const stock = Number(prod.stock_total ?? 0);
                  return (
                    <tr key={prod.id_producto} className="hover:bg-peach-light/30 transition">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <ThumbPrenda prod={prod} />
                          <div>
                            <p className="font-bold text-wine">{prod.nombre}</p>
                            <p className="text-xs text-muted">{prod.marca || 'Marca propia'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-wine">
                        {prod.codigo}
                      </td>
                      <td className="px-4 py-3 text-muted">{prod.categoria?.nombre || '-'}</td>
                      <td className="px-4 py-3 text-right text-muted">
                        {formatMoney(prod.costo_compra)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-primary">
                        {formatMoney(prod.precio_venta)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variante={stock === 0 ? 'danger' : stock <= 5 ? 'warning' : 'success'}>
                          {stock} u. ({prod.variantes?.length || 0} var.)
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variante={prod.estado ? 'success' : 'danger'}>
                          {prod.estado ? 'Activo' : 'Inactivo'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/productos/inventario?buscar=${encodeURIComponent(prod.codigo)}&abrir=${prod.id_producto}`}
                            title="Ver en inventario"
                            className="p-2 rounded-lg border border-line text-wine hover:bg-peach-light hover:text-primary transition"
                          >
                            <Boxes className="w-4 h-4" />
                          </Link>
                          <Link
                            to={`/productos/${prod.id_producto}`}
                            title="Ver detalle"
                            className="p-2 rounded-lg border border-line text-wine hover:bg-peach-light hover:text-primary transition"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          <Link
                            to={`/productos/${prod.id_producto}/editar`}
                            title="Editar prenda"
                            className="p-2 rounded-lg border border-line text-wine hover:bg-peach-light hover:text-primary transition"
                          >
                            <Edit3 className="w-4 h-4" />
                          </Link>
                          {esAdmin && (
                            <button
                              type="button"
                              onClick={() => setConfirmEliminar(prod)}
                              title="Eliminar producto"
                              className="p-2 rounded-lg border border-line text-danger hover:bg-danger-bg transition"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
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

      <ConfirmDialog
        abierto={Boolean(confirmEliminar)}
        onClose={() => !eliminando && setConfirmEliminar(null)}
        onConfirm={confirmarEliminacion}
        cargando={eliminando}
        variante="danger"
        titulo="Eliminar producto"
        mensaje={
          <div className="space-y-2">
            <p>
              ¿Deseas eliminar el producto <strong>{confirmEliminar?.nombre}</strong> (
              <span className="font-mono font-bold">{confirmEliminar?.codigo}</span>)?
            </p>
            <p className="text-xs font-semibold text-danger">Esta acción no se puede deshacer.</p>
          </div>
        }
        textoConfirmar="Eliminar"
        textoCancelar="Cancelar"
      />
    </div>
  );
}
