import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Boxes, Eye, Plus, Search, Shirt, Table2, X } from 'lucide-react';
import api from '../../api/client';
import { extractApiError, formatMoney, imagenUrl } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Pagination from '../../components/ui/Pagination';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';

function ProductoCard({ prod }) {
  const [imgError, setImgError] = useState(false);
  const src = imagenUrl(prod.imagen_url || prod.imagen);
  const stock = Number(prod.stock_total ?? 0);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  return (
    <div className="card-boutique overflow-hidden group flex flex-col hover:-translate-y-1 hover:shadow-lg transition-all duration-200">
      <Link to={`/productos/${prod.id_producto}`} className="block">
        <div className="relative h-56 bg-gradient-to-br from-peach-light to-[#FAD9E6]/40 overflow-hidden flex items-center justify-center">
          {src && !imgError ? (
            <img
              src={src}
              alt={prod.nombre}
              onError={() => setImgError(true)}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-muted/60">
              <Shirt className="w-12 h-12 mb-1" />
              <span className="text-xs font-semibold">Sin imagen</span>
            </div>
          )}

          <div className="absolute top-3 left-3">
            <span className="rounded-full bg-white/90 backdrop-blur-xs px-2.5 py-1 text-[11px] font-bold text-wine shadow-xs">
              {prod.categoria?.nombre || 'Sin categoría'}
            </span>
          </div>

          <div className="absolute top-3 right-3">
            <Badge variante={stock === 0 ? 'danger' : stock <= Number(prod.stock_minimo ?? 3) ? 'warning' : 'success'}>
              Stock: {stock} u.
            </Badge>
          </div>
        </div>
      </Link>

      <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
        <Link to={`/productos/${prod.id_producto}`} className="block">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
            {prod.codigo}
          </p>
          <h3 className="font-serif text-base font-bold text-wine line-clamp-1 group-hover:text-primary transition">
            {prod.nombre}
          </h3>
          {prod.marca && <p className="text-xs text-muted">{prod.marca}</p>}
        </Link>

        <div className="pt-2 border-t border-line space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-lg font-extrabold text-primary">
              {formatMoney(prod.precio_venta)}
            </span>
            <Link
              to={`/productos/${prod.id_producto}`}
              className="inline-flex items-center gap-1 text-xs font-bold text-wine hover:text-primary"
            >
              <Eye className="w-3.5 h-3.5" /> Detalle
            </Link>
          </div>

          <Link
            to={`/productos/inventario?buscar=${encodeURIComponent(prod.codigo)}&abrir=${prod.id_producto}`}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-appBg/70 px-3 py-1.5 text-xs font-bold text-wine hover:bg-peach-light hover:text-primary transition"
          >
            <Boxes className="w-3.5 h-3.5" /> Ver en inventario
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ProductosCatalogoPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [buscar, setBuscar] = useState(searchParams.get('buscar') || '');
  const [categoriaId, setCategoriaId] = useState(searchParams.get('categoria') || '');
  const [page, setPage] = useState(1);

  const [productos, setProductos] = useState([]);
  const [meta, setMeta] = useState(null);
  const [categorias, setCategorias] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    const q = searchParams.get('buscar') || '';
    if (q !== buscar) setBuscar(q);
  }, [searchParams]);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await api.get('/productos', {
        params: {
          buscar: buscar.trim() || undefined,
          categoria: categoriaId || undefined,
          page,
        },
      });
      setProductos(res.data.productos.data || []);
      setMeta(res.data.productos);
      setCategorias(res.data.categorias || []);
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo cargar el catálogo.'));
    } finally {
      setCargando(false);
    }
  }, [buscar, categoriaId, page, toast]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-muted mb-0.5">Catálogo / Productos</p>
          <h1 className="font-serif text-2xl font-bold text-wine">Productos</h1>
          <p className="text-sm text-muted">Explora tus productos activos, precios y existencias.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/productos/tabla" className="btn-outline-boutique bg-white">
            <Table2 className="w-4 h-4" />
            Vista de Tabla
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
            placeholder="Buscar prenda por nombre o código..."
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

        {(buscar || categoriaId) && (
          <button
            type="button"
            onClick={() => {
              setBuscar('');
              setCategoriaId('');
              setPage(1);
              setSearchParams({});
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line px-3.5 py-2.5 text-xs font-bold text-wine hover:bg-peach-light transition"
          >
            <X className="w-3.5 h-3.5" /> Limpiar
          </button>
        )}
      </div>

      {/* Grilla */}
      {cargando ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-80 rounded-2xl bg-white border border-line animate-pulse" />
          ))}
        </div>
      ) : productos.length === 0 ? (
        <div className="card-boutique">
          <EmptyState
            icono={Shirt}
            titulo="No hay prendas que coincidan"
            descripcion="Ajusta los filtros de búsqueda o registra una nueva prenda en el catálogo."
            accion={
              <Link to="/productos/nuevo" className="btn-boutique">
                <Plus className="w-4 h-4" /> Registrar Prenda
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {productos.map((prod) => (
              <ProductoCard key={prod.id_producto} prod={prod} />
            ))}
          </div>

          <div className="card-boutique overflow-hidden">
            <Pagination meta={meta} onPageChange={setPage} />
          </div>
        </>
      )}
    </div>
  );
}
