import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
import api from '../../api/client';
import { calcularMargenProducto, extractApiError, formatMoney, formatNumber } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Badge from '../../components/ui/Badge';
import ColorSwatch from '../../components/ui/ColorSwatch';

const ORDEN_TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'ÚNICA', 'UNICA'];

function ordenarTallas(a, b) {
  const ia = ORDEN_TALLAS.indexOf(String(a).toUpperCase());
  const ib = ORDEN_TALLAS.indexOf(String(b).toUpperCase());
  if (ia !== -1 && ib !== -1) return ia - ib;
  if (ia !== -1) return -1;
  if (ib !== -1) return 1;
  return String(a).localeCompare(String(b), 'es');
}

const FILA_INICIAL = {
  id_producto: '',
  talla: '',
  talla_custom: '',
  color: '',
  color_custom: '',
  hex_custom: '#db5f84',
  cantidad: 1,
  costo_unitario: '',
};

export default function CompraFormPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [proveedores, setProveedores] = useState([]);
  const [productos, setProductos] = useState([]);
  const [cajaAbierta, setCajaAbierta] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const [idProveedor, setIdProveedor] = useState('');
  const [numeroFacturaProveedor, setNumeroFacturaProveedor] = useState('');
  const [metodoPago, setMetodoPago] = useState('efectivo');
  const [estadoPago, setEstadoPago] = useState('pagada');
  const [fechaVencimiento, setFechaVencimiento] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [items, setItems] = useState([{ ...FILA_INICIAL }]);

  useEffect(() => {
    let activo = true;
    api
      .get('/compras/datos')
      .then((res) => {
        if (!activo) return;
        const provs = res.data.proveedores || [];
        setProveedores(provs);
        setProductos(res.data.productos || []);
        setCajaAbierta(Boolean(res.data.caja_abierta));
        if (provs.length > 0) setIdProveedor(String(provs[0].id_proveedor));
      })
      .catch((err) => {
        toast.error(extractApiError(err, 'No se pudo cargar proveedores y prendas.'));
        navigate('/proveedores/compras');
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, [navigate, toast]);

  const productosMap = useMemo(() => {
    const map = new Map();
    productos.forEach((p) => map.set(String(p.id_producto), p));
    return map;
  }, [productos]);

  const obtenerTallasProducto = (producto) => {
    if (!producto) return [];
    const set = new Set(
      (producto.variantes || [])
        .map((v) => String(v.talla || '').trim())
        .filter(Boolean)
    );
    return Array.from(set).sort(ordenarTallas);
  };

  const obtenerColoresDeTalla = (producto, talla) => {
    if (!producto || !talla || talla === '__otra__') return [];
    const claveTalla = String(talla).trim().toLowerCase();
    return (producto.variantes || []).filter(
      (v) => String(v.talla || '').trim().toLowerCase() === claveTalla
    );
  };

  const buscarVarianteFila = (row) => {
    const producto = productosMap.get(String(row.id_producto));
    if (!producto) return null;
    const tallaFinal = row.talla === '__otra__' ? row.talla_custom.trim() : row.talla.trim();
    const colorFinal = row.color === '__otro__' ? row.color_custom.trim() : row.color.trim();
    if (!tallaFinal || !colorFinal) return null;

    return (
      (producto.variantes || []).find(
        (v) =>
          String(v.talla || '').trim().toLowerCase() === tallaFinal.toLowerCase() &&
          String(v.color || '').trim().toLowerCase() === colorFinal.toLowerCase()
      ) || null
    );
  };

  const agregarFila = () => {
    setItems((prev) => [...prev, { ...FILA_INICIAL }]);
  };

  const eliminarFila = (idx) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const actualizarFila = (idx, campo, valor) => {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;

        if (campo === 'id_producto') {
          const producto = productosMap.get(String(valor));
          if (!producto) {
            return { ...FILA_INICIAL };
          }
          const tallas = obtenerTallasProducto(producto);
          const tallaDefault = tallas[0] || (producto.categoria?.usa_talla === false ? 'Única' : '__otra__');
          const colores = obtenerColoresDeTalla(producto, tallaDefault);
          const colorDefault = colores[0]?.color || '__otro__';

          return {
            ...row,
            id_producto: valor,
            talla: tallaDefault,
            talla_custom: tallaDefault === '__otra__' ? '' : '',
            color: colorDefault,
            color_custom: '',
            costo_unitario: String(producto.costo_compra ?? ''),
          };
        }

        if (campo === 'talla') {
          const producto = productosMap.get(String(row.id_producto));
          const colores = obtenerColoresDeTalla(producto, valor);
          return {
            ...row,
            talla: valor,
            talla_custom: valor === '__otra__' ? row.talla_custom : '',
            color: colores[0]?.color || '__otro__',
            color_custom: '',
          };
        }

        if (campo === 'color') {
          return {
            ...row,
            color: valor,
            color_custom: valor === '__otro__' ? row.color_custom : '',
          };
        }

        return { ...row, [campo]: valor };
      })
    );
  };

  const totalCompra = useMemo(
    () =>
      items.reduce(
        (acc, it) => acc + Number(it.cantidad || 0) * Number(it.costo_unitario || 0),
        0
      ),
    [items]
  );

  const guardar = async (e) => {
    e.preventDefault();

    const payloadItems = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.id_producto) {
        toast.error(`Selecciona la prenda en la fila ${i + 1}.`);
        return;
      }

      const tallaFinal = it.talla === '__otra__' ? it.talla_custom.trim() : it.talla.trim();
      const colorFinal = it.color === '__otro__' ? it.color_custom.trim() : it.color.trim();

      if (!tallaFinal) {
        toast.error(`Indica la talla en la fila ${i + 1}.`);
        return;
      }
      if (!colorFinal) {
        toast.error(`Indica el color en la fila ${i + 1}.`);
        return;
      }
      if (Number(it.cantidad) <= 0) {
        toast.error(`La cantidad debe ser mayor a 0 en la fila ${i + 1}.`);
        return;
      }

      const varianteExistente = buscarVarianteFila(it);
      if (varianteExistente) {
        payloadItems.push({
          id_variante: varianteExistente.id_variante,
          cantidad: Number(it.cantidad),
          costo_unitario: Number(it.costo_unitario || 0),
        });
      } else {
        payloadItems.push({
          id_producto: Number(it.id_producto),
          talla: tallaFinal,
          color: colorFinal,
          hex: it.hex_custom || null,
          cantidad: Number(it.cantidad),
          costo_unitario: Number(it.costo_unitario || 0),
        });
      }
    }

    setGuardando(true);
    try {
      const res = await api.post('/compras', {
        id_proveedor: Number(idProveedor),
        numero_factura_proveedor: numeroFacturaProveedor.trim() || null,
        metodo_pago: metodoPago,
        estado_pago: estadoPago,
        fecha_vencimiento: fechaVencimiento || null,
        observaciones: observaciones.trim() || null,
        items: payloadItems,
      });
      toast.exito(res.data.message);
      navigate('/proveedores/compras');
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo registrar la compra.'));
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) {
    return <div className="card-boutique p-10 text-center text-muted">Cargando formulario...</div>;
  }

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      <div>
        <Link
          to="/proveedores/compras"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline mb-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Volver a compras
        </Link>
        <p className="text-xs font-semibold text-muted mb-0.5">
          <Link to="/proveedores" className="text-primary hover:underline">
            Abastecimiento
          </Link>{' '}
          /{' '}
          <Link to="/proveedores/compras" className="text-primary hover:underline">
            Compras
          </Link>{' '}
          / Nueva compra
        </p>
        <h1 className="font-serif text-2xl font-bold text-wine">Registrar Nueva Compra</h1>
      </div>

      <form onSubmit={guardar} className="space-y-5">
        <div className="card-boutique p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label-boutique">Proveedor *</label>
            <select
              required
              value={idProveedor}
              onChange={(e) => setIdProveedor(e.target.value)}
              className="input-boutique"
            >
              <option value="">Selecciona proveedor</option>
              {proveedores.map((p) => (
                <option key={p.id_proveedor} value={p.id_proveedor}>
                  {p.nombre_empresa}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-boutique">N° factura del proveedor (opcional)</label>
            <input
              type="text"
              maxLength={80}
              value={numeroFacturaProveedor}
              onChange={(e) => setNumeroFacturaProveedor(e.target.value)}
              placeholder="Ej: FAC-00248"
              className="input-boutique uppercase"
            />
            <p className="text-[11px] text-muted mt-1">
              El N° de compra interno (<span className="font-mono font-semibold">COM-AÑO-NNNN</span>) se asignará automáticamente al guardar.
            </p>
          </div>
          <div>
            <label className="label-boutique">Estado de Pago *</label>
            <select
              value={estadoPago}
              onChange={(e) => setEstadoPago(e.target.value)}
              className="input-boutique"
            >
              <option value="pagada">Pagada</option>
              <option value="pendiente">Pendiente</option>
            </select>
          </div>
          <div>
            <label className="label-boutique">Método de Pago *</label>
            <select
              value={metodoPago}
              onChange={(e) => setMetodoPago(e.target.value)}
              className="input-boutique"
            >
              <option value="efectivo">Efectivo</option>
              <option value="transferencia">Transferencia / Banco</option>
              <option value="qr">QR</option>
              <option value="tarjeta">Tarjeta</option>
            </select>
          </div>
          <div>
            <label className="label-boutique">
              Fecha de Vencimiento {estadoPago === 'pendiente' ? '(Recomendada)' : '(Opcional)'}
            </label>
            <input
              type="date"
              value={fechaVencimiento}
              onChange={(e) => setFechaVencimiento(e.target.value)}
              className="input-boutique"
            />
          </div>
          <div>
            <label className="label-boutique">Observaciones</label>
            <input
              type="text"
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Reposición temporada primavera, notas de envío..."
              className="input-boutique"
            />
          </div>
          <div className="sm:col-span-2 rounded-xl border border-line bg-peach-light/30 px-3.5 py-2.5 text-xs text-wine">
            {estadoPago === 'pendiente' ? (
              <span>
                Compra registrada como <strong>Pendiente</strong>: no afectará el Arqueo de Caja hasta que registres el pago.
              </span>
            ) : metodoPago !== 'efectivo' ? (
              <span>
                Pago mediante <strong>{metodoPago === 'transferencia' ? 'Transferencia / Banco' : metodoPago.toUpperCase()}</strong>: se guardará el estado pagado sin modificar el efectivo de caja.
              </span>
            ) : cajaAbierta ? (
              <span>
                <strong>Caja abierta:</strong> al guardar se registrará automáticamente un único egreso en efectivo en el módulo de Arqueo Diario.
              </span>
            ) : (
              <span>
                <strong>Caja cerrada:</strong> se guardará el estado pagado sin afectar el Arqueo de Caja.
              </span>
            )}
          </div>
        </div>

        {/* Detalles por talla y color */}
        <div className="card-boutique p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-lg font-bold text-wine">Prendas Recibidas</h2>
              <p className="text-xs text-muted">
                Selecciona prenda, talla y color para sumar el stock a la variante exacta en el Kardex.
              </p>
            </div>
            <button type="button" onClick={agregarFila} className="btn-outline-boutique">
              <Plus className="w-4 h-4" /> Agregar Ítem
            </button>
          </div>

          <div className="space-y-3">
            {items.map((it, idx) => {
              const producto = productosMap.get(String(it.id_producto));
              const tallas = obtenerTallasProducto(producto);
              const colores = obtenerColoresDeTalla(producto, it.talla);
              const varianteMatch = buscarVarianteFila(it);
              const subtotalFila = Number(it.cantidad || 0) * Number(it.costo_unitario || 0);
              const { venta, ganancia, margen } = producto
                ? calcularMargenProducto(it.costo_unitario, producto.precio_venta)
                : { venta: 0, ganancia: 0, margen: null };
              const varianteMargen =
                margen === null ? 'neutral' : margen >= 30 ? 'success' : margen > 0 ? 'warning' : 'danger';

              return (
                <div
                  key={idx}
                  className="rounded-xl border border-line bg-appBg/50 p-3.5 space-y-3"
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                    {/* Producto */}
                    <div className="md:col-span-4">
                      <label className="label-boutique">Prenda *</label>
                      <select
                        required
                        value={it.id_producto}
                        onChange={(e) => actualizarFila(idx, 'id_producto', e.target.value)}
                        className="input-boutique"
                      >
                        <option value="">Selecciona una prenda...</option>
                        {productos.map((p) => (
                          <option key={p.id_producto} value={p.id_producto}>
                            {p.codigo} — {p.nombre}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Talla */}
                    <div className="md:col-span-2">
                      <label className="label-boutique">Talla *</label>
                      <select
                        required
                        disabled={!producto}
                        value={it.talla}
                        onChange={(e) => actualizarFila(idx, 'talla', e.target.value)}
                        className="input-boutique disabled:opacity-60"
                      >
                        <option value="">Talla...</option>
                        {tallas.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                        {producto && <option value="__otra__">+ Otra talla...</option>}
                      </select>
                      {it.talla === '__otra__' && (
                        <input
                          type="text"
                          required
                          maxLength={10}
                          placeholder="Ej: XL"
                          value={it.talla_custom}
                          onChange={(e) => actualizarFila(idx, 'talla_custom', e.target.value)}
                          className="input-boutique mt-2"
                        />
                      )}
                    </div>

                    {/* Color */}
                    <div className="md:col-span-3">
                      <label className="label-boutique">Color *</label>
                      <select
                        required
                        disabled={!producto}
                        value={it.color}
                        onChange={(e) => actualizarFila(idx, 'color', e.target.value)}
                        className="input-boutique disabled:opacity-60"
                      >
                        <option value="">Color...</option>
                        {colores.map((v) => (
                          <option key={v.id_variante} value={v.color}>
                            {v.color} (Stock: {v.stock_actual})
                          </option>
                        ))}
                        {producto && <option value="__otro__">+ Otro color...</option>}
                      </select>
                      {it.color === '__otro__' && (
                        <div className="flex items-center gap-2 mt-2">
                          <input
                            type="color"
                            value={it.hex_custom}
                            onChange={(e) => actualizarFila(idx, 'hex_custom', e.target.value)}
                            title="Tono de color"
                            className="w-9 h-9 rounded-lg border border-line bg-white p-0.5 cursor-pointer shrink-0"
                          />
                          <input
                            type="text"
                            required
                            maxLength={50}
                            placeholder="Ej: Blanco, Vino"
                            value={it.color_custom}
                            onChange={(e) => actualizarFila(idx, 'color_custom', e.target.value)}
                            className="input-boutique flex-1"
                          />
                        </div>
                      )}
                    </div>

                    {/* Cantidad */}
                    <div className="md:col-span-1">
                      <label className="label-boutique">Cant. *</label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={it.cantidad}
                        onChange={(e) => actualizarFila(idx, 'cantidad', e.target.value)}
                        className="input-boutique"
                      />
                    </div>

                    {/* Costo Unitario + Eliminar */}
                    <div className="md:col-span-2 flex items-end gap-2">
                      <div className="flex-1">
                        <label className="label-boutique">Costo U. (Bs) *</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          value={it.costo_unitario}
                          onChange={(e) => actualizarFila(idx, 'costo_unitario', e.target.value)}
                          className="input-boutique"
                        />
                      </div>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => eliminarFila(idx)}
                          title="Quitar ítem"
                          className="p-2.5 rounded-xl border border-line text-danger hover:bg-danger-bg shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Estado variante + costo/precio/margen + subtotal de fila */}
                  {producto && (
                    <div className="space-y-2 pt-2 border-t border-line/70 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {varianteMatch ? (
                          <span className="inline-flex items-center gap-2 text-wine">
                            <ColorSwatch
                              hex={varianteMatch.hex}
                              nombre={varianteMatch.color}
                              size="xs"
                            />
                            <span>
                              Variante existente ({varianteMatch.codigo_sku}) · Stock actual:{' '}
                              <strong className="text-primary">{varianteMatch.stock_actual} u.</strong>
                            </span>
                          </span>
                        ) : (
                          <span className="text-primary font-semibold">
                            Se registrará esta nueva combinación talla/color en el producto al guardar.
                          </span>
                        )}
                        <span className="font-bold text-wine">
                          Subtotal línea: <strong className="text-primary">{formatMoney(subtotalFila)}</strong>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-lg bg-white/80 border border-line/70 px-3 py-2">
                        <span className="text-muted">
                          Costo compra:{' '}
                          <strong className="text-wine">{formatMoney(it.costo_unitario || 0)}</strong>
                        </span>
                        <span className="text-muted">
                          Precio venta actual:{' '}
                          <strong className="text-wine">{formatMoney(venta)}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-muted">
                          <span>Margen:</span>
                          <Badge variante={varianteMargen}>
                            {margen !== null ? `${formatNumber(margen, 1)}%` : 'N/D'}
                          </Badge>
                          {margen !== null && (
                            <span className={ganancia <= 0 ? 'text-danger font-semibold' : 'text-success font-semibold'}>
                              ({ganancia >= 0 ? '+' : ''}
                              {formatMoney(ganancia)} / u.)
                            </span>
                          )}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-line flex items-center justify-between">
            <span className="text-sm font-bold text-muted uppercase">Total Inversión:</span>
            <span className="text-2xl font-extrabold text-primary">{formatMoney(totalCompra)}</span>
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <Link
            to="/proveedores/compras"
            className="rounded-full border border-line bg-white px-5 py-2.5 text-sm font-semibold text-wine hover:bg-peach-light"
          >
            Cancelar
          </Link>
          <button type="submit" disabled={guardando} className="btn-boutique">
            <Save className="w-4 h-4" />
            {guardando ? 'Registrando...' : 'Registrar Compra e Ingresar Stock'}
          </button>
        </div>
      </form>
    </div>
  );
}
