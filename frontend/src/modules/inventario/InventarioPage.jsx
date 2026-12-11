import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Boxes,
  ChevronDown,
  ChevronRight,
  Coins,
  Download,
  Edit3,
  ExternalLink,
  Search,
  Shirt,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import {
  calcularMargenProducto,
  extractApiError,
  formatMoney,
  formatNumber,
  imagenUrl,
} from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Badge from '../../components/ui/Badge';
import ColorSwatch from '../../components/ui/ColorSwatch';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';

const ORDEN_TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'ÚNICA', 'UNICA'];

function ordenarVariantes(variantes = []) {
  return [...variantes].sort((a, b) => {
    const ia = ORDEN_TALLAS.indexOf(String(a.talla || '').toUpperCase());
    const ib = ORDEN_TALLAS.indexOf(String(b.talla || '').toUpperCase());
    if (ia !== -1 && ib !== -1 && ia !== ib) return ia - ib;
    if (ia !== -1 && ib === -1) return -1;
    if (ia === -1 && ib !== -1) return 1;
    const cmpTalla = String(a.talla || '').localeCompare(String(b.talla || ''), 'es');
    if (cmpTalla !== 0) return cmpTalla;
    return String(a.color || '').localeCompare(String(b.color || ''), 'es');
  });
}

function obtenerEstadoProducto(variantes = [], stockTotal, stockMinimo) {
  if (stockTotal <= 0) {
    return { key: 'agotado', label: 'Agotado', variante: 'danger' };
  }
  const tieneAgotada = variantes.some((v) => Number(v.stock_actual || 0) <= 0);
  const tieneStockBajo = variantes.some(
    (v) => Number(v.stock_actual || 0) > 0 && Number(v.stock_actual || 0) <= stockMinimo
  );
  if (tieneAgotada || tieneStockBajo) {
    return { key: 'stock_bajo', label: 'Stock bajo', variante: 'warning' };
  }
  return { key: 'normal', label: 'Normal', variante: 'success' };
}

function ThumbnailPrenda({ src, nombre }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  return (
    <div className="w-12 h-12 rounded-xl bg-peach-light border border-line overflow-hidden flex items-center justify-center shrink-0">
      {src && !imgError ? (
        <img
          src={src}
          alt={nombre}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <Shirt className="w-5 h-5 text-primary/60" />
      )}
    </div>
  );
}

