import { useState } from 'react';
import { RefreshCw, RotateCcw } from 'lucide-react';
import api from '../../../api/client';
import { extractApiError, formatDate, formatMoney } from '../../../utils/formatters';
import { useToast } from '../../../components/ui/ToastContext';
import Badge from '../../../components/ui/Badge';
import Modal from '../../../components/ui/Modal';
import EmptyState from '../../../components/ui/EmptyState';

export default function DevolucionesCambiosTab({ cajaAbierta, devoluciones, onActualizado }) {
  const toast = useToast();
  const [modalAbierto, setModalAbierto] = useState(false);
  const [ventas, setVentas] = useState([]);
  const [productos, setProductos] = useState([]);
  const [cargandoDatos, setCargandoDatos] = useState(false);

  const [idVenta, setIdVenta] = useState('');
  const [tipo, setTipo] = useState('devolucion');
  const [metodoReembolso, setMetodoReembolso] = useState('efectivo');
  const [motivo, setMotivo] = useState('');
  const [itemsDevueltos, setItemsDevueltos] = useState({});
  const [idVarianteNueva, setIdVarianteNueva] = useState('');
  const [cantNueva, setCantNueva] = useState(1);
  const [metodoDiferencia, setMetodoDiferencia] = useState('efectivo');
  const [referenciaDiferencia, setReferenciaDiferencia] = useState('');
  const [guardando, setGuardando] = useState(false);

  const abrirModal = async () => {
    setModalAbierto(true);
    setCargandoDatos(true);
    try {
      const [resVentas, resPos] = await Promise.all([
        api.get('/ventas', { params: { estado: 'completada' } }),
        api.get('/ventas/pos-datos'),
      ]);
      setVentas(resVentas.data.ventas?.data || []);
      setProductos(resPos.data.productos || []);
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudieron cargar ventas para devolución.'));
    } finally {
      setCargandoDatos(false);
    }
  };

  const ventaSeleccionada = ventas.find((v) => String(v.id_venta) === String(idVenta));

  const variantesDisponibles = productos.flatMap((p) =>
    (p.variantes || [])
      .filter((v) => v.stock_actual > 0)
      .map((v) => ({
        id_variante: v.id_variante,
        etiqueta: `${p.nombre} (${v.talla} · ${v.color}) - ${formatMoney(p.precio_venta)} [Stock: ${v.stock_actual}]`,
        precio: Number(p.precio_venta),
      }))
  );

  const totalDevueltoPreview = (ventaSeleccionada?.detalles || []).reduce((acc, det) => {
    const qty = Number(itemsDevueltos[det.id_variante] || 0);
    return acc + qty * Number(det.precio_unitario);
  }, 0);

  const nuevaVarianteObj = variantesDisponibles.find(
    (v) => String(v.id_variante) === String(idVarianteNueva)
  );
  const totalNuevoPreview = tipo === 'cambio' && nuevaVarianteObj ? nuevaVarianteObj.precio * Number(cantNueva || 1) : 0;
  const diferenciaCambio = totalNuevoPreview - totalDevueltoPreview;

  const enviar = async (e) => {
    e.preventDefault();
    const seleccionados = Object.entries(itemsDevueltos)
      .filter(([, cant]) => Number(cant) > 0)
      .map(([idVar, cant]) => ({ id_variante: Number(idVar), cantidad: Number(cant) }));

    if (seleccionados.length === 0) {
      toast.error('Selecciona al menos una prenda a devolver.');
      return;
    }

    if (tipo === 'cambio' && !idVarianteNueva) {
      toast.error('Selecciona la prenda nueva para realizar el cambio.');
      return;
    }

    setGuardando(true);
    try {
      const payload = {
        id_venta_original: Number(idVenta),
        tipo,
        metodo_reembolso: metodoReembolso,
        motivo,
        items_devueltos: seleccionados,
        items_nuevos:
          tipo === 'cambio'
            ? [{ id_variante: Number(idVarianteNueva), cantidad: Number(cantNueva || 1) }]
            : [],
        metodo_diferencia: diferenciaCambio > 0 ? metodoDiferencia : null,
        referencia_diferencia: referenciaDiferencia.trim() || null,
      };
      const res = await api.post('/devoluciones', payload);
      toast.exito(res.data.message);
      setModalAbierto(false);
      setIdVenta('');
      setItemsDevueltos({});
      setMotivo('');
      setIdVarianteNueva('');
      onActualizado?.();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo procesar la operación.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg font-bold text-wine">Devoluciones y Cambios de Prendas</h3>
          <p className="text-xs text-muted">
            Las devoluciones restan del método seleccionado; los cambios ajustan el stock y cobran o devuelven la diferencia.
          </p>
        </div>
        <button
          type="button"
          disabled={!cajaAbierta}
          onClick={abrirModal}
          className="btn-boutique"
        >
          <RotateCcw className="w-4 h-4" /> Nueva Devolución / Cambio
        </button>
      </div>

      <div className="card-boutique overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="thead-pink text-xs font-bold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Factura Orig.</th>
                <th className="px-4 py-3">Motivo</th>
                <th className="px-4 py-3">Responsable</th>
                <th className="px-4 py-3 text-right">Impacto en Caja</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {devoluciones.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState icono={RefreshCw} titulo="Sin devoluciones ni cambios en esta jornada" />
                  </td>
                </tr>
              ) : (
                devoluciones.map((d) => (
                  <tr key={d.id_devolucion} className="hover:bg-peach-light/30">
                    <td className="px-4 py-3 text-xs text-muted">{formatDate(d.fecha_devolucion, true)}</td>
                    <td className="px-4 py-3">
                      <Badge variante={d.tipo === 'cambio' ? 'warning' : 'danger'}>
                        {d.tipo === 'cambio' ? 'Cambio' : 'Devolución'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-wine">
                      #{d.venta_original?.numero_factura || '-'}
                    </td>
                    <td className="px-4 py-3 text-wine">{d.motivo}</td>
                    <td className="px-4 py-3 text-xs text-muted">{d.usuario?.nombre_completo || '-'}</td>
                    <td className="px-4 py-3 text-right font-bold">
                      {Number(d.monto_devuelto) > 0 ? (
                        <span className="text-danger">
                          - {formatMoney(d.monto_devuelto)} ({d.metodo_reembolso})
                        </span>
                      ) : Number(d.diferencia_cobrada) > 0 ? (
                        <span className="text-success">
                          + {formatMoney(d.diferencia_cobrada)} ({d.metodo_diferencia})
                        </span>
                      ) : (
                        <span className="text-muted">Bs 0,00 (Cambio par)</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        abierto={modalAbierto}
        onClose={() => setModalAbierto(false)}
        titulo="Registrar Devolución o Cambio de Prenda"
        subtitulo="Restaura stock de la prenda devuelta y actualiza automáticamente el arqueo del día."
        size="lg"
      >
        {cargandoDatos ? (
          <p className="py-8 text-center text-muted">Cargando ventas recientes...</p>
        ) : (
          <form onSubmit={enviar} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTipo('devolucion')}
                className={`rounded-xl border py-2 text-xs font-bold ${
                  tipo === 'devolucion' ? 'bg-primary text-white border-primary' : 'bg-white border-line text-wine'
                }`}
              >
                Devolución con reembolso
              </button>
              <button
                type="button"
                onClick={() => setTipo('cambio')}
                className={`rounded-xl border py-2 text-xs font-bold ${
                  tipo === 'cambio' ? 'bg-primary text-white border-primary' : 'bg-white border-line text-wine'
                }`}
              >
                Cambio por otra prenda
              </button>
            </div>

            <div>
              <label className="label-boutique">Venta Original</label>
              <select
                value={idVenta}
                onChange={(e) => {
                  setIdVenta(e.target.value);
                  setItemsDevueltos({});
                }}
                className="input-boutique"
                required
              >
                <option value="">Selecciona una venta...</option>
                {ventas.map((v) => (
                  <option key={v.id_venta} value={v.id_venta}>
                    #{v.numero_factura} - {v.cliente ? `${v.cliente.nombre} ${v.cliente.apellido}` : 'Público General'} ({formatMoney(v.total)})
                  </option>
                ))}
              </select>
            </div>

            {ventaSeleccionada && (
              <div className="rounded-xl border border-line p-3 space-y-2 bg-appBg/40">
                <p className="text-xs font-bold uppercase text-muted">Prendas de la venta a devolver</p>
                {(ventaSeleccionada.detalles || []).map((det) => (
                  <div key={det.id_detalle_venta} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-wine font-semibold">
                      {det.variante?.producto?.nombre} ({det.variante?.talla} · {det.variante?.color}) — {formatMoney(det.precio_unitario)} (máx {det.cantidad})
                    </span>
                    <input
                      type="number"
                      min="0"
                      max={det.cantidad}
                      value={itemsDevueltos[det.id_variante] || 0}
                      onChange={(e) =>
                        setItemsDevueltos((prev) => ({
                          ...prev,
                          [det.id_variante]: Math.min(det.cantidad, Math.max(0, Number(e.target.value || 0))),
                        }))
                      }
                      className="input-boutique w-20 py-1 text-center"
                    />
                  </div>
                ))}
              </div>
            )}

            {tipo === 'cambio' && (
              <div className="rounded-xl border border-line p-3 space-y-3 bg-peach-light/30">
                <p className="text-xs font-bold uppercase text-wine">Prenda nueva que lleva la clienta</p>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <select
                    value={idVarianteNueva}
                    onChange={(e) => setIdVarianteNueva(e.target.value)}
                    className="input-boutique sm:col-span-3"
                  >
                    <option value="">Selecciona prenda y talla...</option>
                    {variantesDisponibles.map((v) => (
                      <option key={v.id_variante} value={v.id_variante}>
                        {v.etiqueta}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={cantNueva}
                    onChange={(e) => setCantNueva(Math.max(1, Number(e.target.value || 1)))}
                    className="input-boutique text-center"
                  />
                </div>
                {totalDevueltoPreview > 0 && idVarianteNueva && (
                  <p className="text-xs font-bold text-primary">
                    {diferenciaCambio > 0
                      ? `Diferencia a cobrar al cliente: ${formatMoney(diferenciaCambio)}`
                      : diferenciaCambio < 0
                      ? `Diferencia a devolver al cliente: ${formatMoney(Math.abs(diferenciaCambio))}`
                      : 'Cambio de igual valor (Bs 0,00)'}
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(tipo === 'devolucion' || diferenciaCambio < 0) && (
                <div>
                  <label className="label-boutique">Método de devolución</label>
                  <select
                    value={metodoReembolso}
                    onChange={(e) => setMetodoReembolso(e.target.value)}
                    className="input-boutique"
                  >
                    <option value="efectivo">Efectivo</option>
                    <option value="qr">QR / Banco</option>
                    <option value="tarjeta">Tarjeta</option>
                    <option value="transferencia">Transferencia</option>
                  </select>
                </div>
              )}

              {tipo === 'cambio' && diferenciaCambio > 0 && (
                <>
                  <div>
                    <label className="label-boutique">Método cobro diferencia</label>
                    <select
                      value={metodoDiferencia}
                      onChange={(e) => setMetodoDiferencia(e.target.value)}
                      className="input-boutique"
                    >
                      <option value="efectivo">Efectivo</option>
                      <option value="qr">QR / Banco</option>
                      <option value="tarjeta">Tarjeta</option>
                      <option value="transferencia">Transferencia</option>
                    </select>
                  </div>
                  {metodoDiferencia !== 'efectivo' && (
                    <div>
                      <label className="label-boutique">Referencia diferencia</label>
                      <input
                        type="text"
                        value={referenciaDiferencia}
                        onChange={(e) => setReferenciaDiferencia(e.target.value)}
                        className="input-boutique"
                      />
                    </div>
                  )}
                </>
              )}
            </div>

            <div>
              <label className="label-boutique">Motivo</label>
              <input
                type="text"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ej. Cambio de talla M a L / Prenda con defecto"
                className="input-boutique"
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalAbierto(false)}
                className="btn-outline-boutique"
              >
                Cancelar
              </button>
              <button type="submit" className="btn-boutique" disabled={guardando}>
                {guardando ? 'Procesando...' : 'Confirmar Operación'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
