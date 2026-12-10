import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Boxes, Edit3, History, Layers, Shirt, Trash2 } from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { extractApiError, formatDate, formatMoney, imagenUrl } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Badge from '../../components/ui/Badge';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import ColorSwatch from '../../components/ui/ColorSwatch';

export default function ProductoDetallePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { esAdmin } = useAuth();

  const [producto, setProducto] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [imgError, setImgError] = useState(false);

  const [confirmEliminar, setConfirmEliminar] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setImgError(false);

    api
      .get(`/productos/${id}`)
      .then((res) => {
        if (activo) setProducto(res.data.producto);
      })
      .catch((err) => {
        toast.error(extractApiError(err, 'No se pudo cargar el detalle de la prenda.'));
        navigate('/productos');
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [id, navigate, toast]);

  const confirmarEliminacion = async () => {
    if (!producto || eliminando) return;
    setEliminando(true);
    try {
      const res = await api.delete(`/productos/${producto.id_producto}`);
      toast.exito(res.data.message);
      setConfirmEliminar(false);
      navigate('/productos', { replace: true });
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo eliminar el producto.'));
    } finally {
      setEliminando(false);
    }
  };

  if (cargando || !producto) {
    return <div className="card-boutique p-10 text-center text-muted">Cargando detalle...</div>;
  }

  const src = imagenUrl(producto.imagen_url || producto.imagen);
  const stockTotal = Number(producto.stock_total ?? 0);
  const movimientos = (producto.variantes || [])
    .flatMap((v) =>
      (v.movimientos_inventario || []).map((m) => ({
        ...m,
        varianteTexto: `${v.talla} · ${v.color}`,
      }))
    )
    .sort((a, b) => new Date(b.fecha || b.created_at) - new Date(a.fecha || a.created_at))
    .slice(0, 15);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-muted">
            Catálogo /{' '}
            <Link to="/productos" className="text-primary hover:underline">
              Productos
            </Link>{' '}
            / {producto.nombre}
          </p>
          <Link
            to="/productos"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"
          >
            <ArrowLeft className="w-4 h-4" /> Volver al catálogo
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to={`/productos/inventario?buscar=${encodeURIComponent(producto.codigo)}&abrir=${producto.id_producto}`}
            className="btn-outline-boutique bg-white"
          >
            <Boxes className="w-4 h-4" /> Ver en inventario
          </Link>
          {esAdmin && (
            <button
              type="button"
              onClick={() => setConfirmEliminar(true)}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-danger/30 bg-danger-bg px-4 py-2 text-sm font-semibold text-danger hover:bg-danger hover:text-white transition"
            >
              <Trash2 className="w-4 h-4" /> Eliminar
            </button>
          )}
          <Link to={`/productos/${producto.id_producto}/editar`} className="btn-boutique">
            <Edit3 className="w-4 h-4" /> Editar Prenda
          </Link>
        </div>
      </div>

      {/* Tarjeta principal con imagen protegida */}
      <div className="card-boutique overflow-hidden grid grid-cols-1 md:grid-cols-12">
        <div className="md:col-span-5 bg-gradient-to-br from-peach-light to-[#FAD9E6]/40 min-h-[300px] flex items-center justify-center p-4">
          {src && !imgError ? (
            <img
              src={src}
              alt={producto.nombre}
              onError={() => setImgError(true)}
              className="max-h-[420px] w-full object-contain rounded-xl shadow-xs bg-white/70"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-muted py-12">
              <div className="w-20 h-20 rounded-2xl bg-white/80 border border-line flex items-center justify-center mb-3">
                <Shirt className="w-10 h-10 text-primary/70" />
              </div>
              <p className="text-sm font-semibold">Imagen no disponible</p>
              <p className="text-xs text-muted/80 mt-0.5">Puedes subir una foto desde Editar Prenda</p>
            </div>
          )}
        </div>

        <div className="md:col-span-7 p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variante="primary">{producto.categoria?.nombre || 'Sin categoría'}</Badge>
              <Badge variante={producto.estado ? 'success' : 'danger'}>
                {producto.estado ? 'Activa' : 'Inactiva'}
              </Badge>
              <span className="font-mono text-xs font-bold text-muted bg-appBg px-2.5 py-1 rounded-full border border-line">
                SKU Base: {producto.codigo}
              </span>
            </div>

            <h1 className="font-serif text-3xl font-bold text-wine">{producto.nombre}</h1>
            <p className="text-sm text-muted leading-relaxed">
              {producto.descripcion || 'Sin descripción adicional registrada.'}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-line">
            <div className="rounded-xl bg-appBg p-3 border border-line">
              <p className="text-[11px] font-bold uppercase text-muted">Precio Venta</p>
              <p className="text-lg font-extrabold text-primary mt-0.5">
                {formatMoney(producto.precio_venta)}
              </p>
            </div>
            <div className="rounded-xl bg-appBg p-3 border border-line">
              <p className="text-[11px] font-bold uppercase text-muted">Costo Compra</p>
              <p className="text-lg font-bold text-wine mt-0.5">
                {formatMoney(producto.costo_compra)}
              </p>
            </div>
            <div className="rounded-xl bg-appBg p-3 border border-line">
              <p className="text-[11px] font-bold uppercase text-muted">Stock Total</p>
              <p className="text-lg font-extrabold text-wine mt-0.5">{stockTotal} u.</p>
            </div>
            <div className="rounded-xl bg-appBg p-3 border border-line">
              <p className="text-[11px] font-bold uppercase text-muted">Stock Mínimo</p>
              <p className="text-lg font-bold text-muted mt-0.5">{producto.stock_minimo ?? 0} u.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Variantes */}
      <div className="card-boutique overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center gap-2">
          <Layers className="w-5 h-5 text-primary" />
          <h2 className="font-serif text-lg font-bold text-wine">Variantes por Talla y Color</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="thead-pink text-xs font-bold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Talla</th>
                <th className="px-4 py-3">Color</th>
                <th className="px-4 py-3 text-center">Stock Actual</th>
                <th className="px-4 py-3 text-center">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(producto.variantes || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-muted">
                    No hay variantes registradas para esta prenda.
                  </td>
                </tr>
              ) : (
                producto.variantes.map((v) => (
                  <tr key={v.id_variante} className="hover:bg-peach-light/30">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-wine">
                      {v.codigo_sku}
                    </td>
                    <td className="px-4 py-3 font-bold text-wine">{v.talla}</td>
                    <td className="px-4 py-3 text-wine">
                      <div className="inline-flex items-center gap-2">
                        <ColorSwatch hex={v.hex} nombre={v.color} size="sm" />
                        <span>{v.color}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge
                        variante={
                          v.stock_actual === 0
                            ? 'danger'
                            : v.stock_actual <= (producto.stock_minimo ?? 5)
                              ? 'warning'
                              : 'success'
                        }
                      >
                        {v.stock_actual} u.
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge variante={v.estado ? 'success' : 'neutral'}>
                        {v.estado ? 'Activa' : 'Inactiva'}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Movimientos Kardex */}
      <div className="card-boutique overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center gap-2">
          <History className="w-5 h-5 text-primary" />
          <h2 className="font-serif text-lg font-bold text-wine">Últimos Movimientos de Inventario</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="thead-pink text-xs font-bold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Variante</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3 text-center">Cantidad</th>
                <th className="px-4 py-3 text-center">Stock Post.</th>
                <th className="px-4 py-3">Motivo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {movimientos.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-muted">
                    Sin movimientos registrados aún.
                  </td>
                </tr>
              ) : (
                movimientos.map((m) => (
                  <tr key={m.id_movimiento} className="hover:bg-peach-light/30">
                    <td className="px-4 py-3 text-xs text-muted">{formatDate(m.fecha || m.created_at, true)}</td>
                    <td className="px-4 py-3 font-semibold text-wine">{m.varianteTexto}</td>
                    <td className="px-4 py-3 text-xs uppercase font-bold text-muted">{m.tipo}</td>
                    <td className="px-4 py-3 text-center">
                      <Badge variante={m.cantidad >= 0 ? 'success' : 'danger'}>
                        {m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-wine">{m.stock_posterior}</td>
                    <td className="px-4 py-3 text-muted">{m.motivo}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmar eliminación */}
      <ConfirmDialog
        abierto={confirmEliminar}
        onClose={() => !eliminando && setConfirmEliminar(false)}
        onConfirm={confirmarEliminacion}
        cargando={eliminando}
        variante="danger"
        titulo="Eliminar producto"
        mensaje={
          <div className="space-y-2">
            <p>
              ¿Deseas eliminar el producto <strong>{producto.nombre}</strong> (
              <span className="font-mono font-bold">{producto.codigo}</span>)?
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