export default function InventarioPage() {
  const toast = useToast();
  const { esAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [buscar, setBuscar] = useState(() => searchParams.get('buscar') || '');
  const [categoria, setCategoria] = useState(() => searchParams.get('categoria') || '');
  const [talla, setTalla] = useState('');
  const [color, setColor] = useState('');
  const [estadoStock, setEstadoStock] = useState(() => searchParams.get('estado_stock') || '');
  const [orden, setOrden] = useState('nombre_asc');
  const [page, setPage] = useState(1);

  const abrirParam = searchParams.get('abrir');

  useEffect(() => {
    const qBuscar = searchParams.get('buscar') || '';
    const qCategoria = searchParams.get('categoria') || '';
    const qEstado = searchParams.get('estado_stock') || '';
    setBuscar(qBuscar);
    setCategoria(qCategoria);
    setEstadoStock(qEstado);
    setPage(1);
  }, [searchParams]);

  const [resumen, setResumen] = useState({
    total_productos: 0,
    total_unidades: 0,
    valor_costo: 0,
    valor_venta: 0,
    ganancia_potencial: 0,
    margen_promedio: 0,
    stock_bajo: 0,
    agotadas: 0,
    alertas_total: 0,
  });
  const [productos, setProductos] = useState([]);
  const [meta, setMeta] = useState(null);
  const [filtrosOpciones, setFiltrosOpciones] = useState({
    categorias: [],
    tallas: [],
    colores: [],
  });
  const [cargando, setCargando] = useState(true);

  const [expandidas, setExpandidas] = useState(() => new Set());

  const [productoMinimo, setProductoMinimo] = useState(null);
  const [nuevoMinimo, setNuevoMinimo] = useState('3');
  const [guardandoMinimo, setGuardandoMinimo] = useState(false);

  const [exportandoExcel, setExportandoExcel] = useState(false);
  const exportandoRef = useRef(false);

  const descargarExcel = async () => {
    if (exportandoRef.current) return;
    if (resumen.alertas_total === 0) {
      toast.error('No hay prendas por reponer.');
      return;
    }

    exportandoRef.current = true;
    setExportandoExcel(true);
    try {
      const res = await api.get('/inventario/exportar-excel', {
        params: {
          buscar: buscar.trim() || undefined,
          categoria: categoria || undefined,
          talla: talla || undefined,
          color: color || undefined,
          estado_stock: estadoStock || undefined,
        },
        responseType: 'blob',
      });

      const disposition = res.headers?.['content-disposition'] || '';
      const matchNombre = disposition.match(/filename="?([^"]+)"?/i);
      const hoyISO = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/La_Paz',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
      const filename = matchNombre?.[1] || `inventario_faltantes_${hoyISO}.xlsx`;

      const url = window.URL.createObjectURL(
        new Blob([res.data], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        })
      );
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.exito('Excel de inventario descargado.');
    } catch (err) {
      let msg = 'No se pudo generar el archivo Excel.';
      if (err?.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const parsed = JSON.parse(text);
          if (parsed?.message) msg = parsed.message;
        } catch {
          // mantener mensaje por defecto
        }
      } else {
        msg = extractApiError(err, msg);
      }
      toast.error(msg);
    } finally {
      exportandoRef.current = false;
      setExportandoExcel(false);
    }
  };

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await api.get('/inventario', {
        params: {
          buscar: buscar.trim() || undefined,
          categoria: categoria || undefined,
          talla: talla || undefined,
          color: color || undefined,
          estado_stock: estadoStock || undefined,
          orden,
          page,
        },
      });
      const lista = res.data.productos?.data || [];
      setResumen(res.data.resumen || {});
      setProductos(lista);
      setMeta(res.data.productos || null);
      setFiltrosOpciones(
        res.data.filtros || { categorias: [], tallas: [], colores: [] }
      );
      if (abrirParam) {
        const idNum = Number(abrirParam);
        if (lista.some((item) => item.id_producto === idNum)) {
          setExpandidas((prev) => new Set(prev).add(idNum));
        }
      }
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo cargar el inventario.'));
    } finally {
      setCargando(false);
    }
  }, [buscar, categoria, talla, color, estadoStock, orden, page, abrirParam, toast]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const toggleExpandir = (idProducto) => {
    setExpandidas((prev) => {
      const next = new Set(prev);
      if (next.has(idProducto)) {
        next.delete(idProducto);
      } else {
        next.add(idProducto);
      }
      return next;
    });
  };

  const todasExpandidas =
    productos.length > 0 && productos.every((p) => expandidas.has(p.id_producto));

  const toggleTodas = () => {
    if (todasExpandidas) {
      setExpandidas(new Set());
    } else {
      setExpandidas(new Set(productos.map((p) => p.id_producto)));
    }
  };

  const hayFiltros = Boolean(
    buscar || categoria || talla || color || estadoStock || orden !== 'nombre_asc'
  );

  const limpiarFiltros = () => {
    setBuscar('');
    setCategoria('');
    setTalla('');
    setColor('');
    setEstadoStock('');
    setOrden('nombre_asc');
    setPage(1);
    setSearchParams({});
  };

  const abrirEditarMinimo = (producto) => {
    setProductoMinimo(producto);
    setNuevoMinimo(String(producto.stock_minimo ?? 3));
  };

  const guardarStockMinimo = async (e) => {
    e.preventDefault();
    if (!productoMinimo) return;
    setGuardandoMinimo(true);
    try {
      const res = await api.patch(`/inventario/${productoMinimo.id_producto}/stock-minimo`, {
        stock_minimo: Number(nuevoMinimo),
      });
      toast.exito(res.data.message);
      setProductoMinimo(null);
      cargar();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo actualizar el stock mínimo.'));
    } finally {
      setGuardandoMinimo(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-muted mb-0.5">
            <Link to="/productos" className="text-primary hover:underline">
              Catálogo
            </Link>{' '}
            / Inventario
          </p>
          <h1 className="font-serif text-2xl font-bold text-wine">Inventario</h1>
          <p className="text-sm text-muted">
            Consulta existencias por prenda y variante, valorización, márgenes y alertas de reposición.
          </p>
        </div>
      </div>

      {/* Tarjetas de resumen */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="card-boutique p-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Prendas en Stock
            </p>
            <p className="text-2xl font-extrabold text-wine mt-1">
              {formatNumber(resumen.total_unidades)} u.
            </p>
            <p className="text-xs text-muted mt-0.5">
              {formatNumber(resumen.total_productos)} modelos activos
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-peach-light text-primary flex items-center justify-center shrink-0">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        <div className="card-boutique p-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Valor a Costo
            </p>
            <p className="text-xl font-extrabold text-wine mt-1">
              {formatMoney(resumen.valor_costo)}
            </p>
            <p className="text-xs text-muted mt-0.5">Inversión en existencia</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-peach-light text-primary flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="card-boutique p-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Valor a Precio Venta
            </p>
            <p className="text-xl font-extrabold text-primary mt-1">
              {formatMoney(resumen.valor_venta)}
            </p>
            <p className="text-xs text-muted mt-0.5">Ingreso proyectado</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-peach-light text-primary flex items-center justify-center shrink-0">
            <Coins className="w-5 h-5" />
          </div>
        </div>

        <div className="card-boutique p-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Ganancia Potencial
            </p>
            <p className="text-xl font-extrabold text-success mt-1">
              {formatMoney(resumen.ganancia_potencial)}
            </p>
            <p className="text-xs text-muted mt-0.5">
              Margen prom. {formatNumber(resumen.margen_promedio, 1)}%
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-success-bg text-success flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEstadoStock((prev) => (prev === 'stock_bajo' ? 'agotado' : 'stock_bajo'));
            setPage(1);
          }}
          className="card-boutique p-4 flex items-start justify-between gap-3 text-left hover:border-warning/60 transition"
          title="Filtrar prendas con stock bajo o agotadas"
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Stock Bajo / Agotadas
            </p>
            <p className="text-2xl font-extrabold text-danger mt-1">
              {formatNumber(resumen.alertas_total)}
            </p>
            <p className="text-xs text-muted mt-0.5">
              {formatNumber(resumen.stock_bajo)} bajo · {formatNumber(resumen.agotadas)} agotadas
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-warning-bg text-warning flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </button>
      </div>

      {/* Filtros y orden */}
      <div className="card-boutique p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={buscar}
              onChange={(e) => {
                setBuscar(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar por nombre o código..."
              className="input-boutique pl-10"
            />
          </div>

          <select
            value={categoria}
            onChange={(e) => {
              setCategoria(e.target.value);
              setPage(1);
            }}
            className="input-boutique"
          >
            <option value="">Todas las categorías</option>
            {filtrosOpciones.categorias.map((c) => (
              <option key={c.id_categoria} value={c.id_categoria}>
                {c.nombre}
              </option>
            ))}
          </select>

          <select
            value={talla}
            onChange={(e) => {
              setTalla(e.target.value);
              setPage(1);
            }}
            className="input-boutique"
          >
            <option value="">Todas las tallas</option>
            {filtrosOpciones.tallas.map((t) => (
              <option key={t} value={t}>
                Talla {t}
              </option>
            ))}
          </select>

          <select
            value={color}
            onChange={(e) => {
              setColor(e.target.value);
              setPage(1);
            }}
            className="input-boutique"
          >
            <option value="">Todos los colores</option>
            {filtrosOpciones.colores.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={estadoStock}
            onChange={(e) => {
              setEstadoStock(e.target.value);
              setPage(1);
            }}
            className="input-boutique"
          >
            <option value="">Todos los estados</option>
            <option value="critico">Agotadas / Stock bajo</option>
            <option value="normal">Normal</option>
            <option value="stock_bajo">Stock bajo</option>
            <option value="agotado">Agotado</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            <label htmlFor="inv-orden" className="text-xs font-bold uppercase text-muted">
              Ordenar por:
            </label>
            <select
              id="inv-orden"
              value={orden}
              onChange={(e) => {
                setOrden(e.target.value);
                setPage(1);
              }}
              className="input-boutique py-1.5 w-48 text-xs"
            >
              <option value="nombre_asc">Nombre (A - Z)</option>
              <option value="nombre_desc">Nombre (Z - A)</option>
              <option value="stock_asc">Stock (Menor a mayor)</option>
              <option value="stock_desc">Stock (Mayor a menor)</option>
              <option value="margen_desc">Margen (Mayor a menor)</option>
              <option value="margen_asc">Margen (Menor a mayor)</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {productos.length > 0 && (
              <button
                type="button"
                onClick={toggleTodas}
                className="rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-bold text-wine hover:bg-peach-light transition"
              >
                {todasExpandidas ? 'Contraer variantes' : 'Expandir variantes'}
              </button>
            )}
            <button
              type="button"
              disabled={exportandoExcel}
              onClick={descargarExcel}
              className="inline-flex items-center gap-1.5 rounded-xl border border-primary/40 bg-peach-light/70 px-3 py-1.5 text-xs font-bold text-primary hover:bg-grad-accent hover:text-white hover:border-transparent transition disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {exportandoExcel ? 'Preparando…' : 'Descargar Excel'}
            </button>
            {hayFiltros && (
              <button
                type="button"
                onClick={limpiarFiltros}
                className="inline-flex items-center gap-1 rounded-xl border border-line px-3 py-1.5 text-xs font-bold text-wine hover:bg-peach-light transition"
              >
                <X className="w-3.5 h-3.5" /> Limpiar
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabla expandible */}
      <div className="card-boutique overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="thead-pink text-xs font-bold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="px-3 py-3.5 w-10" aria-label="Expandir" />
                <th className="px-4 py-3.5">Prenda</th>
                <th className="px-4 py-3.5">Categoría</th>
                <th className="px-4 py-3.5 text-center">Stock</th>
                <th className="px-4 py-3.5 text-right">Costo</th>
                <th className="px-4 py-3.5 text-right">Precio Venta</th>
                <th className="px-4 py-3.5 text-center">Margen</th>
                <th className="px-4 py-3.5 text-center">Estado</th>
                <th className="px-4 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {cargando ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-muted">
                    Cargando inventario...
                  </td>
                </tr>
              ) : productos.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <EmptyState
                      icono={Boxes}
                      titulo="No hay prendas con esos criterios"
                      descripcion="Ajusta los filtros para consultar otras existencias."
                    />
                  </td>
                </tr>
              ) : (
                productos.map((p) => {
                  const variantesOrdenadas = ordenarVariantes(p.variantes || []);
                  const stockTotal = Number(
                    p.stock_total_calc ??
                      p.stock_total ??
                      variantesOrdenadas.reduce((acc, v) => acc + Number(v.stock_actual || 0), 0)
                  );
                  const stockMinimo = Number(p.stock_minimo ?? 3);
                  const estadoInfo = obtenerEstadoProducto(variantesOrdenadas, stockTotal, stockMinimo);
                  const { ganancia, margen } = calcularMargenProducto(p.costo_compra, p.precio_venta);
                  const varianteMargen =
                    margen === null ? 'neutral' : margen >= 30 ? 'success' : margen > 0 ? 'warning' : 'danger';
                  const estaExpandida = expandidas.has(p.id_producto);

                  return (
                    <Fragment key={p.id_producto}>
                      <tr className="hover:bg-peach-light/30 transition">
                        <td className="px-3 py-3.5">
                          <button
                            type="button"
                            onClick={() => toggleExpandir(p.id_producto)}
                            aria-expanded={estaExpandida}
                            aria-label={`Ver variantes de ${p.nombre}`}
                            className="w-7 h-7 rounded-lg border border-line bg-white flex items-center justify-center text-wine hover:bg-peach-light hover:text-primary transition"
                          >
                            {estaExpandida ? (
                              <ChevronDown className="w-4 h-4" />
                            ) : (
                              <ChevronRight className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <ThumbnailPrenda src={imagenUrl(p.imagen_url || p.imagen)} nombre={p.nombre} />
                            <div className="min-w-0">
                              <p className="font-mono text-[11px] font-bold text-muted">{p.codigo}</p>
                              <p className="font-bold text-wine truncate">{p.nombre}</p>
                              <p className="text-[11px] text-muted">
                                {variantesOrdenadas.length}{' '}
                                {variantesOrdenadas.length === 1 ? 'variante' : 'variantes'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variante="neutral">{p.categoria?.nombre || '-'}</Badge>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <p className="font-extrabold text-wine">{formatNumber(stockTotal)} u.</p>
                          <div className="inline-flex items-center gap-1 text-[11px] text-muted mt-0.5">
                            <span>Mín: {stockMinimo}</span>
                            {esAdmin && (
                              <button
                                type="button"
                                onClick={() => abrirEditarMinimo(p)}
                                title="Configurar stock mínimo"
                                className="text-primary hover:underline inline-flex items-center"
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right text-muted font-semibold">
                          {formatMoney(p.costo_compra)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-extrabold text-primary">
                          {formatMoney(p.precio_venta)}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <div className="flex flex-col items-center gap-0.5">
                            <Badge variante={varianteMargen}>
                              {margen !== null ? `${formatNumber(margen, 1)}%` : 'N/D'}
                            </Badge>
                            <span
                              className={`text-[11px] font-semibold ${
                                ganancia <= 0 ? 'text-danger' : 'text-success'
                              }`}
                            >
                              {ganancia >= 0 ? '+' : ''}
                              {formatMoney(ganancia)}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <Badge variante={estadoInfo.variante}>{estadoInfo.label}</Badge>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <Link
                            to={`/productos/${p.id_producto}/editar`}
                            className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-bold text-wine hover:bg-peach-light hover:text-primary transition whitespace-nowrap"
                          >
                            <ExternalLink className="w-3.5 h-3.5" /> Editar producto
                          </Link>
                        </td>
                      </tr>

                      {estaExpandida && (
                        <tr className="bg-appBg/65">
                          <td colSpan={9} className="px-6 py-3.5 border-t border-line/60">
                            {variantesOrdenadas.length === 0 ? (
                              <p className="text-xs text-muted">
                                Esta prenda no tiene variantes activas registradas.
                              </p>
                            ) : (
                              <div className="rounded-xl border border-line bg-white overflow-hidden">
                                <table className="w-full text-xs text-left">
                                  <thead className="bg-peach-light/60 text-[11px] font-bold uppercase text-wine border-b border-line">
                                    <tr>
                                      <th className="px-3.5 py-2">SKU</th>
                                      <th className="px-3.5 py-2">Talla</th>
                                      <th className="px-3.5 py-2">Color</th>
                                      <th className="px-3.5 py-2 text-center">Stock Actual</th>
                                      <th className="px-3.5 py-2 text-center">Estado Variante</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-line">
                                    {variantesOrdenadas.map((v) => {
                                      const stockVar = Number(v.stock_actual || 0);
                                      const estadoVar =
                                        stockVar <= 0
                                          ? { label: 'Agotado', variante: 'danger' }
                                          : stockVar <= stockMinimo
                                            ? { label: 'Stock bajo', variante: 'warning' }
                                            : { label: 'Normal', variante: 'success' };

                                      return (
                                        <tr key={v.id_variante} className="hover:bg-peach-light/20">
                                          <td className="px-3.5 py-2 font-mono text-muted">
                                            {v.codigo_sku}
                                          </td>
                                          <td className="px-3.5 py-2 font-bold text-wine">
                                            {v.talla}
                                          </td>
                                          <td className="px-3.5 py-2">
                                            <span className="inline-flex items-center gap-2 text-wine font-semibold">
                                              <ColorSwatch hex={v.hex} nombre={v.color} size="xs" />
                                              <span>{v.color}</span>
                                            </span>
                                          </td>
                                          <td className="px-3.5 py-2 text-center font-extrabold text-wine">
                                            {formatNumber(stockVar)} u.
                                          </td>
                                          <td className="px-3.5 py-2 text-center">
                                            <Badge variante={estadoVar.variante}>{estadoVar.label}</Badge>
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      {/* Modal configurar stock mínimo */}
      <Modal
        abierto={Boolean(productoMinimo)}
        onClose={() => !guardandoMinimo && setProductoMinimo(null)}
        titulo="Configurar Stock Mínimo"
        subtitulo={
          productoMinimo ? `${productoMinimo.codigo} · ${productoMinimo.nombre}` : ''
        }
        size="sm"
        footer={
          <>
            <button
              type="button"
              disabled={guardandoMinimo}
              onClick={() => setProductoMinimo(null)}
              className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-wine hover:bg-peach-light"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-stock-minimo"
              disabled={guardandoMinimo}
              className="btn-boutique"
            >
              {guardandoMinimo ? 'Guardando...' : 'Guardar'}
            </button>
          </>
        }
      >
        <form id="form-stock-minimo" onSubmit={guardarStockMinimo} className="space-y-3">
          <div>
            <label htmlFor="inv-stock-minimo" className="label-boutique">
              Stock mínimo de alerta (unidades) *
            </label>
            <input
              id="inv-stock-minimo"
              type="number"
              min="0"
              max="9999"
              required
              autoFocus
              value={nuevoMinimo}
              onChange={(e) => setNuevoMinimo(e.target.value)}
              className="input-boutique"
            />
            <p className="text-xs text-muted mt-1.5">
              Cuando el stock de una variante sea igual o menor a este valor (y mayor a 0), se marcará como{' '}
              <strong className="text-warning">Stock bajo</strong>.
            </p>
          </div>
        </form>
      </Modal>
    </div>
  );
}
